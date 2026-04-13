from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.dependencies import get_current_user
from app.bugs import service, schemas
from app.users.model import User
from app.core.enums import AuthorType
from app.projects.membership import get_accessible_project_ids
import uuid

router = APIRouter()


@router.get("/", response_model=List[schemas.BugOut])
def list_bugs(
    project_id: Optional[uuid.UUID] = Query(None),
    story_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    return service.list_bugs(
        db, accessible_ids=accessible, project_id=project_id, story_id=story_id,
        status=status, skip=skip, limit=limit
    )


@router.post("/", response_model=schemas.BugOut, status_code=status.HTTP_201_CREATED)
def create_bug(
    data: schemas.BugCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    if data.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return service.create_bug(db, data, current_user.id)


@router.get("/{bug_id}", response_model=schemas.BugOut)
def get_bug(
    bug_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = service.get_bug(db, bug_id)
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found")
    accessible = get_accessible_project_ids(db, current_user)
    if bug.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return bug


@router.patch("/{bug_id}", response_model=schemas.BugOut)
def update_bug(
    bug_id: uuid.UUID,
    data: schemas.BugUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = service.get_bug(db, bug_id)
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found")
    accessible = get_accessible_project_ids(db, current_user)
    if bug.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return service.update_bug(db, bug_id, data, current_user.id)


@router.post("/{bug_id}/status", response_model=schemas.BugOut)
def transition_status(
    bug_id: uuid.UUID,
    data: schemas.BugStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = service.get_bug(db, bug_id)
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found")
    accessible = get_accessible_project_ids(db, current_user)
    if bug.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    actor_type = (
        AuthorType.CLAUDE_AGENT
        if (current_user.role and current_user.role.name == "claude_agent")
        else AuthorType.HUMAN
    )
    return service.transition_bug_status(db, bug_id, data.status, current_user.id, actor_type)


@router.delete("/{bug_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bug(
    bug_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = service.get_bug(db, bug_id)
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found")
    accessible = get_accessible_project_ids(db, current_user)
    if bug.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    service.delete_bug(db, bug_id)
