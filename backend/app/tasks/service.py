from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.tasks.model import Task
from app.tasks.schemas import TaskCreate, TaskUpdate
from app.tasks.status_machine import assert_task_transition
from app.core.enums import ItemStatus as TaskStatus, WorkItemType, AuthorType
from app.activities.service import log_activity
from typing import Optional
import uuid


def list_tasks(
    db: Session,
    accessible_ids: set = None,
    project_id: Optional[uuid.UUID] = None,
    story_id: Optional[uuid.UUID] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    q = db.query(Task)
    if accessible_ids is not None:
        q = q.filter(Task.project_id.in_(accessible_ids))
    if project_id:
        q = q.filter(Task.project_id == project_id)
    if story_id:
        q = q.filter(Task.story_id == story_id)
    if status:
        q = q.filter(Task.status == status)
    return q.order_by(Task.created_at.desc()).offset(skip).limit(limit).all()


def _validate_assignee(db: Session, project_id: uuid.UUID, assignee_id: uuid.UUID):
    """Raise HTTP 422 if assignee_id is not a member of the project (and not admin)."""
    from app.projects.membership import ProjectMember
    from app.users.model import User

    user = db.query(User).filter(User.id == assignee_id).first()
    if not user:
        raise HTTPException(status_code=422, detail="Assignee not found")
    if user.role and user.role.name == "admin":
        return
    is_member = (
        db.query(ProjectMember)
        .filter(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == assignee_id,
        )
        .first()
    )
    if not is_member:
        raise HTTPException(status_code=422, detail="Assignee is not a member of this project")


def get_task(db: Session, task_id: uuid.UUID):
    return db.query(Task).filter(Task.id == task_id).first()


def create_task(db: Session, data: TaskCreate, created_by: uuid.UUID):
    if data.assignee_id:
        _validate_assignee(db, data.project_id, data.assignee_id)
    task = Task(
        project_id=data.project_id,
        story_id=data.story_id,
        title=data.title,
        description=data.description,
        status=data.status,
        priority=data.priority,
        estimated_hours=data.estimated_hours,
        assignee_id=data.assignee_id,
        created_by=created_by,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    log_activity(
        db=db,
        work_item_id=task.id,
        work_item_type=WorkItemType.TASK,
        actor_id=created_by,
        actor_type=AuthorType.HUMAN,
        action="created",
        to_value=task.status,
    )
    db.commit()

    # Enqueue for AI enhancement
    from app.ai.enhancement.service import enqueue_for_enhancement
    enqueue_for_enhancement(db, "task", task.id, task.title, task.project_id)
    db.commit()

    return task


def update_task(db: Session, task_id: uuid.UUID, data: TaskUpdate, updated_by: uuid.UUID):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    update_data = data.model_dump(exclude_unset=True)
    if "assignee_id" in update_data and update_data["assignee_id"] is not None:
        _validate_assignee(db, task.project_id, update_data["assignee_id"])
    for field, value in update_data.items():
        setattr(task, field, value)
    task.updated_by = updated_by
    db.add(task)
    db.commit()
    db.refresh(task)
    log_activity(
        db=db,
        work_item_id=task.id,
        work_item_type=WorkItemType.TASK,
        actor_id=updated_by,
        actor_type=AuthorType.HUMAN,
        action="updated",
        metadata={"fields": list(update_data.keys())},
    )
    db.commit()
    return task


def transition_task_status(
    db: Session,
    task_id: uuid.UUID,
    new_status: str,
    actor_id: uuid.UUID,
    actor_type: AuthorType = AuthorType.HUMAN,
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    old_status = TaskStatus(task.status)
    new_status_enum = TaskStatus(new_status)
    assert_task_transition(old_status, new_status_enum)

    task.status = new_status_enum.value
    task.updated_by = actor_id
    db.add(task)
    db.commit()
    db.refresh(task)

    log_activity(
        db=db,
        work_item_id=task.id,
        work_item_type=WorkItemType.TASK,
        actor_id=actor_id,
        actor_type=actor_type,
        action="status_changed",
        from_value=old_status.value,
        to_value=new_status_enum.value,
    )
    db.commit()
    return task


def delete_task(db: Session, task_id: uuid.UUID):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
