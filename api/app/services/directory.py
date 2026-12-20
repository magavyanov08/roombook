from collections.abc import Sequence

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.models import Department, Equipment
from app.repositories.directory import DirectoryRepository
from app.schemas.directory import DepartmentCreate, EquipmentCreate


class DirectoryService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.repo = DirectoryRepository(session)

    def departments(self) -> Sequence[Department]:
        return self.repo.departments()

    def create_department(self, payload: DepartmentCreate) -> Department:
        if self.repo.department_name_taken(payload.name):
            raise ConflictError("Подразделение с таким названием уже есть")
        department = Department(name=payload.name)
        self.repo.add(department)
        self.session.commit()
        return department

    def rename_department(self, department_id: int, payload: DepartmentCreate) -> Department:
        department = self.repo.department(department_id)
        if department is None:
            raise NotFoundError("Подразделение не найдено")
        if self.repo.department_name_taken(payload.name, exclude_id=department_id):
            raise ConflictError("Подразделение с таким названием уже есть")
        department.name = payload.name
        self.session.commit()
        return department

    def delete_department(self, department_id: int) -> None:
        department = self.repo.department(department_id)
        if department is None:
            raise NotFoundError("Подразделение не найдено")
        if self.repo.department_in_use(department_id):
            raise ConflictError("В подразделении есть сотрудники или закреплённые аудитории")
        self.repo.delete(department)
        self.session.commit()

    def equipment(self) -> Sequence[Equipment]:
        return self.repo.equipment()

    def create_equipment(self, payload: EquipmentCreate) -> Equipment:
        if self.repo.equipment_name_taken(payload.name):
            raise ConflictError("Такое оборудование уже есть в справочнике")
        item = Equipment(name=payload.name)
        self.repo.add(item)
        self.session.commit()
        return item
