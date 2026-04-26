from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.dependencies import get_current_user
from app.subtasks import service, schemas
from app.users.model import User
import uuid

router = APIRouter()


@router.get("/", response_model=List[schemas.SubtaskOut])
def list_subtasks(
    task_id: Optional[uuid.UUID] = Query(None),
    story_id: Optional[uuid.UUID] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_subtasks(db, task_id=task_id, story_id=story_id, skip=skip, limit=limit)


@router.post("/", response_model=schemas.SubtaskOut, status_code=status.HTTP_201_CREATED)
def create_subtask(
    data: schemas.SubtaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_subtask(db, data, current_user.id)


@router.post("/bulk", response_model=List[schemas.SubtaskOut], status_code=status.HTTP_201_CREATED)
def bulk_create_subtasks(
    data: schemas.BulkSubtaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.bulk_create_subtasks(db, data.subtasks, current_user.id)


@router.get("/{subtask_id}", response_model=schemas.SubtaskOut)
def get_subtask(
    subtask_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subtask = service.get_subtask(db, subtask_id)
    if not subtask:
        raise HTTPException(status_code=404, detail="Subtask not found")
    return subtask


@router.patch("/{subtask_id}", response_model=schemas.SubtaskOut)
def update_subtask(
    subtask_id: uuid.UUID,
    data: schemas.SubtaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_subtask(db, subtask_id, data, current_user.id)


@router.delete("/{subtask_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subtask(
    subtask_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service.delete_subtask(db, subtask_id)
