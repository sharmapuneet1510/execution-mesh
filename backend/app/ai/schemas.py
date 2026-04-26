import uuid
from pydantic import BaseModel, Field
from typing import Optional, List, Any, Literal
from app.core.enums import Priority


class TranslateRequest(BaseModel):
    story_id: str
    model: str = "llama3"


class TestCaseSuggestionRequest(BaseModel):
    story_id: str
    model: str = "llama3"


class AIGeneratedTranslation(BaseModel):
    technical_summary: Optional[str] = None
    execution_scope: Optional[str] = None
    api_impact: Optional[str] = None
    db_impact: Optional[str] = None
    ui_impact: Optional[str] = None
    validation_rules: Optional[str] = None
    edge_cases: Optional[str] = None
    suggested_subtasks: Optional[List[Any]] = None
    claude_execution_notes: Optional[str] = None


class TestCase(BaseModel):
    title: str
    description: str
    type: str = "functional"
    expected_result: Optional[str] = None


class TestCaseSuggestionResponse(BaseModel):
    story_id: str
    test_cases: List[TestCase]


class AIResponse(BaseModel):
    story_id: str
    model: str
    translation: Optional[AIGeneratedTranslation] = None
    raw_response: Optional[str] = None
    error: Optional[str] = None


class IntakeRequest(BaseModel):
    project_id: uuid.UUID
    requirements: str = Field(..., min_length=10)
    assignee_ids: List[uuid.UUID] = []


class IntakeItemBase(BaseModel):
    temp_id: int
    parent_temp_id: Optional[int] = None
    type: Literal["epic", "story", "task", "bug", "test_plan"]
    title: str
    description: Optional[str] = None
    priority: Priority = Priority.MEDIUM


class IntakeItem(IntakeItemBase):
    confidence: int = Field(default=5, ge=1, le=10)
    suggested_assignee_index: Optional[int] = None


class AssigneeInfo(BaseModel):
    id: uuid.UUID
    full_name: Optional[str] = None
    email: str


class IntakeItemOut(IntakeItem):
    assignee: Optional[AssigneeInfo] = None


class IntakeChunkDebug(BaseModel):
    chunk: int
    total_chunks: int
    chars: int
    items_found: int
    ollama_summary: str
    warning: Optional[str] = None


class IntakeAnalyseResponse(BaseModel):
    summary: str
    model_used: str
    items: List[IntakeItemOut]
    chunks: Optional[List[IntakeChunkDebug]] = None
    warnings: Optional[List[str]] = None


class IntakeCreateItem(IntakeItemBase):
    assignee_id: Optional[uuid.UUID] = None


class IntakeCreateRequest(BaseModel):
    project_id: uuid.UUID
    items: List[IntakeCreateItem]


class CreatedItemRef(BaseModel):
    temp_id: int
    type: Literal["epic", "story", "task", "bug", "test_plan"]
    id: uuid.UUID
    title: str
    url: str  # frontend route e.g. /stories/<id>


class FailedItemRef(BaseModel):
    temp_id: int
    reason: str


class IntakeCreateResponse(BaseModel):
    created: List[CreatedItemRef]
    failed: List[FailedItemRef] = []


# ── Bulk CSV Upload + AI Review ───────────────────────────────────────────────

class BulkCsvItem(BaseModel):
    """A single row parsed from the uploaded CSV."""
    ref: str                          # user-defined ref, e.g. E1 / S1 / T1
    parent_ref: Optional[str] = None  # parent's ref, empty for epics
    type: Literal["epic", "story", "task", "bug"]
    title: str
    description: Optional[str] = None
    priority: Priority = Priority.MEDIUM


class BulkReviewRequest(BaseModel):
    project_id: uuid.UUID
    items: List[BulkCsvItem]


class BulkReviewedItem(BulkCsvItem):
    """CSV item after Ollama refinement, with original values preserved."""
    original_title: str
    original_description: Optional[str] = None
    ai_notes: Optional[str] = None    # Ollama's reasoning / acceptance criteria added


class BulkReviewResponse(BaseModel):
    model_used: str
    items: List[BulkReviewedItem]
    warning: Optional[str] = None


class BulkCreateRequest(BaseModel):
    project_id: uuid.UUID
    items: List[BulkCsvItem]          # user-approved (possibly edited) items
