import logging
import time
from collections.abc import Awaitable, Callable

from fastapi import Request, Response

from app.core.request_id import current_request_id

logger = logging.getLogger("roombook.requests")


async def log_requests(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000
    response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.1f}"
    logger.info(
        "[%s] %s %s -> %s %.1f ms",
        current_request_id(),
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
    )
    return response
