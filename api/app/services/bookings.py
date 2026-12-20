from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.errors import ConflictError, FieldError, NotFoundError
from app.core.pagination import Pagination
from app.models import Booking, User
from app.repositories.bookings import BookingRepository
from app.repositories.rooms import RoomRepository
from app.schemas.booking import MAX_AHEAD, BookingCreate, BookingFilters, BookingUpdate, check_period


def local_period(booking: Booking) -> str:
    zone = ZoneInfo(get_settings().timezone)
    start = booking.starts_at.astimezone(zone)
    end = booking.ends_at.astimezone(zone)
    return f"{start:%d.%m.%Y %H:%M}–{end:%H:%M}"


def to_booking_read(booking: Booking) -> dict[str, object]:
    profile = booking.user.profile
    return {
        "id": booking.id,
        "room": booking.room,
        "user": {"id": booking.user_id, "full_name": profile.full_name if profile else ""},
        "title": booking.title,
        "starts_at": booking.starts_at,
        "ends_at": booking.ends_at,
        "status": booking.status,
        "created_at": booking.created_at,
    }


class BookingService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.bookings = BookingRepository(session)
        self.rooms = RoomRepository(session)

    def list(self, filters: BookingFilters, page: Pagination) -> tuple[Sequence[Booking], int]:
        return self.bookings.list(filters, page)

    def get(self, booking_id: int) -> Booking:
        booking = self.bookings.get(booking_id)
        if booking is None:
            raise NotFoundError("Бронь не найдена")
        return booking

    def room_schedule(
        self, room_id: int, start: datetime, end: datetime, page: Pagination
    ) -> tuple[Sequence[Booking], int]:
        if self.rooms.get(room_id) is None:
            raise NotFoundError("Аудитория не найдена")
        filters = BookingFilters(room_id=room_id, period_from=start, period_to=end, status="active")
        return self.bookings.list(filters, page)

    def _check_window(self, starts_at: datetime) -> None:
        now = datetime.now(UTC)
        if starts_at < now:
            raise FieldError("starts_at", "Нельзя бронировать на прошедшее время")
        if starts_at > now + MAX_AHEAD:
            raise FieldError("starts_at", "Бронировать можно не дальше чем на 90 дней вперёд")

    def _ensure_free(self, room_id: int, starts_at: datetime, ends_at: datetime, exclude_id: int | None = None) -> None:
        room = self.rooms.lock(room_id)
        if room is None:
            raise FieldError("room_id", "Аудитория не найдена")
        if not room.is_active:
            raise FieldError("room_id", "Аудитория закрыта для бронирования")
        clash = self.bookings.overlapping(room_id, starts_at, ends_at, exclude_id)
        if clash is not None:
            raise ConflictError(f"Аудитория {room.code} занята в это время: «{clash.title}», {local_period(clash)}")

    def _commit(self) -> None:
        try:
            self.session.commit()
        except IntegrityError as error:
            self.session.rollback()
            if "bookings_no_overlap" in str(error.orig):
                raise ConflictError("Аудитория уже занята в это время") from error
            raise

    def create(self, payload: BookingCreate, actor: User) -> Booking:
        try:
            self._check_window(payload.starts_at)
            self._ensure_free(payload.room_id, payload.starts_at, payload.ends_at)
            booking = Booking(
                room_id=payload.room_id,
                user_id=actor.id,
                title=payload.title,
                starts_at=payload.starts_at,
                ends_at=payload.ends_at,
            )
            self.bookings.add(booking)
            self._commit()
        except (FieldError, ConflictError):
            self.session.rollback()
            raise
        return self.get(booking.id)

    def update(self, booking: Booking, payload: BookingUpdate) -> Booking:
        changes = payload.model_dump(exclude_unset=True)
        if booking.status == "cancelled":
            raise ConflictError("Бронь уже отменена" if changes.get("status") else "Отменённую бронь нельзя изменить")
        try:
            if changes.get("status") == "cancelled":
                booking.status = "cancelled"
            starts_at = changes.get("starts_at") or booking.starts_at
            ends_at = changes.get("ends_at") or booking.ends_at
            if "starts_at" in changes or "ends_at" in changes:
                try:
                    check_period(starts_at, ends_at)
                except ValueError as error:
                    raise FieldError("ends_at", str(error)) from error
                self._check_window(starts_at)
                self._ensure_free(booking.room_id, starts_at, ends_at, exclude_id=booking.id)
                booking.starts_at, booking.ends_at = starts_at, ends_at
            if changes.get("title"):
                booking.title = changes["title"]
            self._commit()
        except (FieldError, ConflictError):
            self.session.rollback()
            raise
        self.session.expire(booking)
        return self.get(booking.id)


def default_schedule_window() -> tuple[datetime, datetime]:
    start = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
    return start, start + timedelta(days=7)
