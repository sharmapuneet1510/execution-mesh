from pydantic import BaseModel, model_validator
from typing import Optional, Any
from datetime import datetime
import uuid


class ActorOut(BaseModel):
    id: uuid.UUID
    full_name: Optional[str] = None
    email: str

    class Config:
        from_attributes = True


class ActivityOut(BaseModel):
    id: uuid.UUID
    work_item_id: uuid.UUID
    work_item_type: str
    actor_id: Optional[uuid.UUID] = None
    actor_type: str
    actor: Optional[ActorOut] = None
    action: str
    from_value: Optional[str] = None
    to_value: Optional[str] = None
    # Frontend aliases
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    metadata_: Optional[Any] = None
    created_at: datetime

    @model_validator(mode='after')
    def set_aliases(self) -> 'ActivityOut':
        if self.old_value is None:
            self.old_value = self.from_value
        if self.new_value is None:
            self.new_value = self.to_value
        return self

    class Config:
        from_attributes = True
