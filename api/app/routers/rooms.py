from fastapi import APIRouter, Response, status

from app.core.pagination import PaginationDep
from app.dependencies import ADMIN_ONLY, BookingServiceDep, PeriodDep, RoomFiltersDep, RoomServiceDep
from app.schemas.booking import BookingRead
from app.schemas.common import AUTH_ERRORS, VALIDATION_ERROR, Page, error
from app.schemas.room import RoomCreate, RoomRead, RoomUpdate
from app.services.bookings import default_schedule_window, to_booking_read

router = APIRouter(prefix="/rooms", tags=["rooms"])

NOT_FOUND = error(404, "Аудитория не найдена")
CODE_CONFLICT = error(409, "Аудитория с таким кодом уже есть")


@router.get("", response_model=Page[RoomRead], status_code=status.HTTP_200_OK, summary="Аудитории")
def list_rooms(service: RoomServiceDep, filters: RoomFiltersDep, page: PaginationDep) -> dict[str, object]:
    """Поиск по коду и корпусу, вместимость, нужное оборудование и свободный интервал."""
    items, total = service.search(filters, page)
    return {"items": items, "total": total, "page": page.page, "size": page.size}


@router.get("/{room_id}", response_model=RoomRead, status_code=status.HTTP_200_OK, responses=NOT_FOUND)
def get_room(room_id: int, service: RoomServiceDep) -> object:
    return service.get(room_id)


@router.get(
    "/{room_id}/bookings",
    response_model=Page[BookingRead],
    status_code=status.HTTP_200_OK,
    responses=NOT_FOUND,
    summary="Расписание аудитории",
)
def room_schedule(
    room_id: int, window: PeriodDep, service: BookingServiceDep, page: PaginationDep
) -> dict[str, object]:
    """Активные брони, пересекающиеся с периодом `from`–`to` (по умолчанию — 7 дней с сегодняшнего)."""
    default_from, default_to = default_schedule_window()
    start = window[0] or default_from
    end = window[1] or default_to
    items, total = service.room_schedule(room_id, start, end, page)
    return {"items": [to_booking_read(item) for item in items], "total": total, "page": page.page, "size": page.size}


@router.post(
    "",
    dependencies=ADMIN_ONLY,
    response_model=RoomRead,
    status_code=status.HTTP_201_CREATED,
    responses={**CODE_CONFLICT, **VALIDATION_ERROR, **AUTH_ERRORS},
    summary="Добавить аудиторию",
)
def create_room(payload: RoomCreate, service: RoomServiceDep) -> object:
    return service.create(payload)


@router.patch(
    "/{room_id}",
    dependencies=ADMIN_ONLY,
    response_model=RoomRead,
    status_code=status.HTTP_200_OK,
    responses={**NOT_FOUND, **CODE_CONFLICT, **VALIDATION_ERROR, **AUTH_ERRORS},
    summary="Изменить аудиторию",
)
def update_room(room_id: int, payload: RoomUpdate, service: RoomServiceDep) -> object:
    """Изменяются только переданные поля; `equipment` заменяет состав оборудования целиком."""
    return service.update(room_id, payload)


@router.delete(
    "/{room_id}",
    dependencies=ADMIN_ONLY,
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**NOT_FOUND, **error(409, "У аудитории есть брони"), **AUTH_ERRORS},
    summary="Удалить аудиторию",
)
def delete_room(room_id: int, service: RoomServiceDep) -> Response:
    service.delete(room_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
