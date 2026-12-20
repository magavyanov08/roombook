from fastapi import APIRouter, Response, status

from app.dependencies import ADMIN_ONLY, DirectoryServiceDep
from app.schemas.common import AUTH_ERRORS, VALIDATION_ERROR, error
from app.schemas.directory import DepartmentCreate, DepartmentRead, EquipmentCreate, EquipmentRead

router = APIRouter(tags=["directory"])

DEPARTMENT_CONFLICT = error(409, "Подразделение с таким названием уже есть")


@router.get(
    "/departments", response_model=list[DepartmentRead], status_code=status.HTTP_200_OK, summary="Подразделения"
)
def list_departments(service: DirectoryServiceDep) -> object:
    return service.departments()


@router.post(
    "/departments",
    dependencies=ADMIN_ONLY,
    response_model=DepartmentRead,
    status_code=status.HTTP_201_CREATED,
    responses={**DEPARTMENT_CONFLICT, **VALIDATION_ERROR, **AUTH_ERRORS},
    summary="Добавить подразделение",
)
def create_department(payload: DepartmentCreate, service: DirectoryServiceDep) -> object:
    return service.create_department(payload)


@router.patch(
    "/departments/{department_id}",
    dependencies=ADMIN_ONLY,
    response_model=DepartmentRead,
    status_code=status.HTTP_200_OK,
    responses={**error(404, "Подразделение не найдено"), **DEPARTMENT_CONFLICT, **VALIDATION_ERROR, **AUTH_ERRORS},
    summary="Переименовать подразделение",
)
def rename_department(department_id: int, payload: DepartmentCreate, service: DirectoryServiceDep) -> object:
    return service.rename_department(department_id, payload)


@router.delete(
    "/departments/{department_id}",
    dependencies=ADMIN_ONLY,
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        **error(404, "Подразделение не найдено"),
        **error(409, "В подразделении есть сотрудники или закреплённые аудитории"),
        **AUTH_ERRORS,
    },
    summary="Удалить подразделение",
)
def delete_department(department_id: int, service: DirectoryServiceDep) -> Response:
    service.delete_department(department_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/equipment", response_model=list[EquipmentRead], status_code=status.HTTP_200_OK, summary="Оборудование")
def list_equipment(service: DirectoryServiceDep) -> object:
    return service.equipment()


@router.post(
    "/equipment",
    dependencies=ADMIN_ONLY,
    response_model=EquipmentRead,
    status_code=status.HTTP_201_CREATED,
    responses={**error(409, "Такое оборудование уже есть в справочнике"), **VALIDATION_ERROR, **AUTH_ERRORS},
    summary="Добавить оборудование",
)
def create_equipment(payload: EquipmentCreate, service: DirectoryServiceDep) -> object:
    return service.create_equipment(payload)
