from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, date
import uuid


class AssigneeInfo(BaseModel):
    id: uuid.UUID
    email: str
    full_name: Optional[str] = None

    class Config:
        from_attributes = True


class EpicBase(BaseModel):
    project_id: uuid.UUID
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: str = "open"
    priority: Optional[str] = None
    sequence: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    assignee_id: Optional[uuid.UUID] = None


class EpicCreate(EpicBase):
    pass


class EpicUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    sequence: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    assignee_id: Optional[uuid.UUID] = None


class EpicOut(EpicBase):
    id: uuid.UUID
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime
    assignee: Optional[AssigneeInfo] = None

    class Config:
        from_attributes = True
