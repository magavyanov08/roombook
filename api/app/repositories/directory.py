from collections.abc import Sequence

from sqlalchemy import exists, func, select
from sqlalchemy.orm import Session

from app.models import Department, Equipment, Room, RoomEquipment, User


class DirectoryRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def departments(self) -> Sequence[Department]:
        return self.session.scalars(select(Department).order_by(Department.name)).all()

    def department(self, department_id: int) -> Department | None:
        return self.session.get(Department, department_id)

    def department_name_taken(self, name: str, exclude_id: int | None = None) -> bool:
        query = select(Department.id).where(func.lower(Department.name) == name.lower())
        if exclude_id is not None:
            query = query.where(Department.id != exclude_id)
        return self.session.scalar(query) is not None

    def department_in_use(self, department_id: int) -> bool:
        users = exists().where(User.department_id == department_id)
        rooms = exists().where(Room.department_id == department_id)
        return bool(self.session.scalar(select(users | rooms)))

    def equipment(self) -> Sequence[Equipment]:
        return self.session.scalars(select(Equipment).order_by(Equipment.name)).all()

    def equipment_by_ids(self, ids: set[int]) -> dict[int, Equipment]:
        if not ids:
            return {}
        return {item.id: item for item in self.session.scalars(select(Equipment).where(Equipment.id.in_(ids)))}

    def equipment_name_taken(self, name: str) -> bool:
        return self.session.scalar(select(Equipment.id).where(func.lower(Equipment.name) == name.lower())) is not None

    def equipment_in_use(self, equipment_id: int) -> bool:
        return bool(self.session.scalar(select(exists().where(RoomEquipment.equipment_id == equipment_id))))

    def add(self, item: Department | Equipment) -> None:
        self.session.add(item)

    def delete(self, item: Department) -> None:
        self.session.delete(item)
