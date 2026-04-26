from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import uuid


class TaskBase(BaseModel):
    project_id: uuid.UUID
    story_id: Optional[uuid.UUID] = None
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    priority: Optional[str] = None
    estimated_hours: Optional[int] = None
    assignee_id: Optional[uuid.UUID] = None


class TaskCreate(TaskBase):
    status: str = "created"


class TaskUpdate(BaseModel):
    story_id: Optional[uuid.UUID] = None
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    priority: Optional[str] = None
    estimated_hours: Optional[int] = None
    assignee_id: Optional[uuid.UUID] = None


class TaskStatusUpdate(BaseModel):
    status: str


class TaskOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    story_id: Optional[uuid.UUID] = None
    title: str
    description: Optional[str] = None
    status: str
    priority: Optional[str] = None
    estimated_hours: Optional[int] = None
    assignee_id: Optional[uuid.UUID] = None
    created_by: uuid.UUID
    updated_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
