"""room building from code

Revision ID: 0003
Revises: 0002
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | Sequence[str] | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("rooms", sa.Column("building", sa.String(length=20), nullable=True))
    op.execute("UPDATE rooms SET building = split_part(code, '-', 1)")
    op.alter_column("rooms", "building", nullable=False)


def downgrade() -> None:
    op.drop_column("rooms", "building")
