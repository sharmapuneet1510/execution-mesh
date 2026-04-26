from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.epics.model import Epic
from app.epics.schemas import EpicCreate, EpicUpdate
from app.activities.service import log_activity
from app.core.enums import WorkItemType, AuthorType
import uuid

# When an epic reaches this status, cascade stories/tasks to ready_for_execution
_READY_TRIGGER = "approved"
_CASCADE_TARGET = "ready_for_execution"


def list_epics(db: Session, project_id: uuid.UUID = None, skip: int = 0, limit: int = 50):
    q = db.query(Epic)
    if project_id:
        q = q.filter(Epic.project_id == project_id)
    return q.order_by(Epic.sequence.asc().nulls_last(), Epic.created_at.asc()).offset(skip).limit(limit).all()


def get_epic(db: Session, epic_id: uuid.UUID):
    return db.query(Epic).filter(Epic.id == epic_id).first()


def create_epic(db: Session, data: EpicCreate, created_by: uuid.UUID):
    # Auto-assign next sequence in project if not provided
    if data.sequence is None:
        max_seq = db.query(Epic).filter(Epic.project_id == data.project_id).count()
        seq = max_seq + 1
    else:
        seq = data.sequence

    epic_data = data.model_dump()
    epic_data['sequence'] = seq
    epic = Epic(**epic_data, created_by=created_by)
    db.add(epic)
    db.commit()
    db.refresh(epic)
    log_activity(
        db, epic.id, WorkItemType.EPIC, created_by, AuthorType.HUMAN,
        "created_epic", metadata={"name": epic.name},
    )
    db.commit()

    from app.ai.enhancement.service import enqueue_for_enhancement
    enqueue_for_enhancement(db, "epic", epic.id, epic.name, epic.project_id)
    db.commit()

    return epic


def update_epic(db: Session, epic_id: uuid.UUID, data: EpicUpdate, actor_id: uuid.UUID = None):
    epic = db.query(Epic).filter(Epic.id == epic_id).first()
    if not epic:
        raise HTTPException(status_code=404, detail="Epic not found")
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        old_val = getattr(epic, field, None)
        setattr(epic, field, value)
        log_activity(
            db, epic.id, WorkItemType.EPIC, actor_id, AuthorType.HUMAN,
            f"updated_{field}", from_value=old_val, to_value=value,
        )
    db.add(epic)
    db.commit()
    db.refresh(epic)
    db.commit()
    return epic


def reorder_epics(db: Session, project_id: uuid.UUID, ordered_ids: list[uuid.UUID], actor_id: uuid.UUID):
    """Reassign sequence numbers according to the given id order."""
    for idx, epic_id in enumerate(ordered_ids, start=1):
        epic = db.query(Epic).filter(Epic.id == epic_id, Epic.project_id == project_id).first()
        if epic:
            epic.sequence = idx
            db.add(epic)
    db.commit()


def update_epic_status_cascade(
    db: Session,
    epic_id: uuid.UUID,
    new_status: str,
    actor_id: uuid.UUID,
    cascade: bool = True,
) -> dict:
    """
    Change an epic's status and — when cascade=True — propagate to stories/tasks.
    Special rule: when epic moves to 'approved', stories and tasks are force-set
    to 'ready_for_execution' regardless of their current status.
    """
    from app.stories.model import Story
    from app.tasks.model import Task

    epic = db.query(Epic).filter(Epic.id == epic_id).first()
    if not epic:
        raise HTTPException(status_code=404, detail="Epic not found")

    old_status = epic.status
    epic.status = new_status
    db.add(epic)
    log_activity(db, epic.id, WorkItemType.EPIC, actor_id, AuthorType.HUMAN,
                 "updated_status", from_value=old_status, to_value=new_status)

    stories_updated = 0
    tasks_updated = 0

    if cascade:
        # Special rule: approved epic → push all stories + tasks to ready_for_execution
        story_target = _CASCADE_TARGET if new_status == _READY_TRIGGER else new_status

        stories = db.query(Story).filter(Story.epic_id == epic_id).all()
        story_ids = []
        for story in stories:
            old_story_status = story.status
            story.status = story_target
            if story_target == _CASCADE_TARGET:
                story.is_ready_for_execution = True
            db.add(story)
            log_activity(db, story.id, WorkItemType.STORY, actor_id, AuthorType.HUMAN,
                         "updated_status", from_value=old_story_status, to_value=story_target,
                         metadata={"cascade_from_epic": str(epic_id)})
            story_ids.append(story.id)
            stories_updated += 1

        if story_ids:
            tasks = db.query(Task).filter(Task.story_id.in_(story_ids)).all()
            for task in tasks:
                old_task_status = task.status
                task.status = story_target
                db.add(task)
                log_activity(db, task.id, WorkItemType.TASK, actor_id, AuthorType.HUMAN,
                             "updated_status", from_value=old_task_status, to_value=story_target,
                             metadata={"cascade_from_epic": str(epic_id)})
                tasks_updated += 1

    db.commit()
    db.refresh(epic)
    return {"epic": epic, "stories_updated": stories_updated, "tasks_updated": tasks_updated}


def delete_epic(db: Session, epic_id: uuid.UUID):
    epic = db.query(Epic).filter(Epic.id == epic_id).first()
    if not epic:
        raise HTTPException(status_code=404, detail="Epic not found")
    db.delete(epic)
    db.commit()
