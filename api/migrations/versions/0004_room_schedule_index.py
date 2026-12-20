"""room schedule index

Revision ID: 0004
Revises: 0003
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0004"
down_revision: str | Sequence[str] | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index("bookings_room_period_idx", "bookings", ["room_id", "starts_at"], unique=False)


def downgrade() -> None:
    op.drop_index("bookings_room_period_idx", table_name="bookings")
