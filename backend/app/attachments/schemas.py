from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import uuid


class AttachmentCreate(BaseModel):
    work_item_id: uuid.UUID
    work_item_type: str
    filename: Optional[str] = None
    file_url: Optional[str] = None
    attachment_type: Optional[str] = None


class AttachmentOut(BaseModel):
    id: uuid.UUID
    work_item_id: uuid.UUID
    work_item_type: str
    filename: Optional[str] = None
    file_url: Optional[str] = None
    attachment_type: Optional[str] = None
    uploaded_by: Optional[uuid.UUID] = None
    created_at: datetime

    class Config:
        from_attributes = True
