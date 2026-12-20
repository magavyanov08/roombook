import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.request_id import REQUEST_ID_HEADER, current_request_id

logger = logging.getLogger("roombook.errors")


class AppError(Exception):
    status_code = 400
    code = "bad_request"

    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


class NotFoundError(AppError):
    status_code = 404
    code = "not_found"


class ConflictError(AppError):
    status_code = 409
    code = "conflict"


class UnauthorizedError(AppError):
    status_code = 401
    code = "unauthorized"


class ForbiddenError(AppError):
    status_code = 403
    code = "forbidden"


class FieldError(Exception):
    def __init__(self, field: str, message: str) -> None:
        super().__init__(message)
        self.field = field
        self.message = message


HTTP_CODES = {400: "bad_request", 401: "unauthorized", 403: "forbidden", 404: "not_found", 405: "method_not_allowed"}


def error_body(code: str, message: str, details: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    return {"code": code, "message": message, "details": details or [], "request_id": current_request_id()}


def error_response(status: int, body: dict[str, Any], headers: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse(
        status_code=status, content=body, headers={REQUEST_ID_HEADER: body["request_id"], **(headers or {})}
    )


async def app_error_handler(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, AppError)
    headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
    return error_response(exc.status_code, error_body(exc.code, exc.detail), headers)


async def field_error_handler(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, FieldError)
    details = [{"field": exc.field, "message": exc.message, "location": "body"}]
    return error_response(422, error_body("validation_error", exc.message, details))


def _clean(message: str) -> str:
    return message.removeprefix("Value error, ")


async def validation_error_handler(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    details = []
    for error in exc.errors():
        location = [str(part) for part in error["loc"]]
        details.append(
            {
                "field": location[1] if len(location) > 1 else "",
                "message": _clean(str(error["msg"])),
                "location": location[0] if location else "",
            }
        )
    message = details[0]["message"] if len(details) == 1 else "Проверьте правильность заполнения полей"
    return error_response(422, error_body("validation_error", message, details))


async def http_error_handler(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, StarletteHTTPException)
    message = "Ресурс не найден" if exc.status_code == 404 else str(exc.detail)
    headers = dict(exc.headers or {})
    return error_response(exc.status_code, error_body(HTTP_CODES.get(exc.status_code, "http_error"), message), headers)


async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Необработанная ошибка %s %s", request.method, request.url.path, exc_info=exc)
    return error_response(500, error_body("internal_error", "Внутренняя ошибка сервера. Мы уже разбираемся."))


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(RequestValidationError, validation_error_handler)
    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(FieldError, field_error_handler)
    app.add_exception_handler(StarletteHTTPException, http_error_handler)
    app.add_exception_handler(Exception, unhandled_error_handler)
