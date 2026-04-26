from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from app.database import get_db
from app.dependencies import get_current_user
from app.epics import service, schemas
from app.users.model import User
import uuid


class EpicStatusUpdate(BaseModel):
    status: str
    cascade: bool = True


class EpicReorderRequest(BaseModel):
    ordered_ids: List[uuid.UUID]

router = APIRouter()


@router.get("/", response_model=List[schemas.EpicOut])
def list_epics(
    project_id: Optional[uuid.UUID] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_epics(db, project_id=project_id, skip=skip, limit=limit)


@router.post("/", response_model=schemas.EpicOut, status_code=status.HTTP_201_CREATED)
def create_epic(
    data: schemas.EpicCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_epic(db, data, current_user.id)


@router.get("/{epic_id}", response_model=schemas.EpicOut)
def get_epic(
    epic_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    epic = service.get_epic(db, epic_id)
    if not epic:
        raise HTTPException(status_code=404, detail="Epic not found")
    return epic


@router.patch("/{epic_id}", response_model=schemas.EpicOut)
def update_epic(
    epic_id: uuid.UUID,
    data: schemas.EpicUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_epic(db, epic_id, data, actor_id=current_user.id)


@router.patch("/{epic_id}/status")
def update_epic_status(
    epic_id: uuid.UUID,
    data: EpicStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Change epic status, optionally cascading to all stories and tasks."""
    return service.update_epic_status_cascade(db, epic_id, data.status, current_user.id, data.cascade)


@router.post("/reorder", status_code=status.HTTP_204_NO_CONTENT)
def reorder_epics(
    data: EpicReorderRequest,
    project_id: uuid.UUID = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Set sequence order for epics in a project."""
    service.reorder_epics(db, project_id, data.ordered_ids, current_user.id)


@router.delete("/{epic_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_epic(
    epic_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service.delete_epic(db, epic_id)
