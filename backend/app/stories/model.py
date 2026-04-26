import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Text, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID, ARRAY, JSONB
from app.database import Base


class Story(Base):
    __tablename__ = "stories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(
        UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False, index=True
    )
    epic_id = Column(
        UUID(as_uuid=True), ForeignKey("epics.id"), nullable=True, index=True
    )
    key = Column(String(30), unique=True, nullable=True, index=True)

    # Business Requirement (Part A)
    business_title = Column(String(255), nullable=False)
    business_summary = Column(Text, nullable=True)
    business_objective = Column(Text, nullable=True)
    business_description = Column(Text, nullable=True)
    business_actor = Column(Text, nullable=True)
    business_value = Column(Text, nullable=True)
    business_acceptance_criteria = Column(Text, nullable=True)
    business_rules = Column(Text, nullable=True)
    business_notes = Column(Text, nullable=True)

    # Metadata
    priority = Column(String(50), nullable=True)
    criticality = Column(String(50), nullable=True)
    status = Column(String(50), nullable=False, default="draft", index=True)
    is_ready_for_execution = Column(Boolean, default=False)
    assignee_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    updated_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    project = relationship("Project", back_populates="stories")
    epic = relationship("Epic", back_populates="stories")
    technical_translation = relationship(
        "TechnicalTranslation", back_populates="story", uselist=False
    )
    tasks = relationship("Task", back_populates="story")
    bugs = relationship("Bug", back_populates="story")
    assignee = relationship("User", foreign_keys=[assignee_id])
    creator = relationship("User", foreign_keys=[created_by])
    updater = relationship("User", foreign_keys=[updated_by])


class TechnicalTranslation(Base):
    __tablename__ = "technical_translations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id = Column(
        UUID(as_uuid=True), ForeignKey("stories.id"), unique=True, nullable=False
    )
    technical_summary = Column(Text, nullable=True)
    execution_scope = Column(Text, nullable=True)
    impacted_repositories = Column(ARRAY(String), nullable=True)
    impacted_modules = Column(ARRAY(String), nullable=True)
    api_impact = Column(Text, nullable=True)
    db_impact = Column(Text, nullable=True)
    ui_impact = Column(Text, nullable=True)
    validation_rules = Column(Text, nullable=True)
    edge_cases = Column(Text, nullable=True)
    dependencies = Column(Text, nullable=True)
    constraints = Column(Text, nullable=True)
    non_functional_requirements = Column(Text, nullable=True)
    test_guidance = Column(Text, nullable=True)
    suggested_subtasks = Column(JSONB, nullable=True)
    claude_execution_notes = Column(Text, nullable=True)
    generated_by = Column(String(50), nullable=True)
    generated_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    story = relationship("Story", back_populates="technical_translation")
