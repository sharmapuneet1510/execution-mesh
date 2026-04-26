from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional
from datetime import datetime
import uuid
import re


class RoleOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


class UserBase(BaseModel):
    email: str
    full_name: Optional[str] = None
    is_active: bool = True
    role_id: Optional[int] = None

    @field_validator('email')
    @classmethod
    def validate_email_format(cls, v):
        # Accept any syntactically valid email including .local / internal domains
        if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', v):
            raise ValueError('Invalid email address format')
        return v.lower()


class UserCreate(UserBase):
    password: str = Field(..., min_length=6)
    role: Optional[str] = None  # role name (e.g. "developer"); resolved to role_id in service


class UserUpdate(BaseModel):
    email: Optional[str] = None
    full_name: Optional[str] = None
    is_active: Optional[bool] = None
    role_id: Optional[int] = None


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: Optional[str] = None
    is_active: bool
    role_id: Optional[int] = None
    role: Optional[RoleOut] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
