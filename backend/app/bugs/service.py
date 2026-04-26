from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.bugs.model import Bug
from app.bugs.schemas import BugCreate, BugUpdate
from app.bugs.status_machine import assert_bug_transition
from app.bugs.reopen_logic import maybe_reopen_parent_story
from app.core.enums import ItemStatus as BugStatus, WorkItemType, AuthorType
from app.activities.service import log_activity
from typing import Optional
import uuid


def list_bugs(
    db: Session,
    accessible_ids: set = None,
    project_id: Optional[uuid.UUID] = None,
    story_id: Optional[uuid.UUID] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    q = db.query(Bug)
    if accessible_ids is not None:
        q = q.filter(Bug.project_id.in_(accessible_ids))
    if project_id:
        q = q.filter(Bug.project_id == project_id)
    if story_id:
        q = q.filter(Bug.story_id == story_id)
    if status:
        q = q.filter(Bug.status == status)
    return q.order_by(Bug.created_at.desc()).offset(skip).limit(limit).all()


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


def get_bug(db: Session, bug_id: uuid.UUID):
    return db.query(Bug).filter(Bug.id == bug_id).first()


def create_bug(db: Session, data: BugCreate, created_by: uuid.UUID):
    if data.assignee_id:
        _validate_assignee(db, data.project_id, data.assignee_id)
    bug = Bug(
        project_id=data.project_id,
        story_id=data.story_id,
        task_id=data.task_id,
        subtask_id=data.subtask_id,
        title=data.title,
        description=data.description,
        steps_to_reproduce=data.steps_to_reproduce,
        expected_result=data.expected_result,
        actual_result=data.actual_result,
        severity=data.severity,
        priority=data.priority,
        environment=data.environment,
        module=data.module,
        repo=data.repo,
        notes=data.notes,
        status=data.status,
        assignee_id=data.assignee_id,
        created_by=created_by,
    )
    db.add(bug)
    db.commit()
    db.refresh(bug)
    log_activity(
        db=db,
        work_item_id=bug.id,
        work_item_type=WorkItemType.BUG,
        actor_id=created_by,
        actor_type=AuthorType.HUMAN,
        action="created",
        to_value=bug.status,
    )
    db.commit()
    return bug


def update_bug(db: Session, bug_id: uuid.UUID, data: BugUpdate, updated_by: uuid.UUID):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found")
    update_data = data.model_dump(exclude_unset=True)
    if "assignee_id" in update_data and update_data["assignee_id"] is not None:
        _validate_assignee(db, bug.project_id, update_data["assignee_id"])
    for field, value in update_data.items():
        setattr(bug, field, value)
    bug.updated_by = updated_by
    db.add(bug)
    db.commit()
    db.refresh(bug)
    log_activity(
        db=db,
        work_item_id=bug.id,
        work_item_type=WorkItemType.BUG,
        actor_id=updated_by,
        actor_type=AuthorType.HUMAN,
        action="updated",
        metadata={"fields": list(update_data.keys())},
    )
    db.commit()
    return bug


def transition_bug_status(
    db: Session,
    bug_id: uuid.UUID,
    new_status: str,
    actor_id: uuid.UUID,
    actor_type: AuthorType = AuthorType.HUMAN,
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found")

    old_status = BugStatus(bug.status)
    new_status_enum = BugStatus(new_status)
    assert_bug_transition(old_status, new_status_enum)

    bug.status = new_status_enum.value
    bug.updated_by = actor_id
    db.add(bug)
    db.flush()

    # If transitioning to READY_FOR_EXECUTION, check if parent story needs reopen
    if new_status_enum == BugStatus.READY_FOR_EXECUTION:
        maybe_reopen_parent_story(db, bug, actor_id, actor_type)

    db.commit()
    db.refresh(bug)

    log_activity(
        db=db,
        work_item_id=bug.id,
        work_item_type=WorkItemType.BUG,
        actor_id=actor_id,
        actor_type=actor_type,
        action="status_changed",
        from_value=old_status.value,
        to_value=new_status_enum.value,
    )
    db.commit()
    return bug


def delete_bug(db: Session, bug_id: uuid.UUID):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found")
    db.delete(bug)
    db.commit()
