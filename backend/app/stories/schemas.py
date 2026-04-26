from pydantic import BaseModel, Field
from typing import Optional, List, Any
from datetime import datetime
import uuid


class TechnicalTranslationCreate(BaseModel):
    technical_summary: Optional[str] = None
    execution_scope: Optional[str] = None
    impacted_repositories: Optional[List[str]] = None
    impacted_modules: Optional[List[str]] = None
    api_impact: Optional[str] = None
    db_impact: Optional[str] = None
    ui_impact: Optional[str] = None
    validation_rules: Optional[str] = None
    edge_cases: Optional[str] = None
    dependencies: Optional[str] = None
    constraints: Optional[str] = None
    non_functional_requirements: Optional[str] = None
    test_guidance: Optional[str] = None
    suggested_subtasks: Optional[Any] = None
    claude_execution_notes: Optional[str] = None
    generated_by: Optional[str] = None


class TechnicalTranslationOut(TechnicalTranslationCreate):
    id: uuid.UUID
    story_id: uuid.UUID
    generated_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class StoryBase(BaseModel):
    project_id: uuid.UUID
    epic_id: Optional[uuid.UUID] = None
    business_title: str = Field(..., min_length=1, max_length=255)
    business_summary: Optional[str] = None
    business_objective: Optional[str] = None
    business_description: Optional[str] = None
    business_actor: Optional[str] = None
    business_value: Optional[str] = None
    business_acceptance_criteria: Optional[str] = None
    business_rules: Optional[str] = None
    business_notes: Optional[str] = None
    priority: Optional[str] = None
    criticality: Optional[str] = None
    assignee_id: Optional[uuid.UUID] = None


class StoryCreate(StoryBase):
    status: str = "created"


class StoryUpdate(BaseModel):
    epic_id: Optional[uuid.UUID] = None
    business_title: Optional[str] = Field(None, min_length=1, max_length=255)
    business_summary: Optional[str] = None
    business_objective: Optional[str] = None
    business_description: Optional[str] = None
    business_actor: Optional[str] = None
    business_value: Optional[str] = None
    business_acceptance_criteria: Optional[str] = None
    business_rules: Optional[str] = None
    business_notes: Optional[str] = None
    priority: Optional[str] = None
    criticality: Optional[str] = None
    assignee_id: Optional[uuid.UUID] = None
    is_ready_for_execution: Optional[bool] = None


class StoryStatusUpdate(BaseModel):
    status: str
    cascade: bool = False


class StoryOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    epic_id: Optional[uuid.UUID] = None
    key: Optional[str] = None
    business_title: str
    business_summary: Optional[str] = None
    business_objective: Optional[str] = None
    business_description: Optional[str] = None
    business_actor: Optional[str] = None
    business_value: Optional[str] = None
    business_acceptance_criteria: Optional[str] = None
    business_rules: Optional[str] = None
    business_notes: Optional[str] = None
    priority: Optional[str] = None
    criticality: Optional[str] = None
    status: str
    is_ready_for_execution: bool
    assignee_id: Optional[uuid.UUID] = None
    created_by: uuid.UUID
    updated_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime
    technical_translation: Optional[TechnicalTranslationOut] = None

    class Config:
        from_attributes = True


# Bulk upload schemas
class BulkUploadRow(BaseModel):
    row: int
    business_title: str
    project_id: str
    epic_id: Optional[str] = None
    priority: Optional[str] = None
    criticality: Optional[str] = None
    business_description: Optional[str] = None
    business_summary: Optional[str] = None
    business_acceptance_criteria: Optional[str] = None
    errors: List[str] = []
    is_valid: bool = True


class BulkRowError(BaseModel):
    row: int
    message: str


class BulkValidateResponse(BaseModel):
    total: int
    valid: int
    invalid: int
    valid_count: int
    error_count: int
    rows: List[BulkUploadRow]
    valid_rows: List[BulkUploadRow]
    errors: List[BulkRowError]


class BulkUploadResponse(BaseModel):
    created: int
    failed: int
    story_ids: List[uuid.UUID]


class BulkImportRequest(BaseModel):
    rows: List[BulkUploadRow]
    project_id: Optional[str] = None


class BulkStatusUpdate(BaseModel):
    ids: List[uuid.UUID]
    status: str
