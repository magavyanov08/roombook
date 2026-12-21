import secrets
from datetime import UTC, datetime

from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, FieldError, UnauthorizedError
from app.core.security import TokenError, create_token, decode_token, hash_password, token_lifetime, verify_password
from app.models import Department, Profile, RefreshToken, User
from app.repositories.users import UserRepository
from app.schemas.auth import RegisterRequest, TokenPair

INVALID_CREDENTIALS = "Неверный e-mail или пароль"
SESSION_EXPIRED = "Сессия истекла, войдите снова"


def to_user_read(user: User) -> dict[str, object]:
    profile = user.profile
    return {
        "id": user.id,
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active,
        "full_name": profile.full_name if profile else "",
        "position": profile.position if profile else "",
        "department_id": user.department_id,
    }


class AuthService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.users = UserRepository(session)

    def register(self, payload: RegisterRequest) -> User:
        if self.users.by_email(payload.email) is not None:
            raise ConflictError("Пользователь с таким e-mail уже зарегистрирован")
        if payload.department_id is not None and self.session.get(Department, payload.department_id) is None:
            raise FieldError("department_id", "Подразделение не найдено")
        user = User(
            email=payload.email,
            password_hash=hash_password(payload.password),
            role="employee",
            department_id=payload.department_id,
        )
        user.profile = Profile(full_name=payload.full_name, position=payload.position)
        self.users.add(user)
        try:
            self.session.commit()
        except IntegrityError as error:
            self.session.rollback()
            raise ConflictError("Пользователь с таким e-mail уже зарегистрирован") from error
        return user

    def login(self, email: str, password: str) -> TokenPair:
        user = self.users.by_email(email.strip())
        if not verify_password(password, user.password_hash if user else None) or user is None or not user.is_active:
            raise UnauthorizedError(INVALID_CREDENTIALS)
        return self._tokens(user)

    def _take_refresh(self, refresh_token: str) -> RefreshToken:
        try:
            user_id, _, jti = decode_token(refresh_token, "refresh")
        except TokenError as error:
            raise UnauthorizedError(SESSION_EXPIRED) from error
        stored = self.session.get(RefreshToken, jti) if jti else None
        if stored is None or stored.user_id != user_id or stored.expires_at <= datetime.now(UTC):
            raise UnauthorizedError(SESSION_EXPIRED)
        self.session.delete(stored)
        return stored

    def refresh(self, refresh_token: str) -> TokenPair:
        stored = self._take_refresh(refresh_token)
        user = self.users.get(stored.user_id)
        if user is None or not user.is_active:
            self.session.commit()
            raise UnauthorizedError(SESSION_EXPIRED)
        return self._tokens(user)

    def logout(self, refresh_token: str) -> None:
        try:
            self._take_refresh(refresh_token)
        except UnauthorizedError:
            return
        self.session.commit()

    def revoke_all(self, user_id: int) -> None:
        self.session.execute(delete(RefreshToken).where(RefreshToken.user_id == user_id))

    def user_from_access_token(self, token: str) -> User:
        try:
            user_id, _, _ = decode_token(token, "access")
        except TokenError as error:
            raise UnauthorizedError("Требуется вход") from error
        user = self.users.get(user_id)
        if user is None or not user.is_active:
            raise UnauthorizedError("Требуется вход")
        return user

    def _tokens(self, user: User) -> TokenPair:
        jti = secrets.token_hex(16)
        self.session.add(
            RefreshToken(jti=jti, user_id=user.id, expires_at=datetime.now(UTC) + token_lifetime("refresh"))
        )
        self.session.commit()
        return TokenPair(
            access_token=create_token(user.id, user.role, "access"),
            refresh_token=create_token(user.id, user.role, "refresh", jti),
        )
