from collections.abc import Sequence

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.core.pagination import Pagination
from app.models import User
from app.repositories.users import UserRepository
from app.schemas.auth import UserUpdate
from app.services.auth import AuthService


class UserService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.users = UserRepository(session)

    def search(self, page: Pagination, role: str | None, q: str) -> tuple[Sequence[User], int]:
        return self.users.list(page, role, q)

    def update(self, user_id: int, payload: UserUpdate, actor: User) -> User:
        user = self.users.get(user_id)
        if user is None:
            raise NotFoundError("Пользователь не найден")
        if user.id == actor.id and (payload.role == "employee" or payload.is_active is False):
            raise ConflictError("Нельзя снять права администратора или заблокировать самого себя")
        changed = (payload.role is not None and payload.role != user.role) or (
            payload.is_active is not None and payload.is_active != user.is_active
        )
        if payload.role is not None:
            user.role = payload.role
        if payload.is_active is not None:
            user.is_active = payload.is_active
        if changed:
            AuthService(self.session).revoke_all(user.id)
        self.session.commit()
        return user
