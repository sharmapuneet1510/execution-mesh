"""seed roles and default admin user

Revision ID: 0002
Revises: 0001
Create Date: 2024-01-01 00:01:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import uuid
from datetime import datetime, timezone
from passlib.context import CryptContext

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")

ROLES = [
    {"id": 1, "name": "admin", "description": "Full access to all resources"},
    {"id": 2, "name": "po", "description": "Product Owner / Manager"},
    {"id": 3, "name": "reviewer", "description": "Business Analyst / Reviewer"},
    {"id": 4, "name": "developer", "description": "Developer"},
    {"id": 5, "name": "qa", "description": "Quality Assurance"},
    {"id": 6, "name": "viewer", "description": "Read-only access"},
    {"id": 7, "name": "claude_agent", "description": "Claude Code AI agent"},
]

ADMIN_USER_ID = str(uuid.uuid4())
CLAUDE_USER_ID = str(uuid.uuid4())


def upgrade() -> None:
    conn = op.get_bind()

    # Insert roles
    conn.execute(
        sa.text(
            "INSERT INTO roles (id, name, description) VALUES (:id, :name, :description)"
        ),
        ROLES,
    )

    now = datetime.now(timezone.utc)

    # Insert default admin user (password: Admin@123)
    conn.execute(
        sa.text(
            """INSERT INTO users (id, email, full_name, hashed_password, is_active, role_id, created_at, updated_at)
               VALUES (:id, :email, :full_name, :hashed_password, :is_active, :role_id, :created_at, :updated_at)"""
        ),
        {
            "id": ADMIN_USER_ID,
            "email": "admin@execplane.local",
            "full_name": "System Admin",
            "hashed_password": pwd_ctx.hash("Admin@123"),
            "is_active": True,
            "role_id": 1,  # admin
            "created_at": now,
            "updated_at": now,
        },
    )

    # Insert default Claude agent user (password: Claude@123)
    conn.execute(
        sa.text(
            """INSERT INTO users (id, email, full_name, hashed_password, is_active, role_id, created_at, updated_at)
               VALUES (:id, :email, :full_name, :hashed_password, :is_active, :role_id, :created_at, :updated_at)"""
        ),
        {
            "id": CLAUDE_USER_ID,
            "email": "claude@execplane.local",
            "full_name": "Claude Code Agent",
            "hashed_password": pwd_ctx.hash("Claude@123"),
            "is_active": True,
            "role_id": 7,  # claude_agent
            "created_at": now,
            "updated_at": now,
        },
    )


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(sa.text("DELETE FROM users WHERE email IN ('admin@execplane.local', 'claude@execplane.local')"))
    conn.execute(sa.text("DELETE FROM roles"))
