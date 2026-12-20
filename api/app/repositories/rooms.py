from collections.abc import Sequence

from sqlalchemy import Select, exists, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.pagination import Pagination
from app.models import Booking, Room, RoomEquipment
from app.schemas.room import RoomFilters

SORTS = {
    "code": (Room.code.asc(),),
    "capacity": (Room.capacity.asc(), Room.code.asc()),
    "-capacity": (Room.capacity.desc(), Room.code.asc()),
    "floor": (Room.building.asc(), Room.floor.asc(), Room.code.asc()),
}


def _with_equipment(query: Select[tuple[Room]]) -> Select[tuple[Room]]:
    return query.options(selectinload(Room.equipment_links).selectinload(RoomEquipment.equipment))


class RoomRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def list(self, filters: RoomFilters, page: Pagination) -> tuple[Sequence[Room], int]:
        query = select(Room)
        if filters.active_only:
            query = query.where(Room.is_active.is_(True))
        if filters.q.strip():
            pattern = f"%{filters.q.strip()}%"
            query = query.where(or_(Room.code.ilike(pattern), Room.building.ilike(pattern)))
        if filters.building:
            query = query.where(Room.building == filters.building.upper())
        if filters.min_capacity > 1:
            query = query.where(Room.capacity >= filters.min_capacity)
        for equipment_id in filters.equipment:
            query = query.where(
                exists().where(RoomEquipment.room_id == Room.id, RoomEquipment.equipment_id == equipment_id)
            )
        if filters.free_from is not None and filters.free_to is not None:
            busy = exists().where(
                Booking.room_id == Room.id,
                Booking.status == "active",
                Booking.starts_at < filters.free_to,
                Booking.ends_at > filters.free_from,
            )
            query = query.where(~busy)
        total = self.session.scalar(select(func.count()).select_from(query.subquery())) or 0
        query = _with_equipment(query.order_by(*SORTS[filters.sort]).offset(page.offset).limit(page.size))
        return self.session.scalars(query).all(), total

    def get(self, room_id: int) -> Room | None:
        return self.session.scalar(_with_equipment(select(Room).where(Room.id == room_id)))

    def lock(self, room_id: int) -> Room | None:
        return self.session.scalar(select(Room).where(Room.id == room_id).with_for_update())

    def code_taken(self, code: str, exclude_id: int | None = None) -> bool:
        query = select(Room.id).where(Room.code == code)
        if exclude_id is not None:
            query = query.where(Room.id != exclude_id)
        return self.session.scalar(query) is not None

    def has_bookings(self, room_id: int) -> bool:
        return bool(self.session.scalar(select(exists().where(Booking.room_id == room_id))))

    def add(self, room: Room) -> None:
        self.session.add(room)

    def delete(self, room: Room) -> None:
        self.session.delete(room)
