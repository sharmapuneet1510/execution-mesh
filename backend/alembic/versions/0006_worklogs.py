# backend/alembic/versions/0006_worklogs.py
"""add worklogs table

Revision ID: 0006
Revises: 0005
Create Date: 2026-04-16

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision: str = "0006"
down_revision: Union[str, None] = "0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "worklogs",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("work_item_id", UUID(as_uuid=True), nullable=False, index=True),
        sa.Column("work_item_type", sa.String(20), nullable=False),
        sa.Column("agent_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True, index=True),
    )


def downgrade() -> None:
    op.drop_table("worklogs")
