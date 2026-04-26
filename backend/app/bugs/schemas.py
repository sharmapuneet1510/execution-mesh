from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import uuid


class BugBase(BaseModel):
    project_id: uuid.UUID
    story_id: Optional[uuid.UUID] = None
    task_id: Optional[uuid.UUID] = None
    subtask_id: Optional[uuid.UUID] = None
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    steps_to_reproduce: Optional[str] = None
    expected_result: Optional[str] = None
    actual_result: Optional[str] = None
    severity: Optional[str] = None
    priority: Optional[str] = None
    environment: Optional[str] = None
    module: Optional[str] = None
    repo: Optional[str] = None
    notes: Optional[str] = None
    assignee_id: Optional[uuid.UUID] = None


class BugCreate(BugBase):
    status: str = "created"


class BugUpdate(BaseModel):
    story_id: Optional[uuid.UUID] = None
    task_id: Optional[uuid.UUID] = None
    subtask_id: Optional[uuid.UUID] = None
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    steps_to_reproduce: Optional[str] = None
    expected_result: Optional[str] = None
    actual_result: Optional[str] = None
    severity: Optional[str] = None
    priority: Optional[str] = None
    environment: Optional[str] = None
    module: Optional[str] = None
    repo: Optional[str] = None
    notes: Optional[str] = None
    assignee_id: Optional[uuid.UUID] = None


class BugStatusUpdate(BaseModel):
    status: str


class BugOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    story_id: Optional[uuid.UUID] = None
    task_id: Optional[uuid.UUID] = None
    subtask_id: Optional[uuid.UUID] = None
    title: str
    description: Optional[str] = None
    steps_to_reproduce: Optional[str] = None
    expected_result: Optional[str] = None
    actual_result: Optional[str] = None
    severity: Optional[str] = None
    priority: Optional[str] = None
    environment: Optional[str] = None
    module: Optional[str] = None
    repo: Optional[str] = None
    notes: Optional[str] = None
    status: str
    assignee_id: Optional[uuid.UUID] = None
    created_by: uuid.UUID
    updated_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
