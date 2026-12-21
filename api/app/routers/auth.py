from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from fastapi.security import OAuth2PasswordRequestForm

from app.db import DbSession
from app.dependencies import CurrentUser
from app.schemas.auth import RefreshRequest, RegisterRequest, TokenPair, UserRead
from app.schemas.common import VALIDATION_ERROR, error
from app.services.auth import AuthService, to_user_read

router = APIRouter(prefix="/auth", tags=["auth"])


def get_auth_service(session: DbSession) -> AuthService:
    return AuthService(session)


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    responses={**error(409, "Пользователь с таким e-mail уже зарегистрирован"), **VALIDATION_ERROR},
    summary="Регистрация сотрудника",
)
def register(payload: RegisterRequest, service: AuthServiceDep) -> dict[str, object]:
    return to_user_read(service.register(payload))


@router.post(
    "/token",
    response_model=TokenPair,
    status_code=status.HTTP_200_OK,
    responses=error(401, "Неверный e-mail или пароль"),
    summary="Вход (OAuth2 password flow)",
)
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], service: AuthServiceDep) -> TokenPair:
    """В поле `username` передаётся e-mail. Сообщение об ошибке одинаковое для неверного e-mail и неверного пароля."""
    return service.login(form.username, form.password)


@router.post(
    "/refresh",
    response_model=TokenPair,
    status_code=status.HTTP_200_OK,
    responses=error(401, "Сессия истекла, войдите снова"),
    summary="Обновить токены",
)
def refresh(payload: RefreshRequest, service: AuthServiceDep) -> TokenPair:
    return service.refresh(payload.refresh_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="Выход: отзыв refresh-токена")
def logout(payload: RefreshRequest, service: AuthServiceDep) -> Response:
    """Повторный выход с тем же токеном тоже возвращает 204."""
    service.logout(payload.refresh_token)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", response_model=UserRead, status_code=status.HTTP_200_OK, responses=error(401, "Требуется вход"))
def me(user: CurrentUser) -> dict[str, object]:
    return to_user_read(user)
