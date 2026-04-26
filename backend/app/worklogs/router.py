from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user
from app.users.model import User
from app.worklogs import service, schemas
import uuid

router = APIRouter()


@router.post("/worklogs", response_model=schemas.WorkLogOut, status_code=status.HTTP_201_CREATED)
def create_worklog(
    data: schemas.WorkLogCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_worklog(db, data, current_user.id)


@router.get("/worklogs", response_model=List[schemas.WorkLogOut])
def list_worklogs(
    work_item_id: uuid.UUID = Query(...),
    work_item_type: str = Query(...),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_worklogs(db, work_item_id, work_item_type, skip=skip, limit=limit)
