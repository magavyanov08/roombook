from typing import Annotated

from fastapi import APIRouter, Query, status

from app.core.errors import ConflictError
from app.core.pagination import PaginationDep
from app.schemas.common import VALIDATION_ERROR, Page, error
from app.schemas.room import RoomCreate, RoomRead, RoomSort

router = APIRouter(prefix="/rooms", tags=["rooms"])

EQUIPMENT = {1: "Проектор", 2: "Маркерная доска", 3: "Интерактивная панель", 4: "Компьютеры"}
ROOMS: dict[int, dict[str, object]] = {}


@router.get("", response_model=Page[RoomRead], status_code=status.HTTP_200_OK, summary="Аудитории")
def list_rooms(
    page: PaginationDep,
    min_capacity: Annotated[int, Query(ge=1)] = 1,
    sort: RoomSort = "code",
) -> dict[str, object]:
    items = [room for room in ROOMS.values() if int(str(room["capacity"])) >= min_capacity]
    key = sort.removeprefix("-")
    items.sort(key=lambda room: str(room[key]) if key == "code" else int(str(room[key])), reverse=sort.startswith("-"))
    return {
        "items": items[page.offset : page.offset + page.size],
        "total": len(items),
        "page": page.page,
        "size": page.size,
    }


@router.post(
    "",
    response_model=RoomRead,
    status_code=status.HTTP_201_CREATED,
    responses={**error(409, "Аудитория с таким кодом уже есть"), **VALIDATION_ERROR},
    summary="Добавить аудиторию",
)
def create_room(payload: RoomCreate) -> dict[str, object]:
    if any(room["code"] == payload.code for room in ROOMS.values()):
        raise ConflictError("Аудитория с таким кодом уже есть")
    room_id = len(ROOMS) + 1
    room = {
        "id": room_id,
        **payload.model_dump(exclude={"equipment_ids"}),
        "equipment": [{"id": item, "name": EQUIPMENT[item]} for item in payload.equipment_ids if item in EQUIPMENT],
    }
    ROOMS[room_id] = room
    return room
