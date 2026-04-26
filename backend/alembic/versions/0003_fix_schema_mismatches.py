"""fix schema mismatches: epics name/dates, tasks estimated_hours

Revision ID: 0003
Revises: 0002
Create Date: 2026-04-07 00:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # epics: rename title -> name
    op.alter_column("epics", "title", new_column_name="name")

    # epics: add missing columns
    op.add_column("epics", sa.Column("start_date", sa.Date(), nullable=True))
    op.add_column("epics", sa.Column("end_date", sa.Date(), nullable=True))

    # tasks: add estimated_hours
    op.add_column("tasks", sa.Column("estimated_hours", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("tasks", "estimated_hours")
    op.drop_column("epics", "end_date")
    op.drop_column("epics", "start_date")
    op.alter_column("epics", "name", new_column_name="title")
