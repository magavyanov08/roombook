from collections.abc import Callable
from datetime import datetime
from typing import Annotated

from fastapi import Depends, Query
from fastapi.exceptions import RequestValidationError
from fastapi.security import OAuth2PasswordBearer
from pydantic import AwareDatetime, ValidationError

from app.core.errors import ForbiddenError, NotFoundError, UnauthorizedError
from app.db import DbSession
from app.models import Booking, User
from app.schemas.room import RoomFilters, RoomSort
from app.services.auth import AuthService
from app.services.bookings import BookingService
from app.services.directory import DirectoryService
from app.services.rooms import RoomService


def get_room_service(session: DbSession) -> RoomService:
    return RoomService(session)


def get_booking_service(session: DbSession) -> BookingService:
    return BookingService(session)


def get_directory_service(session: DbSession) -> DirectoryService:
    return DirectoryService(session)


RoomServiceDep = Annotated[RoomService, Depends(get_room_service)]
BookingServiceDep = Annotated[BookingService, Depends(get_booking_service)]
DirectoryServiceDep = Annotated[DirectoryService, Depends(get_directory_service)]


def room_filters(
    *,
    q: Annotated[str, Query(max_length=50, description="Подстрока кода аудитории или корпуса")] = "",
    building: Annotated[str | None, Query(max_length=20, description="Корпус")] = None,
    min_capacity: Annotated[int, Query(ge=1, le=500, description="Вместимость не меньше")] = 1,
    equipment: Annotated[list[int] | None, Query(description="Нужное оборудование, можно несколько")] = None,
    free_from: Annotated[AwareDatetime | None, Query(description="Свободна с (ISO 8601 с часовым поясом)")] = None,
    free_to: Annotated[AwareDatetime | None, Query(description="Свободна до")] = None,
    sort: Annotated[RoomSort, Query(description="Сортировка")] = "code",
    include_inactive: Annotated[bool, Query(description="Показать и закрытые аудитории")] = False,
) -> RoomFilters:
    try:
        return RoomFilters(
            q=q,
            building=building,
            min_capacity=min_capacity,
            equipment=equipment or [],
            free_from=free_from,
            free_to=free_to,
            sort=sort,
            active_only=not include_inactive,
        )
    except ValidationError as error:
        raise RequestValidationError(
            [{**item, "loc": ("query", "free_to"), "msg": item["msg"]} for item in error.errors()]
        ) from error


RoomFiltersDep = Annotated[RoomFilters, Depends(room_filters)]

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token", auto_error=False)


def get_current_user(session: DbSession, token: Annotated[str | None, Depends(oauth2_scheme)]) -> User:
    if not token:
        raise UnauthorizedError("Требуется вход")
    return AuthService(session).user_from_access_token(token)


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_role(*roles: str) -> Callable[[User], User]:
    def checker(user: CurrentUser) -> User:
        if user.role not in roles:
            raise ForbiddenError("Недостаточно прав для этого действия")
        return user

    return checker


Admin = Annotated[User, Depends(require_role("admin"))]
ADMIN_ONLY = [Depends(require_role("admin"))]


def get_owned_booking(booking_id: int, user: CurrentUser, service: BookingServiceDep) -> Booking:
    booking = service.get(booking_id)
    if user.role != "admin" and booking.user_id != user.id:
        raise NotFoundError("Бронь не найдена")
    return booking


OwnedBooking = Annotated[Booking, Depends(get_owned_booking)]


def period(
    period_from: Annotated[AwareDatetime | None, Query(alias="from", description="Начало периода")] = None,
    period_to: Annotated[AwareDatetime | None, Query(alias="to", description="Конец периода")] = None,
) -> tuple[datetime | None, datetime | None]:
    return period_from, period_to


PeriodDep = Annotated[tuple[datetime | None, datetime | None], Depends(period)]
