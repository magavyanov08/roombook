from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    ValidationInfo,
    field_serializer,
    field_validator,
)

MIN_DURATION = timedelta(minutes=15)
MAX_DURATION = timedelta(hours=8)
MAX_AHEAD = timedelta(days=90)

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]
Status = Literal["active", "cancelled"]


def check_period(starts_at: datetime, ends_at: datetime) -> None:
    if ends_at <= starts_at:
        raise ValueError("Окончание должно быть позже начала")
    if not MIN_DURATION <= ends_at - starts_at <= MAX_DURATION:
        raise ValueError("Длительность брони — от 15 минут до 8 часов")


class BookingCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "room_id": 3,
                    "title": "Консультация по курсовым работам",
                    "starts_at": "2027-02-15T10:00:00+05:00",
                    "ends_at": "2027-02-15T11:30:00+05:00",
                }
            ]
        },
    )

    room_id: int = Field(ge=1)
    title: Title
    starts_at: AwareDatetime
    ends_at: AwareDatetime

    @field_validator("ends_at")
    @classmethod
    def valid_period(cls, value: datetime, info: ValidationInfo) -> datetime:
        if "starts_at" in info.data:
            check_period(info.data["starts_at"], value)
        return value


class BookingUpdate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"examples": [{"status": "cancelled"}, {"starts_at": "2027-02-15T12:00:00+05:00"}]},
    )

    title: Title | None = None
    starts_at: AwareDatetime | None = None
    ends_at: AwareDatetime | None = None
    status: Literal["cancelled"] | None = None


class BookingRoom(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    building: str


class BookingUser(BaseModel):
    id: int
    full_name: str


class BookingRead(BaseModel):
    id: int
    room: BookingRoom
    user: BookingUser
    title: str
    starts_at: datetime
    ends_at: datetime
    status: Status
    created_at: datetime

    @field_serializer("starts_at", "ends_at", "created_at")
    def as_utc(self, value: datetime) -> str:
        return value.astimezone(UTC).isoformat().replace("+00:00", "Z")


class BookingFilters(BaseModel):
    room_id: int | None = None
    period_from: datetime | None = None
    period_to: datetime | None = None
    status: Status | None = None
    user_id: int | None = None
    order: Literal["asc", "desc"] = "asc"
