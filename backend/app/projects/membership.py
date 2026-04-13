# backend/app/projects/membership.py
import uuid
from datetime import datetime, timezone
from typing import Set

from fastapi import Depends, HTTPException
from sqlalchemy import Column, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Session, relationship

from app.database import Base, get_db
from app.dependencies import get_current_user
from app.users.model import User


class ProjectMember(Base):
    __tablename__ = "project_members"

    project_id = Column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        primary_key=True,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    added_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    added_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    user = relationship("User", foreign_keys=[user_id])
    adder = relationship("User", foreign_keys=[added_by])


def get_accessible_project_ids(db: Session, user: User) -> Set[uuid.UUID]:
    """Return all project IDs accessible to the user. Admins get all projects."""
    if user.role and user.role.name == "admin":
        from app.projects.model import Project
        return {row.id for row in db.query(Project.id).all()}
    rows = (
        db.query(ProjectMember.project_id)
        .filter(ProjectMember.user_id == user.id)
        .all()
    )
    return {row.project_id for row in rows}


def require_project_member():
    """
    FastAPI dependency factory. Raises 403 if the current user is not a member
    of the project identified by the `project_id` path/query parameter.
    Admin users always pass.
    """
    def dep(
        project_id: uuid.UUID,
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user),
    ) -> User:
        accessible = get_accessible_project_ids(db, current_user)
        if project_id not in accessible:
            raise HTTPException(status_code=403, detail="Access denied")
        return current_user

    return dep
