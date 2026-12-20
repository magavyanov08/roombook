import re
from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints, model_validator

CODE_PATTERN = re.compile(r"^[A-ZА-ЯЁ]{1,3}-\d{2,4}[A-ZА-ЯЁ]?$")


def normalize(value: object) -> object:
    return value.strip().upper() if isinstance(value, str) else value


def check_code(value: str) -> str:
    if not CODE_PATTERN.match(value):
        raise ValueError("Код аудитории — буквы корпуса, дефис и номер, например B-204")
    return value


RoomCode = Annotated[str, BeforeValidator(normalize), AfterValidator(check_code)]
Building = Annotated[str, BeforeValidator(normalize), StringConstraints(min_length=1, max_length=20)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]
RoomSort = Literal["code", "capacity", "-capacity", "floor"]


class EquipmentItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    equipment_id: int = Field(ge=1)
    quantity: int = Field(default=1, ge=1, le=200)


def check_unique_equipment(items: list[EquipmentItem] | None) -> list[EquipmentItem] | None:
    if items is not None and len({item.equipment_id for item in items}) != len(items):
        raise ValueError("Оборудование в списке повторяется")
    return items


EquipmentList = Annotated[list[EquipmentItem], Field(max_length=20), AfterValidator(check_unique_equipment)]


class RoomCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "code": "B-204",
                    "building": "B",
                    "floor": 2,
                    "capacity": 32,
                    "department_id": 1,
                    "equipment": [{"equipment_id": 1, "quantity": 1}, {"equipment_id": 4, "quantity": 20}],
                }
            ]
        },
    )

    code: RoomCode
    building: Building
    floor: int = Field(ge=-2, le=30)
    capacity: int = Field(ge=1, le=500)
    department_id: int | None = Field(default=None, ge=1)
    description: Description = ""
    is_active: bool = True
    equipment: EquipmentList = Field(default_factory=list)


class RoomUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", json_schema_extra={"examples": [{"capacity": 40, "is_active": False}]})

    code: RoomCode | None = None
    building: Building | None = None
    floor: int | None = Field(default=None, ge=-2, le=30)
    capacity: int | None = Field(default=None, ge=1, le=500)
    department_id: int | None = Field(default=None, ge=1)
    description: Description | None = None
    is_active: bool | None = None
    equipment: EquipmentList | None = None


class RoomEquipmentRead(BaseModel):
    id: int
    name: str
    quantity: int


class RoomRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    building: str
    floor: int
    capacity: int
    department_id: int | None
    description: str
    is_active: bool
    equipment: list[RoomEquipmentRead]


class RoomFilters(BaseModel):
    q: str = ""
    building: str | None = None
    min_capacity: int = 1
    equipment: list[int] = Field(default_factory=list)
    free_from: datetime | None = None
    free_to: datetime | None = None
    sort: RoomSort = "code"
    active_only: bool = True

    @model_validator(mode="after")
    def both_or_none(self) -> Self:
        if (self.free_from is None) != (self.free_to is None):
            raise ValueError("free_from и free_to передаются вместе")
        if self.free_from and self.free_to and self.free_to <= self.free_from:
            raise ValueError("free_to должно быть позже free_from")
        return self
