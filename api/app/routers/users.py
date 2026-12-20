from typing import Annotated, Literal

from fastapi import APIRouter, Query, status

from app.core.errors import ConflictError, NotFoundError
from app.core.pagination import PaginationDep
from app.db import DbSession
from app.dependencies import Admin
from app.repositories.users import UserRepository
from app.schemas.auth import UserRead, UserUpdate
from app.schemas.common import AUTH_ERRORS, VALIDATION_ERROR, Page, error
from app.services.auth import to_user_read

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=Page[UserRead], status_code=status.HTTP_200_OK, responses=AUTH_ERRORS)
def list_users(
    _: Admin,
    session: DbSession,
    page: PaginationDep,
    role: Annotated[Literal["employee", "admin"] | None, Query()] = None,
    q: Annotated[str, Query(max_length=100, description="Имя или e-mail")] = "",
) -> dict[str, object]:
    items, total = UserRepository(session).list(page, role, q)
    return {"items": [to_user_read(user) for user in items], "total": total, "page": page.page, "size": page.size}


@router.patch(
    "/{user_id}",
    response_model=UserRead,
    status_code=status.HTTP_200_OK,
    responses={**error(404, "Пользователь не найден"), **VALIDATION_ERROR, **AUTH_ERRORS},
)
def update_user(user_id: int, payload: UserUpdate, admin: Admin, session: DbSession) -> dict[str, object]:
    """Роль и активность. Администратор не может снять права или заблокировать сам себя."""
    user = UserRepository(session).get(user_id)
    if user is None:
        raise NotFoundError("Пользователь не найден")
    if user.id == admin.id and (payload.role == "employee" or payload.is_active is False):
        raise ConflictError("Нельзя снять права администратора или заблокировать самого себя")
    if payload.role is not None:
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active
    session.commit()
    return to_user_read(user)
