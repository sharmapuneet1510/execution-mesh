import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Text, DateTime, ForeignKey, Boolean, Integer
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB
from app.database import Base


class Claim(Base):
    __tablename__ = "claims"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    work_item_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    work_item_type = Column(String(20), nullable=False)  # story, task, bug
    claimed_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    claimed_at = Column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    released_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True)
    last_heartbeat_at = Column(DateTime(timezone=True), nullable=True)
    release_reason = Column(Text, nullable=True)

    agent_user = relationship("User")


class Plan(Base):
    __tablename__ = "plans"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    work_item_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    work_item_type = Column(String(20), nullable=False)
    claim_id = Column(UUID(as_uuid=True), ForeignKey("claims.id"), nullable=True)
    content = Column(Text, nullable=False)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id"))

    created_at = Column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    claim = relationship("Claim")
    author = relationship("User")


class CompletionSummary(Base):
    __tablename__ = "completion_summaries"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    work_item_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    work_item_type = Column(String(20), nullable=False)
    claim_id = Column(UUID(as_uuid=True), ForeignKey("claims.id"), nullable=True)
    summary = Column(Text, nullable=False)
    outcome = Column(String(50), nullable=True)  # completed, partial, blocked
    files_changed = Column(JSONB, nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id"))

    created_at = Column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    claim = relationship("Claim")
    author = relationship("User")


class Heartbeat(Base):
    __tablename__ = "heartbeats"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    claim_id = Column(
        UUID(as_uuid=True), ForeignKey("claims.id"), nullable=False, index=True
    )
    agent_user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    status_message = Column(Text, nullable=True)
    progress_pct = Column(Integer, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )

    claim = relationship("Claim")
    agent_user = relationship("User")
