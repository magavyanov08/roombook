import sys

from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session, lazyload, selectinload

from app.config import get_settings
from app.models import Booking, Room, RoomEquipment, User

engine = create_engine(get_settings().database_url)
statements: list[str] = []


@event.listens_for(engine, "before_cursor_execute")
def collect(conn, cursor, statement, parameters, context, executemany):
    statements.append(" ".join(statement.split()))


def run(title: str, options: list) -> None:
    statements.clear()
    with Session(engine) as session:
        rooms = session.scalars(select(Room).options(*options).order_by(Room.code).limit(10)).all()
        for room in rooms:
            names = ", ".join(f"{item['name']}×{item['quantity']}" for item in room.equipment)
            print(f"  {room.code}: {names}")
    print(f"{title}: {len(statements)} SQL-запросов")
    for statement in statements[:4]:
        print("   ", statement[:160])
    if len(statements) > 4:
        print(f"    … ещё {len(statements) - 4}")


def bookings(title: str, options: list) -> None:
    statements.clear()
    with Session(engine) as session:
        rows = session.scalars(select(Booking).options(*options).order_by(Booking.starts_at).limit(20)).all()
        people = {row.user.profile.full_name for row in rows}
        rooms = {row.room.code for row in rows}
    print(f"{title}: {len(statements)} SQL-запросов ({len(people)} сотрудников, {len(rooms)} аудиторий)")


mode = sys.argv[1] if len(sys.argv) > 1 else "all"
run("Аудитории, ленивая загрузка", [lazyload(Room.equipment_links).lazyload(RoomEquipment.equipment)])
run("Аудитории, selectinload", [selectinload(Room.equipment_links).selectinload(RoomEquipment.equipment)])
bookings(
    "Брони, ленивая загрузка",
    [lazyload(Booking.user).lazyload(User.profile), lazyload(Booking.room)],
)
bookings(
    "Брони, selectinload",
    [selectinload(Booking.user).selectinload(User.profile), selectinload(Booking.room)],
)
