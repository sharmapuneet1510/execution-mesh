from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.dependencies import get_current_user
from app.tasks import service, schemas
from app.users.model import User
from app.core.enums import AuthorType
from app.projects.membership import get_accessible_project_ids
import uuid

router = APIRouter()


@router.get("/", response_model=List[schemas.TaskOut])
def list_tasks(
    project_id: Optional[uuid.UUID] = Query(None),
    story_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    return service.list_tasks(
        db, accessible_ids=accessible, project_id=project_id, story_id=story_id,
        status=status, skip=skip, limit=limit
    )


@router.post("/", response_model=schemas.TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    data: schemas.TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    if data.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return service.create_task(db, data, current_user.id)


@router.get("/{task_id}", response_model=schemas.TaskOut)
def get_task(
    task_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = service.get_task(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    accessible = get_accessible_project_ids(db, current_user)
    if task.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return task


@router.patch("/{task_id}", response_model=schemas.TaskOut)
def update_task(
    task_id: uuid.UUID,
    data: schemas.TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = service.get_task(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    accessible = get_accessible_project_ids(db, current_user)
    if task.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return service.update_task(db, task_id, data, current_user.id)


@router.post("/{task_id}/status", response_model=schemas.TaskOut)
def transition_status(
    task_id: uuid.UUID,
    data: schemas.TaskStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = service.get_task(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    accessible = get_accessible_project_ids(db, current_user)
    if task.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    actor_type = (
        AuthorType.CLAUDE_AGENT
        if (current_user.role and current_user.role.name == "claude_agent")
        else AuthorType.HUMAN
    )
    return service.transition_task_status(db, task_id, data.status, current_user.id, actor_type)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = service.get_task(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    accessible = get_accessible_project_ids(db, current_user)
    if task.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    service.delete_task(db, task_id)
