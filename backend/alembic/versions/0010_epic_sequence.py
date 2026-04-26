"""add sequence to epics

Revision ID: 0010
Revises: 0009
Create Date: 2026-04-22
"""
from alembic import op
import sqlalchemy as sa

revision = '0010'
down_revision = '0009'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('epics', sa.Column('sequence', sa.Integer(), nullable=True))
    # Back-fill existing epics with a sequence based on created_at order per project
    op.execute("""
        UPDATE epics e
        SET sequence = sub.rn
        FROM (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY project_id ORDER BY created_at ASC) AS rn
            FROM epics
        ) sub
        WHERE e.id = sub.id
    """)


def downgrade():
    op.drop_column('epics', 'sequence')
