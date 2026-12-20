from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status

from app.core.pagination import PaginationDep
from app.db import DbSession
from app.dependencies import Admin
from app.schemas.auth import UserRead, UserUpdate
from app.schemas.common import AUTH_ERRORS, VALIDATION_ERROR, Page, error
from app.services.auth import to_user_read
from app.services.users import UserService

router = APIRouter(prefix="/users", tags=["users"])


def get_user_service(session: DbSession) -> UserService:
    return UserService(session)


UserServiceDep = Annotated[UserService, Depends(get_user_service)]


@router.get("", response_model=Page[UserRead], status_code=status.HTTP_200_OK, responses=AUTH_ERRORS)
def list_users(
    _: Admin,
    service: UserServiceDep,
    page: PaginationDep,
    role: Annotated[Literal["employee", "admin"] | None, Query()] = None,
    q: Annotated[str, Query(max_length=100, description="Имя или e-mail")] = "",
) -> dict[str, object]:
    items, total = service.search(page, role, q)
    return {"items": [to_user_read(user) for user in items], "total": total, "page": page.page, "size": page.size}


@router.patch(
    "/{user_id}",
    response_model=UserRead,
    status_code=status.HTTP_200_OK,
    responses={
        **error(404, "Пользователь не найден"),
        **error(409, "Нельзя снять права администратора или заблокировать самого себя"),
        **VALIDATION_ERROR,
        **AUTH_ERRORS,
    },
)
def update_user(user_id: int, payload: UserUpdate, admin: Admin, service: UserServiceDep) -> dict[str, object]:
    """Роль и доступ. После изменения все refresh-токены пользователя отзываются."""
    return to_user_read(service.update(user_id, payload, admin))
