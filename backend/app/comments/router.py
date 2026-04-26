from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user
from app.comments import service, schemas
from app.users.model import User
import uuid

router = APIRouter()


@router.get("/comments", response_model=List[schemas.CommentOut])
def list_comments(
    work_item_id: uuid.UUID = Query(...),
    work_item_type: str = Query(...),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_comments(db, work_item_id, work_item_type, skip=skip, limit=limit)


@router.post("/comments", response_model=schemas.CommentOut, status_code=status.HTTP_201_CREATED)
def create_comment(
    data: schemas.CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    author_type = "claude_agent" if (current_user.role and current_user.role.name == "claude_agent") else "human"
    return service.create_comment(db, data, current_user.id, author_type)


@router.patch("/comments/{comment_id}", response_model=schemas.CommentOut)
def update_comment(
    comment_id: uuid.UUID,
    data: schemas.CommentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.update_comment(db, comment_id, data, current_user.id)


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    comment_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service.delete_comment(db, comment_id, current_user.id)
