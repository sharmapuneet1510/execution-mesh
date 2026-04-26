from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.subtasks.model import Subtask
from app.subtasks.schemas import SubtaskCreate, SubtaskUpdate
from app.core.enums import WorkItemType, AuthorType
from app.activities.service import log_activity
from typing import Optional, List
import uuid


def list_subtasks(
    db: Session,
    task_id: Optional[uuid.UUID] = None,
    story_id: Optional[uuid.UUID] = None,
    skip: int = 0,
    limit: int = 100,
):
    q = db.query(Subtask)
    if task_id:
        q = q.filter(Subtask.task_id == task_id)
    if story_id:
        q = q.filter(Subtask.story_id == story_id)
    return q.order_by(Subtask.order_index.asc(), Subtask.created_at.asc()).offset(skip).limit(limit).all()


def get_subtask(db: Session, subtask_id: uuid.UUID):
    return db.query(Subtask).filter(Subtask.id == subtask_id).first()


def create_subtask(db: Session, data: SubtaskCreate, created_by: uuid.UUID):
    subtask = Subtask(**data.model_dump(), created_by=created_by)
    db.add(subtask)
    db.commit()
    db.refresh(subtask)
    log_activity(
        db=db,
        work_item_id=subtask.id,
        work_item_type=WorkItemType.SUBTASK,
        actor_id=created_by,
        actor_type=AuthorType.HUMAN,
        action="created",
    )
    db.commit()
    return subtask


def bulk_create_subtasks(
    db: Session, subtasks: List[SubtaskCreate], created_by: uuid.UUID
):
    created = []
    for data in subtasks:
        subtask = Subtask(**data.model_dump(), created_by=created_by)
        db.add(subtask)
        created.append(subtask)
    db.commit()
    for s in created:
        db.refresh(s)
    return created


def update_subtask(db: Session, subtask_id: uuid.UUID, data: SubtaskUpdate, updated_by: uuid.UUID):
    subtask = db.query(Subtask).filter(Subtask.id == subtask_id).first()
    if not subtask:
        raise HTTPException(status_code=404, detail="Subtask not found")
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(subtask, field, value)
    db.add(subtask)
    db.commit()
    db.refresh(subtask)
    log_activity(
        db=db,
        work_item_id=subtask.id,
        work_item_type=WorkItemType.SUBTASK,
        actor_id=updated_by,
        actor_type=AuthorType.HUMAN,
        action="updated",
        metadata={"fields": list(update_data.keys())},
    )
    db.commit()
    return subtask


def delete_subtask(db: Session, subtask_id: uuid.UUID):
    subtask = db.query(Subtask).filter(Subtask.id == subtask_id).first()
    if not subtask:
        raise HTTPException(status_code=404, detail="Subtask not found")
    db.delete(subtask)
    db.commit()
