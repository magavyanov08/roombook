from datetime import UTC, datetime, timedelta
from typing import Literal

import jwt
from passlib.context import CryptContext

from app.config import get_settings

TokenType = Literal["access", "refresh"]

password_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
DUMMY_HASH = password_context.hash("dummy-password-for-timing")


class TokenError(Exception):
    pass


def hash_password(password: str) -> str:
    return password_context.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    if password_hash is None:
        password_context.verify(password, DUMMY_HASH)
        return False
    return password_context.verify(password, password_hash)


def token_lifetime(token_type: TokenType) -> timedelta:
    settings = get_settings()
    if token_type == "access":
        return timedelta(minutes=settings.access_token_minutes)
    return timedelta(days=settings.refresh_token_days)


def create_token(user_id: int, role: str, token_type: TokenType, jti: str | None = None) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict[str, object] = {
        "sub": str(user_id),
        "role": role,
        "type": token_type,
        "iat": now,
        "exp": now + token_lifetime(token_type),
    }
    if jti is not None:
        payload["jti"] = jti
    return jwt.encode(payload, settings.secret_key.get_secret_value(), algorithm=settings.jwt_algorithm)


def decode_token(token: str, expected_type: TokenType) -> tuple[int, str, str | None]:
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.secret_key.get_secret_value(),
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "role", "type", "exp", "iat"]},
        )
    except jwt.PyJWTError as error:
        raise TokenError from error
    if payload.get("type") != expected_type:
        raise TokenError
    try:
        jti = payload.get("jti")
        return int(payload["sub"]), str(payload["role"]), str(jti) if jti is not None else None
    except (TypeError, ValueError) as error:
        raise TokenError from error
