import re
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints

CODE_PATTERN = re.compile(r"^[A-ZА-ЯЁ]{1,3}-\d{2,4}[A-ZА-ЯЁ]?$")


def normalize(value: object) -> object:
    return value.strip().upper() if isinstance(value, str) else value


def check_code(value: str) -> str:
    if not CODE_PATTERN.match(value):
        raise ValueError("Код аудитории — буквы корпуса, дефис и номер, например B-204")
    return value


RoomCode = Annotated[str, BeforeValidator(normalize), AfterValidator(check_code)]
Building = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, min_length=1, max_length=20)]
RoomSort = Literal["code", "capacity", "-capacity", "floor"]


class RoomCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [{"code": "B-204", "building": "B", "floor": 2, "capacity": 32, "equipment_ids": [1, 4]}]
        },
    )

    code: RoomCode
    building: Building
    floor: int = Field(ge=-2, le=30)
    capacity: int = Field(ge=1, le=500)
    department_id: int | None = Field(default=None, ge=1)
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] = ""
    is_active: bool = True
    equipment_ids: list[int] = Field(default_factory=list, max_length=20)


class EquipmentRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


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
    equipment: list[EquipmentRef]
