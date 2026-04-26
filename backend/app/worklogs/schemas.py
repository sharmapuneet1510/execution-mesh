from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import uuid


class WorkLogCreate(BaseModel):
    work_item_id: uuid.UUID
    work_item_type: str
    description: str = Field(..., min_length=1)
    started_at: datetime
    ended_at: Optional[datetime] = None


class AgentOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: Optional[str] = None

    class Config:
        from_attributes = True


class WorkLogOut(BaseModel):
    id: uuid.UUID
    work_item_id: uuid.UUID
    work_item_type: str
    agent_id: uuid.UUID
    agent: Optional[AgentOut] = None
    description: str
    started_at: datetime
    ended_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True
