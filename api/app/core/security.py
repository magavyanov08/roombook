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


def create_token(user_id: int, role: str, token_type: TokenType) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    lifetime = (
        timedelta(minutes=settings.access_token_minutes)
        if token_type == "access"
        else timedelta(days=settings.refresh_token_days)
    )
    payload = {"sub": str(user_id), "role": role, "type": token_type, "iat": now, "exp": now + lifetime}
    return jwt.encode(payload, settings.secret_key.get_secret_value(), algorithm=settings.jwt_algorithm)


def decode_token(token: str, expected_type: TokenType) -> tuple[int, str]:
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
        return int(payload["sub"]), str(payload["role"])
    except (TypeError, ValueError) as error:
        raise TokenError from error
