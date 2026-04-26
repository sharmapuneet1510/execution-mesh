from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.stories.model import Story, TechnicalTranslation
from app.stories.schemas import (
    StoryCreate,
    StoryUpdate,
    TechnicalTranslationCreate,
    BulkUploadRow,
    BulkUploadResponse,
)
from app.stories.status_machine import assert_story_transition
from app.core.enums import ItemStatus as StoryStatus, WorkItemType, AuthorType
from app.activities.service import log_activity
from typing import Optional, List
import uuid


def _generate_story_key(db: Session, project_id: uuid.UUID) -> str:
    from app.projects.model import Project

    project = db.query(Project).filter(Project.id == project_id).first()
    prefix = project.key if project else "STORY"
    count = (
        db.query(Story)
        .filter(Story.project_id == project_id)
        .count()
    )
    return f"{prefix}-{count + 1}"


def list_stories(
    db: Session,
    accessible_ids: set = None,
    project_id: Optional[uuid.UUID] = None,
    epic_id: Optional[uuid.UUID] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    q = db.query(Story)
    if accessible_ids is not None:
        q = q.filter(Story.project_id.in_(accessible_ids))
    if project_id:
        q = q.filter(Story.project_id == project_id)
    if epic_id:
        q = q.filter(Story.epic_id == epic_id)
    if status:
        q = q.filter(Story.status == status)
    return q.order_by(Story.created_at.desc()).offset(skip).limit(limit).all()


def _validate_assignee(db: Session, project_id: uuid.UUID, assignee_id: uuid.UUID):
    """Raise HTTP 422 if assignee_id is not a member of the project (and not admin)."""
    from app.projects.membership import ProjectMember
    from app.users.model import User

    user = db.query(User).filter(User.id == assignee_id).first()
    if not user:
        raise HTTPException(status_code=422, detail="Assignee not found")
    if user.role and user.role.name == "admin":
        return  # admins are always valid assignees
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


def get_story(db: Session, story_id: uuid.UUID):
    return db.query(Story).filter(Story.id == story_id).first()


def create_story(db: Session, data: StoryCreate, created_by: uuid.UUID):
    if data.assignee_id:
        _validate_assignee(db, data.project_id, data.assignee_id)
    story = Story(
        project_id=data.project_id,
        epic_id=data.epic_id,
        business_title=data.business_title,
        business_summary=data.business_summary,
        business_objective=data.business_objective,
        business_description=data.business_description,
        business_actor=data.business_actor,
        business_value=data.business_value,
        business_acceptance_criteria=data.business_acceptance_criteria,
        business_rules=data.business_rules,
        business_notes=data.business_notes,
        priority=data.priority,
        criticality=data.criticality,
        status=data.status,
        assignee_id=data.assignee_id,
        created_by=created_by,
    )
    db.add(story)
    db.flush()
    story.key = _generate_story_key(db, data.project_id)
    db.commit()
    db.refresh(story)

    log_activity(
        db=db,
        work_item_id=story.id,
        work_item_type=WorkItemType.STORY,
        actor_id=created_by,
        actor_type=AuthorType.HUMAN,
        action="created",
        to_value=story.status,
    )
    db.commit()

    # Enqueue for AI enhancement
    from app.ai.enhancement.service import enqueue_for_enhancement
    enqueue_for_enhancement(db, "story", story.id, story.business_title, story.project_id)
    db.commit()

    return story


def update_story(
    db: Session, story_id: uuid.UUID, data: StoryUpdate, updated_by: uuid.UUID
):
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")

    update_data = data.model_dump(exclude_unset=True)
    if "assignee_id" in update_data and update_data["assignee_id"] is not None:
        _validate_assignee(db, story.project_id, update_data["assignee_id"])
    for field, value in update_data.items():
        setattr(story, field, value)
    story.updated_by = updated_by
    db.add(story)
    db.commit()
    db.refresh(story)

    log_activity(
        db=db,
        work_item_id=story.id,
        work_item_type=WorkItemType.STORY,
        actor_id=updated_by,
        actor_type=AuthorType.HUMAN,
        action="updated",
        metadata={"fields": list(update_data.keys())},
    )
    db.commit()
    return story


def transition_story_status(
    db: Session,
    story_id: uuid.UUID,
    new_status: str,
    actor_id: uuid.UUID,
    actor_type: AuthorType = AuthorType.HUMAN,
    cascade: bool = False,
):
    from app.tasks.model import Task
    from app.tasks.status_machine import assert_task_transition
    from app.core.enums import ItemStatus as TaskStatus

    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")

    old_status = StoryStatus(story.status)
    new_status_enum = StoryStatus(new_status)
    assert_story_transition(old_status, new_status_enum)

    story.status = new_status_enum.value
    story.updated_by = actor_id
    if new_status_enum == StoryStatus.READY_FOR_EXECUTION:
        story.is_ready_for_execution = True

    db.add(story)
    db.commit()
    db.refresh(story)

    log_activity(
        db=db,
        work_item_id=story.id,
        work_item_type=WorkItemType.STORY,
        actor_id=actor_id,
        actor_type=actor_type,
        action="status_changed",
        from_value=old_status.value,
        to_value=new_status_enum.value,
    )
    db.commit()

    tasks_updated = 0
    if cascade:
        tasks = db.query(Task).filter(Task.story_id == story_id).all()
        for task in tasks:
            try:
                task_old = TaskStatus(task.status)
                task_new = TaskStatus(new_status)
                assert_task_transition(task_old, task_new)
                task.status = task_new.value
                task.updated_by = actor_id
                db.add(task)
                log_activity(
                    db=db,
                    work_item_id=task.id,
                    work_item_type=WorkItemType.TASK,
                    actor_id=actor_id,
                    actor_type=actor_type,
                    action="status_changed",
                    from_value=task_old.value,
                    to_value=task_new.value,
                    metadata={"cascade_from_story": str(story_id)},
                )
                tasks_updated += 1
            except Exception:
                continue
        db.commit()

    return {"story": story, "tasks_updated": tasks_updated}


def delete_story(db: Session, story_id: uuid.UUID):
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    db.delete(story)
    db.commit()


def upsert_technical_translation(
    db: Session,
    story_id: uuid.UUID,
    data: TechnicalTranslationCreate,
    actor_id: uuid.UUID,
    actor_type: AuthorType = AuthorType.HUMAN,
):
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")

    tt = (
        db.query(TechnicalTranslation)
        .filter(TechnicalTranslation.story_id == story_id)
        .first()
    )

    from datetime import datetime, timezone

    if tt is None:
        tt = TechnicalTranslation(
            story_id=story_id,
            **data.model_dump(exclude_none=True),
            generated_at=datetime.now(timezone.utc),
        )
        db.add(tt)
        action = "technical_translation_created"
    else:
        update_data = data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(tt, field, value)
        tt.generated_at = datetime.now(timezone.utc)
        db.add(tt)
        action = "technical_translation_updated"

    db.commit()
    db.refresh(tt)

    log_activity(
        db=db,
        work_item_id=story_id,
        work_item_type=WorkItemType.STORY,
        actor_id=actor_id,
        actor_type=actor_type,
        action=action,
    )
    db.commit()
    return tt


def bulk_update_status(
    db: Session,
    ids: List[uuid.UUID],
    new_status: str,
    actor_id: uuid.UUID,
    actor_type: AuthorType = AuthorType.HUMAN,
) -> List[Story]:
    new_status_enum = StoryStatus(new_status)
    updated = []
    for story_id in ids:
        story = db.query(Story).filter(Story.id == story_id).first()
        if not story:
            continue
        try:
            old_status = StoryStatus(story.status)
            assert_story_transition(old_status, new_status_enum)
            story.status = new_status_enum.value
            story.updated_by = actor_id
            db.add(story)
            log_activity(
                db=db,
                work_item_id=story.id,
                work_item_type=WorkItemType.STORY,
                actor_id=actor_id,
                actor_type=actor_type,
                action="status_changed",
                from_value=old_status.value,
                to_value=new_status_enum.value,
            )
            updated.append(story)
        except Exception:
            continue
    db.commit()
    for s in updated:
        db.refresh(s)
    return updated


def bulk_import_stories(
    db: Session,
    rows: List[BulkUploadRow],
    created_by: uuid.UUID,
) -> BulkUploadResponse:
    """Import validated rows as Uploaded stories."""
    valid_rows = [r for r in rows if r.is_valid]
    story_ids = []
    failed = 0

    for row in valid_rows:
        try:
            project_id = uuid.UUID(row.project_id)
            epic_id = uuid.UUID(row.epic_id) if row.epic_id else None

            story = Story(
                project_id=project_id,
                epic_id=epic_id,
                business_title=row.business_title,
                business_description=row.business_description,
                business_summary=row.business_summary,
                business_acceptance_criteria=row.business_acceptance_criteria,
                priority=row.priority,
                criticality=row.criticality,
                status="uploaded",
                created_by=created_by,
            )
            db.add(story)
            db.flush()
            story.key = _generate_story_key(db, project_id)
            db.flush()
            story_ids.append(story.id)
        except Exception:
            failed += 1
            db.rollback()
            continue

    db.commit()
    return BulkUploadResponse(
        created=len(story_ids),
        failed=failed + (len(rows) - len(valid_rows)),
        story_ids=story_ids,
    )
