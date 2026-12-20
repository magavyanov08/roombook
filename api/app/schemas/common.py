from typing import Any

from pydantic import BaseModel, Field


class Page[T](BaseModel):
    items: list[T]
    total: int = Field(ge=0, description="Всего записей, подходящих под фильтр")
    page: int = Field(ge=1)
    size: int = Field(ge=1)


class ErrorDetail(BaseModel):
    field: str = Field(description="Имя поля; пусто для ошибки уровня запроса")
    message: str
    location: str = Field(description="body, query или path")


class ErrorResponse(BaseModel):
    code: str = Field(description="Машиночитаемый код: not_found, conflict, validation_error, unauthorized…")
    message: str = Field(description="Сообщение для пользователя")
    details: list[ErrorDetail] = Field(description="Ошибки по полям")
    request_id: str = Field(description="Идентификатор запроса, тот же, что в заголовке X-Request-ID")


CODES = {401: "unauthorized", 403: "forbidden", 404: "not_found", 409: "conflict"}


def error(status_code: int, description: str) -> dict[int | str, dict[str, Any]]:
    return {
        status_code: {
            "model": ErrorResponse,
            "description": description,
            "content": {
                "application/json": {
                    "example": {
                        "code": CODES.get(status_code, "error"),
                        "message": description,
                        "details": [],
                        "request_id": "3f2c…",
                    }
                }
            },
        }
    }


VALIDATION_ERROR: dict[int | str, dict[str, Any]] = {
    422: {
        "model": ErrorResponse,
        "description": "Нарушены ограничения полей",
        "content": {
            "application/json": {
                "example": {
                    "code": "validation_error",
                    "message": "Неверная контрольная цифра ISBN",
                    "details": [{"field": "isbn", "message": "Неверная контрольная цифра ISBN", "location": "body"}],
                    "request_id": "3f2c…",
                }
            }
        },
    }
}

AUTH_ERRORS: dict[int | str, dict[str, Any]] = {
    **error(401, "Требуется вход"),
    **error(403, "Недостаточно прав для этого действия"),
}
