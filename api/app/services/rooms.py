from collections.abc import Sequence

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, FieldError, NotFoundError
from app.core.pagination import Pagination
from app.models import Room, RoomEquipment
from app.repositories.directory import DirectoryRepository
from app.repositories.rooms import RoomRepository
from app.schemas.room import EquipmentItem, RoomCreate, RoomFilters, RoomUpdate


class RoomService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.rooms = RoomRepository(session)
        self.directory = DirectoryRepository(session)

    def search(self, filters: RoomFilters, page: Pagination) -> tuple[Sequence[Room], int]:
        return self.rooms.list(filters, page)

    def get(self, room_id: int) -> Room:
        room = self.rooms.get(room_id)
        if room is None:
            raise NotFoundError("Аудитория не найдена")
        return room

    def _check_department(self, department_id: int | None) -> None:
        if department_id is not None and self.directory.department(department_id) is None:
            raise FieldError("department_id", "Подразделение не найдено")

    def _set_equipment(self, room: Room, items: list[EquipmentItem]) -> None:
        known = self.directory.equipment_by_ids({item.equipment_id for item in items})
        missing = [item.equipment_id for item in items if item.equipment_id not in known]
        if missing:
            raise FieldError("equipment", f"Нет такого оборудования: {', '.join(map(str, missing))}")
        current = {link.equipment_id: link for link in room.equipment_links}
        wanted = {item.equipment_id: item.quantity for item in items}
        for equipment_id, link in current.items():
            if equipment_id not in wanted:
                room.equipment_links.remove(link)
            else:
                link.quantity = wanted[equipment_id]
        for equipment_id, quantity in wanted.items():
            if equipment_id not in current:
                room.equipment_links.append(RoomEquipment(equipment=known[equipment_id], quantity=quantity))

    def create(self, payload: RoomCreate) -> Room:
        if self.rooms.code_taken(payload.code):
            raise ConflictError(f"Аудитория {payload.code} уже есть")
        self._check_department(payload.department_id)
        room = Room(**payload.model_dump(exclude={"equipment"}), equipment_links=[])
        self._set_equipment(room, payload.equipment)
        self.rooms.add(room)
        self.session.commit()
        return self.get(room.id)

    def update(self, room_id: int, payload: RoomUpdate) -> Room:
        room = self.get(room_id)
        changes = payload.model_dump(exclude_unset=True, exclude={"equipment"})
        for field in ("code", "building", "floor", "capacity", "description", "is_active"):
            if field in changes and changes[field] is None:
                raise FieldError(field, "Поле не может быть пустым")
        if "code" in changes and self.rooms.code_taken(changes["code"], exclude_id=room_id):
            raise ConflictError(f"Аудитория {changes['code']} уже есть")
        if "department_id" in changes:
            self._check_department(changes["department_id"])
        for key, value in changes.items():
            setattr(room, key, value)
        if payload.equipment is not None:
            self._set_equipment(room, payload.equipment)
        self.session.commit()
        self.session.expire(room)
        return self.get(room_id)

    def delete(self, room_id: int) -> None:
        room = self.get(room_id)
        if self.rooms.has_bookings(room_id):
            raise ConflictError("У аудитории есть брони — сделайте её неактивной вместо удаления")
        self.rooms.delete(room)
        self.session.commit()
