from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.dependencies import get_current_user
from app.stories import service, schemas
from app.stories.bulk_upload import bulk_validate
from app.stories.schemas import BulkStatusUpdate, BulkImportRequest
from app.users.model import User
from app.core.enums import AuthorType
from app.projects.membership import get_accessible_project_ids
import uuid

router = APIRouter()


# ── Collection endpoints ──────────────────────────────────────────────────────

@router.get("/", response_model=List[schemas.StoryOut])
def list_stories(
    project_id: Optional[uuid.UUID] = Query(None),
    epic_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    return service.list_stories(
        db, accessible_ids=accessible, project_id=project_id, epic_id=epic_id,
        status=status, skip=skip, limit=limit
    )


@router.post("/", response_model=schemas.StoryOut, status_code=status.HTTP_201_CREATED)
def create_story(
    data: schemas.StoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    if data.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return service.create_story(db, data, current_user.id)


# ── Static sub-paths (must come BEFORE /{story_id} to avoid route shadowing) ─

@router.patch("/bulk-status", response_model=List[schemas.StoryOut])
def bulk_update_status(
    data: BulkStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    actor_type = (
        AuthorType.CLAUDE_AGENT
        if (current_user.role and current_user.role.name == "claude_agent")
        else AuthorType.HUMAN
    )
    return service.bulk_update_status(db, data.ids, data.status, current_user.id, actor_type)


@router.post("/bulk-validate", response_model=schemas.BulkValidateResponse)
async def bulk_validate_stories(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    content = await file.read()
    content_type = file.content_type or ""
    return bulk_validate(content, content_type)


@router.post("/bulk-import", response_model=schemas.BulkUploadResponse)
def bulk_import_stories_json(
    data: BulkImportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Import pre-validated rows as JSON (used after /bulk-validate step)."""
    return service.bulk_import_stories(db, data.rows, current_user.id)


@router.post("/bulk-upload", response_model=schemas.BulkUploadResponse)
async def bulk_upload_stories(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    content = await file.read()
    content_type = file.content_type or ""
    validated = bulk_validate(content, content_type)
    return service.bulk_import_stories(db, validated.rows, current_user.id)


# ── Item endpoints ────────────────────────────────────────────────────────────

@router.get("/{story_id}", response_model=schemas.StoryOut)
def get_story(
    story_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    story = service.get_story(db, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    accessible = get_accessible_project_ids(db, current_user)
    if story.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return story


@router.patch("/{story_id}", response_model=schemas.StoryOut)
def update_story(
    story_id: uuid.UUID,
    data: schemas.StoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    story = service.get_story(db, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    accessible = get_accessible_project_ids(db, current_user)
    if story.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return service.update_story(db, story_id, data, current_user.id)


@router.patch("/{story_id}/status", response_model=schemas.StoryOut)
@router.post("/{story_id}/status", response_model=schemas.StoryOut)
def transition_status(
    story_id: uuid.UUID,
    data: schemas.StoryStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    story = service.get_story(db, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    accessible = get_accessible_project_ids(db, current_user)
    if story.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    actor_type = (
        AuthorType.CLAUDE_AGENT
        if (current_user.role and current_user.role.name == "claude_agent")
        else AuthorType.HUMAN
    )
    return service.transition_story_status(
        db, story_id, data.status, current_user.id, actor_type
    )


@router.delete("/{story_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_story(
    story_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    story = service.get_story(db, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    accessible = get_accessible_project_ids(db, current_user)
    if story.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    service.delete_story(db, story_id)


@router.put(
    "/{story_id}/technical-translation",
    response_model=schemas.TechnicalTranslationOut,
)
def upsert_technical_translation(
    story_id: uuid.UUID,
    data: schemas.TechnicalTranslationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    story = service.get_story(db, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    accessible = get_accessible_project_ids(db, current_user)
    if story.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    actor_type = (
        AuthorType.CLAUDE_AGENT
        if (current_user.role and current_user.role.name == "claude_agent")
        else AuthorType.HUMAN
    )
    return service.upsert_technical_translation(db, story_id, data, current_user.id, actor_type)
