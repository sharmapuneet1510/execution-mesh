from pydantic import BaseModel, Field, model_validator
from typing import Optional
from datetime import datetime
import uuid


class AuthorOut(BaseModel):
    id: uuid.UUID
    full_name: Optional[str] = None
    email: str

    class Config:
        from_attributes = True


class CommentCreate(BaseModel):
    work_item_id: uuid.UUID
    work_item_type: str
    content: str = Field(..., min_length=1)
    is_internal: bool = False


class CommentUpdate(BaseModel):
    content: Optional[str] = Field(None, min_length=1)
    is_internal: Optional[bool] = None


class CommentOut(BaseModel):
    id: uuid.UUID
    work_item_id: uuid.UUID
    work_item_type: str
    content: str
    author_id: uuid.UUID
    author_type: str
    author: Optional[AuthorOut] = None
    is_internal: bool
    is_ai_generated: bool = False
    created_at: datetime
    updated_at: datetime

    @model_validator(mode='after')
    def set_is_ai_generated(self) -> 'CommentOut':
        self.is_ai_generated = self.author_type == 'claude_agent'
        return self

    class Config:
        from_attributes = True
