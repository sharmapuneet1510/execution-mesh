from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional
import uuid

from app.database import get_db
from app.dependencies import get_current_user
from app.users.model import User
from app.board import service

router = APIRouter()


@router.get("/intake")
def intake_board(
    project_id: Optional[uuid.UUID] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.get_intake_board(db, project_id=project_id)


@router.get("/execution")
def execution_board(
    project_id: Optional[uuid.UUID] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.get_execution_board(db, project_id=project_id)


@router.get("/bugs")
def bug_board(
    project_id: Optional[uuid.UUID] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.get_bug_board(db, project_id=project_id)
