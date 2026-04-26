from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.comments.model import Comment
from app.comments.schemas import CommentCreate, CommentUpdate
import uuid


def list_comments(
    db: Session,
    work_item_id: uuid.UUID,
    work_item_type: str,
    skip: int = 0,
    limit: int = 100,
):
    return (
        db.query(Comment)
        .filter(
            Comment.work_item_id == work_item_id,
            Comment.work_item_type == work_item_type,
        )
        .order_by(Comment.created_at.asc())
        .offset(skip)
        .limit(limit)
        .all()
    )


def create_comment(db: Session, data: CommentCreate, author_id: uuid.UUID, author_type: str = "human"):
    comment = Comment(
        work_item_id=data.work_item_id,
        work_item_type=data.work_item_type,
        content=data.content,
        author_id=author_id,
        author_type=author_type,
        is_internal=data.is_internal,
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment


def update_comment(db: Session, comment_id: uuid.UUID, data: CommentUpdate, user_id: uuid.UUID):
    comment = db.query(Comment).filter(Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    if comment.author_id != user_id:
        raise HTTPException(status_code=403, detail="Cannot edit another user's comment")
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(comment, field, value)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment


def delete_comment(db: Session, comment_id: uuid.UUID, user_id: uuid.UUID):
    comment = db.query(Comment).filter(Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    if comment.author_id != user_id:
        raise HTTPException(status_code=403, detail="Cannot delete another user's comment")
    db.delete(comment)
    db.commit()
