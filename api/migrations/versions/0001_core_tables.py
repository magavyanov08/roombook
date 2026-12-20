"""core tables

Revision ID: 0001
Revises:
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "departments",
        sa.Column("id", sa.Integer(), sa.Identity(always=True), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.CheckConstraint("btrim(name) <> ''", name=op.f("departments_name_not_blank")),
        sa.PrimaryKeyConstraint("id", name=op.f("departments_pkey")),
    )

    op.create_index("departments_name_unique", "departments", [sa.literal_column("lower(name)")], unique=True)
    op.create_table(
        "equipment",
        sa.Column("id", sa.SmallInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.CheckConstraint("btrim(name) <> ''", name=op.f("equipment_name_not_blank")),
        sa.PrimaryKeyConstraint("id", name=op.f("equipment_pkey")),
    )

    op.create_index("equipment_name_unique", "equipment", [sa.literal_column("lower(name)")], unique=True)
    op.create_table(
        "rooms",
        sa.Column("id", sa.Integer(), sa.Identity(always=True), nullable=False),
        sa.Column("code", sa.String(length=12), nullable=False),
        sa.Column("floor", sa.SmallInteger(), nullable=False),
        sa.Column("capacity", sa.SmallInteger(), nullable=False),
        sa.Column("department_id", sa.Integer(), nullable=True),
        sa.Column("description", sa.Text(), server_default="", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.CheckConstraint("code ~ '^[A-ZА-ЯЁ]{1,3}-[0-9]{2,4}[A-ZА-ЯЁ]?$'", name=op.f("rooms_code_format")),
        sa.CheckConstraint("capacity BETWEEN 1 AND 500", name=op.f("rooms_capacity_range")),
        sa.CheckConstraint("char_length(description) <= 1000", name=op.f("rooms_description_length")),
        sa.CheckConstraint("floor BETWEEN -2 AND 30", name=op.f("rooms_floor_range")),
        sa.ForeignKeyConstraint(
            ["department_id"], ["departments.id"], name=op.f("rooms_department_id_fkey"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("rooms_pkey")),
        sa.UniqueConstraint("code", name=op.f("rooms_code_key")),
    )

    op.create_index(op.f("rooms_department_id_idx"), "rooms", ["department_id"], unique=False)
    op.create_table(
        "users",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=20), server_default="employee", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("department_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "email ~ '^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$'", name=op.f("users_email_format")
        ),
        sa.CheckConstraint("role IN ('employee', 'admin')", name=op.f("users_role_valid")),
        sa.ForeignKeyConstraint(
            ["department_id"], ["departments.id"], name=op.f("users_department_id_fkey"), ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("users_pkey")),
    )

    op.create_index(op.f("users_department_id_idx"), "users", ["department_id"], unique=False)
    op.create_index("users_email_unique", "users", [sa.literal_column("lower(email)")], unique=True)
    op.create_table(
        "profiles",
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("position", sa.String(length=120), server_default="", nullable=False),
        sa.Column("phone", sa.String(length=20), nullable=True),
        sa.CheckConstraint("btrim(full_name) <> ''", name=op.f("profiles_full_name_not_blank")),
        sa.CheckConstraint("phone ~ '^\\+?[0-9]{10,15}$'", name=op.f("profiles_phone_format")),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("profiles_user_id_fkey"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", name=op.f("profiles_pkey")),
    )

    op.create_table(
        "room_equipment",
        sa.Column("room_id", sa.Integer(), nullable=False),
        sa.Column("equipment_id", sa.SmallInteger(), nullable=False),
        sa.Column("quantity", sa.SmallInteger(), server_default="1", nullable=False),
        sa.CheckConstraint("quantity BETWEEN 1 AND 200", name=op.f("room_equipment_quantity_positive")),
        sa.ForeignKeyConstraint(
            ["equipment_id"], ["equipment.id"], name=op.f("room_equipment_equipment_id_fkey"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["room_id"], ["rooms.id"], name=op.f("room_equipment_room_id_fkey"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("room_id", "equipment_id", name=op.f("room_equipment_pkey")),
    )

    op.create_index(op.f("room_equipment_equipment_id_idx"), "room_equipment", ["equipment_id"], unique=False)


def downgrade() -> None:
    op.drop_table("room_equipment")
    op.drop_table("profiles")
    op.drop_table("users")
    op.drop_table("rooms")
    op.drop_table("equipment")
    op.drop_table("departments")
