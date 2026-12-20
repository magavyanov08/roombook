import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.core.errors import register_error_handlers
from app.core.headers import security_headers
from app.core.logging import log_requests
from app.core.request_id import assign_request_id
from app.routers import auth, bookings, directory, health, rooms, users

DESCRIPTION = """
RoomBook — бронирование аудиторий университета.

* Списки — конверт `{items, total, page, size}`.
* Ошибки — `{code, message, details, request_id}`, идентификатор запроса также в заголовке `X-Request-ID`.
"""


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    app = FastAPI(title=settings.app_name, version=settings.version, description=DESCRIPTION)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["Content-Type", "Authorization", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )
    app.middleware("http")(security_headers)
    app.middleware("http")(log_requests)
    app.middleware("http")(assign_request_id)
    register_error_handlers(app)
    app.include_router(health.router)
    for module in (auth, users, directory, rooms, bookings):
        app.include_router(module.router, prefix=settings.api_prefix)
    return app


app = create_app()
