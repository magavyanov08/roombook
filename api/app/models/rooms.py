from sqlalchemy import CheckConstraint, ForeignKey, Identity, Index, SmallInteger, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.org import Department


class Equipment(Base):
    __tablename__ = "equipment"
    __table_args__ = (
        CheckConstraint("btrim(name) <> ''", name="name_not_blank"),
        Index("equipment_name_unique", func.lower(text("name")), unique=True),
    )

    id: Mapped[int] = mapped_column(SmallInteger, Identity(always=True), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))


class Room(Base):
    __tablename__ = "rooms"
    __table_args__ = (
        CheckConstraint("code ~ '^[A-ZА-ЯЁ]{1,3}-[0-9]{2,4}[A-ZА-ЯЁ]?$'", name="code_format"),
        CheckConstraint("floor BETWEEN -2 AND 30", name="floor_range"),
        CheckConstraint("capacity BETWEEN 1 AND 500", name="capacity_range"),
        CheckConstraint("char_length(description) <= 1000", name="description_length"),
    )

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True)
    code: Mapped[str] = mapped_column(String(12), unique=True)
    building: Mapped[str] = mapped_column(String(20))
    floor: Mapped[int] = mapped_column(SmallInteger)
    capacity: Mapped[int] = mapped_column(SmallInteger)
    department_id: Mapped[int | None] = mapped_column(ForeignKey("departments.id", ondelete="SET NULL"), index=True)
    description: Mapped[str] = mapped_column(Text, server_default="")
    is_active: Mapped[bool] = mapped_column(server_default="true")

    department: Mapped[Department | None] = relationship(lazy="raise_on_sql")
    equipment_links: Mapped[list["RoomEquipment"]] = relationship(
        back_populates="room", cascade="all, delete-orphan", passive_deletes=True, lazy="raise_on_sql"
    )

    @property
    def equipment(self) -> list[dict[str, object]]:
        return [
            {"id": link.equipment.id, "name": link.equipment.name, "quantity": link.quantity}
            for link in sorted(self.equipment_links, key=lambda link: link.equipment.name)
        ]


class RoomEquipment(Base):
    __tablename__ = "room_equipment"
    __table_args__ = (CheckConstraint("quantity BETWEEN 1 AND 200", name="quantity_positive"),)

    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), primary_key=True)
    equipment_id: Mapped[int] = mapped_column(
        SmallInteger, ForeignKey("equipment.id", ondelete="RESTRICT"), primary_key=True, index=True
    )
    quantity: Mapped[int] = mapped_column(SmallInteger, server_default="1")

    room: Mapped[Room] = relationship(back_populates="equipment_links", lazy="raise_on_sql")
    equipment: Mapped[Equipment] = relationship(lazy="raise_on_sql")
