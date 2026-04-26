"""add ai enhancement queue

Revision ID: 0008
Revises: 0007
Create Date: 2026-04-21
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = '0008'
down_revision = '0007'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'ai_enhancement_queue',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('item_type', sa.String(20), nullable=False),
        sa.Column('item_id', UUID(as_uuid=True), nullable=False),
        sa.Column('item_title', sa.Text, nullable=True),
        sa.Column('project_id', UUID(as_uuid=True), sa.ForeignKey('projects.id', ondelete='CASCADE'), nullable=True),
        sa.Column('status', sa.String(20), nullable=False, server_default='pending'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.Column('started_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('done_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('error_msg', sa.Text, nullable=True),
        sa.UniqueConstraint('item_type', 'item_id', name='uq_enhancement_item'),
    )
    op.create_index('idx_enhancement_status', 'ai_enhancement_queue', ['status'])
    op.create_index('idx_enhancement_created', 'ai_enhancement_queue', ['created_at'])


def downgrade():
    op.drop_index('idx_enhancement_created')
    op.drop_index('idx_enhancement_status')
    op.drop_table('ai_enhancement_queue')
