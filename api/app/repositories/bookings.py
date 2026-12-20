from collections.abc import Sequence
from datetime import datetime

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session, selectinload

from app.core.pagination import Pagination
from app.models import Booking, User
from app.schemas.booking import BookingFilters


def _with_relations(query: Select[tuple[Booking]]) -> Select[tuple[Booking]]:
    return query.options(selectinload(Booking.room), selectinload(Booking.user).selectinload(User.profile))


class BookingRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def list(self, filters: BookingFilters, page: Pagination) -> tuple[Sequence[Booking], int]:
        query = select(Booking)
        if filters.user_id is not None:
            query = query.where(Booking.user_id == filters.user_id)
        if filters.room_id is not None:
            query = query.where(Booking.room_id == filters.room_id)
        if filters.status is not None:
            query = query.where(Booking.status == filters.status)
        if filters.period_from is not None:
            query = query.where(Booking.ends_at > filters.period_from)
        if filters.period_to is not None:
            query = query.where(Booking.starts_at < filters.period_to)
        total = self.session.scalar(select(func.count()).select_from(query.subquery())) or 0
        order = Booking.starts_at.asc() if filters.order == "asc" else Booking.starts_at.desc()
        query = _with_relations(query.order_by(order, Booking.id).offset(page.offset).limit(page.size))
        return self.session.scalars(query).all(), total

    def get(self, booking_id: int) -> Booking | None:
        return self.session.scalar(_with_relations(select(Booking).where(Booking.id == booking_id)))

    def overlapping(
        self, room_id: int, starts_at: datetime, ends_at: datetime, exclude_id: int | None = None
    ) -> Booking | None:
        query = select(Booking).where(
            Booking.room_id == room_id,
            Booking.status == "active",
            Booking.starts_at < ends_at,
            Booking.ends_at > starts_at,
        )
        if exclude_id is not None:
            query = query.where(Booking.id != exclude_id)
        return self.session.scalar(query.order_by(Booking.starts_at).limit(1))

    def add(self, booking: Booking) -> None:
        self.session.add(booking)
