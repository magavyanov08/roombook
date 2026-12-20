from typing import Annotated, Literal

from fastapi import APIRouter, Query, status

from app.core.pagination import PaginationDep
from app.dependencies import BookingServiceDep, CurrentUser, OwnedBooking, PeriodDep
from app.schemas.booking import BookingCreate, BookingFilters, BookingRead, BookingUpdate, Status
from app.schemas.common import AUTH_ERRORS, VALIDATION_ERROR, Page, error
from app.services.bookings import to_booking_read

router = APIRouter(prefix="/bookings", tags=["bookings"], responses=error(401, "Требуется вход"))

NOT_FOUND = error(404, "Бронь не найдена")
OVERLAP = error(409, "Аудитория занята в это время")


@router.get("", response_model=Page[BookingRead], status_code=status.HTTP_200_OK, summary="Брони")
def list_bookings(
    *,
    user: CurrentUser,
    service: BookingServiceDep,
    page: PaginationDep,
    window: PeriodDep,
    room_id: Annotated[int | None, Query(ge=1)] = None,
    booking_status: Annotated[Status | None, Query(alias="status")] = None,
    scope: Annotated[Literal["mine", "all"], Query(description="all — все брони (только администратор)")] = "mine",
    order: Annotated[Literal["asc", "desc"], Query()] = "asc",
) -> dict[str, object]:
    """Сотрудник видит только свои брони; администратор с `scope=all` — все."""
    filters = BookingFilters(
        room_id=room_id,
        period_from=window[0],
        period_to=window[1],
        status=booking_status,
        user_id=None if (scope == "all" and user.role == "admin") else user.id,
        order=order,
    )
    items, total = service.list(filters, page)
    return {"items": [to_booking_read(item) for item in items], "total": total, "page": page.page, "size": page.size}


@router.get("/{booking_id}", response_model=BookingRead, status_code=status.HTTP_200_OK, responses=NOT_FOUND)
def get_booking(booking: OwnedBooking) -> dict[str, object]:
    """Чужая бронь для сотрудника выглядит как несуществующая: 404."""
    return to_booking_read(booking)


@router.post(
    "",
    response_model=BookingRead,
    status_code=status.HTTP_201_CREATED,
    responses={**OVERLAP, **VALIDATION_ERROR, **AUTH_ERRORS},
    summary="Забронировать аудиторию",
)
def create_booking(payload: BookingCreate, user: CurrentUser, service: BookingServiceDep) -> dict[str, object]:
    """Строка аудитории блокируется (SELECT … FOR UPDATE), пересечение проверяется сервисом и ограничением БД."""
    return to_booking_read(service.create(payload, user))


@router.patch(
    "/{booking_id}",
    response_model=BookingRead,
    status_code=status.HTTP_200_OK,
    responses={**NOT_FOUND, **OVERLAP, **VALIDATION_ERROR},
    summary="Перенести, переименовать или отменить бронь",
)
def update_booking(booking: OwnedBooking, payload: BookingUpdate, service: BookingServiceDep) -> dict[str, object]:
    return to_booking_read(service.update(booking, payload))
