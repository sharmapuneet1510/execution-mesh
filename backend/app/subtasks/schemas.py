from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
import uuid


class SubtaskBase(BaseModel):
    task_id: uuid.UUID
    story_id: Optional[uuid.UUID] = None
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    priority: Optional[str] = None
    estimated_hours: Optional[int] = None
    order_index: Optional[int] = 0
    assignee_id: Optional[uuid.UUID] = None


class SubtaskCreate(SubtaskBase):
    status: str = "ready_for_execution"


class SubtaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    priority: Optional[str] = None
    estimated_hours: Optional[int] = None
    is_done: Optional[bool] = None
    order_index: Optional[int] = None
    assignee_id: Optional[uuid.UUID] = None
    status: Optional[str] = None


class SubtaskOut(BaseModel):
    id: uuid.UUID
    task_id: uuid.UUID
    story_id: Optional[uuid.UUID] = None
    title: str
    description: Optional[str] = None
    status: str
    priority: Optional[str] = None
    estimated_hours: Optional[int] = None
    is_done: bool
    order_index: Optional[int] = None
    assignee_id: Optional[uuid.UUID] = None
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class BulkSubtaskCreate(BaseModel):
    subtasks: List[SubtaskCreate]
