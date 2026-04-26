from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.dependencies import get_current_user
from app.activities import service, schemas
from app.users.model import User
import uuid

router = APIRouter()


@router.get("/activities", response_model=List[schemas.ActivityOut])
def list_activities(
    work_item_id: uuid.UUID = Query(...),
    work_item_type: str = Query(...),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_activities(db, work_item_id, work_item_type, skip=skip, limit=limit)


@router.get("/activities/recent", response_model=List[schemas.ActivityOut])
def recent_activities(
    limit: int = Query(50, ge=1, le=200),
    actor_type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_recent_activities(db, limit=limit, actor_type=actor_type)
