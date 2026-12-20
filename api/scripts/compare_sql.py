from datetime import UTC, datetime, timedelta

from sqlalchemy import create_engine, event
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.pagination import Pagination
from app.repositories.rooms import RoomRepository
from app.schemas.room import RoomFilters

engine = create_engine(get_settings().database_url)
statements: list[tuple[str, object]] = []


@event.listens_for(engine, "before_cursor_execute")
def collect(conn, cursor, statement, parameters, context, executemany):
    statements.append((statement, parameters))


start = (datetime.now(UTC) + timedelta(days=1)).replace(hour=5, minute=0, second=0, microsecond=0)
filters = RoomFilters(
    min_capacity=30, equipment=[1], free_from=start, free_to=start + timedelta(minutes=90), sort="capacity"
)
with Session(engine) as session:
    rooms, total = RoomRepository(session).list(filters, Pagination(page=1, size=20))
for number, (statement, parameters) in enumerate(statements, 1):
    print(f"-- запрос {number}")
    print(statement)
    print(f"-- параметры: {parameters}\n")
print(f"-- найдено: {total}: {', '.join(room.code for room in rooms)}")
