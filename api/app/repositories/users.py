from collections.abc import Sequence

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.pagination import Pagination
from app.models import Profile, User


class UserRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def get(self, user_id: int) -> User | None:
        return self.session.scalar(select(User).where(User.id == user_id).options(selectinload(User.profile)))

    def by_email(self, email: str) -> User | None:
        query = select(User).where(func.lower(User.email) == email.lower()).options(selectinload(User.profile))
        return self.session.scalar(query)

    def list(self, page: Pagination, role: str | None, q: str) -> tuple[Sequence[User], int]:
        query = select(User).join(User.profile)
        if role is not None:
            query = query.where(User.role == role)
        if q.strip():
            pattern = f"%{q.strip()}%"
            query = query.where(Profile.full_name.ilike(pattern) | User.email.ilike(pattern))
        total = self.session.scalar(select(func.count()).select_from(query.subquery())) or 0
        query = query.options(selectinload(User.profile)).order_by(Profile.full_name, User.id)
        return self.session.scalars(query.offset(page.offset).limit(page.size)).all(), total

    def add(self, user: User) -> None:
        self.session.add(user)
