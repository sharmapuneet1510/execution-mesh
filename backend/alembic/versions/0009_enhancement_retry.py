"""add retry_count and max_retries to enhancement queue

Revision ID: 0009
Revises: 0008
Create Date: 2026-04-21
"""
from alembic import op
import sqlalchemy as sa

revision = '0009'
down_revision = '0008'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('ai_enhancement_queue', sa.Column('retry_count', sa.Integer, nullable=False, server_default='0'))
    op.add_column('ai_enhancement_queue', sa.Column('max_retries', sa.Integer, nullable=False, server_default='3'))


def downgrade():
    op.drop_column('ai_enhancement_queue', 'max_retries')
    op.drop_column('ai_enhancement_queue', 'retry_count')
