from pydantic import BaseModel, Field
from typing import Optional, Any, List
from datetime import datetime
import uuid


class ClaimOut(BaseModel):
    id: uuid.UUID
    work_item_id: uuid.UUID
    work_item_type: str
    claimed_by: uuid.UUID
    claimed_at: datetime
    released_at: Optional[datetime] = None
    is_active: bool
    last_heartbeat_at: Optional[datetime] = None
    release_reason: Optional[str] = None

    class Config:
        from_attributes = True


class ChildProgress(BaseModel):
    total: int = 0
    done: int = 0
    in_progress: int = 0
    ready_for_execution: int = 0
    other: int = 0


class WorkItemNextResponse(BaseModel):
    type: Optional[str] = None
    id: Optional[uuid.UUID] = None
    title: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    project_id: Optional[uuid.UUID] = None
    claim: Optional[ClaimOut] = None
    executable: bool = True
    message: Optional[str] = None
    child_progress: Optional[ChildProgress] = None


class ClaimRequest(BaseModel):
    role: Optional[str] = None  # "dev" | "qa" | None (auto-detect)


class ReleaseRequest(BaseModel):
    reason: Optional[str] = None


class HeartbeatRequest(BaseModel):
    claim_id: uuid.UUID
    status_message: Optional[str] = None
    progress_pct: Optional[int] = Field(None, ge=0, le=100)


class HeartbeatOut(BaseModel):
    id: uuid.UUID
    claim_id: uuid.UUID
    status_message: Optional[str] = None
    progress_pct: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True


class PlanCreate(BaseModel):
    content: str = Field(..., min_length=1)
    work_item_type: str


class PlanOut(BaseModel):
    id: uuid.UUID
    work_item_id: uuid.UUID
    work_item_type: str
    claim_id: Optional[uuid.UUID] = None
    content: str
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class CompletionSummaryCreate(BaseModel):
    summary: str = Field(..., min_length=1)
    work_item_type: str
    outcome: Optional[str] = None
    files_changed: Optional[Any] = None


class CompletionSummaryOut(BaseModel):
    id: uuid.UUID
    work_item_id: uuid.UUID
    work_item_type: str
    claim_id: Optional[uuid.UUID] = None
    summary: str
    outcome: Optional[str] = None
    files_changed: Optional[Any] = None
    created_by: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True


class BulkSubtaskItem(BaseModel):
    title: str
    description: Optional[str] = None
    priority: Optional[str] = None
    estimated_hours: Optional[int] = None
    order_index: Optional[int] = None


class BulkSubtaskRequest(BaseModel):
    task_id: uuid.UUID
    subtasks: List[BulkSubtaskItem]
