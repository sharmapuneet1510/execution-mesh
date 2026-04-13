from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import uuid


class ProjectBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    key: str = Field(..., min_length=2, max_length=20)
    description: Optional[str] = None


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    key: Optional[str] = Field(None, min_length=2, max_length=20)
    description: Optional[str] = None
    status: Optional[str] = None


class ProjectOut(ProjectBase):
    id: uuid.UUID
    status: str
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ProjectMemberAdd(BaseModel):
    user_id: uuid.UUID


class ProjectMemberUserOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: Optional[str] = None
    role: Optional[str] = None  # role name string

    class Config:
        from_attributes = True


class ProjectMemberOut(BaseModel):
    project_id: uuid.UUID
    user_id: uuid.UUID
    added_at: datetime
    user: ProjectMemberUserOut

    class Config:
        from_attributes = True
