from sqlalchemy.orm import Session
from sqlalchemy import and_, select
from fastapi import HTTPException
from app.core.enums import StoryStatus, TaskStatus, BugStatus, WorkItemType, AuthorType
from app.stories.model import Story
from app.tasks.model import Task
from app.bugs.model import Bug
from app.agent.model import Claim, Plan, CompletionSummary, Heartbeat
from app.activities.service import log_activity
from app.users.model import User
from app.roles.model import Role
from datetime import datetime, timezone
import uuid

PRIORITY_ORDER = {"critical": 0, "high": 1, "medium": 2, "low": 3, "": 4}


def get_next_work_item(db: Session, project_id: uuid.UUID):
    """Return the highest-priority unclaimed item ready for execution in the given project."""
    candidates = []

    # Stories
    active_claim_subq_story = select(Claim.work_item_id).where(
        and_(Claim.work_item_type == WorkItemType.STORY.value, Claim.is_active == True)
    )
    stories = (
        db.query(Story)
        .filter(
            Story.project_id == project_id,
            Story.status == StoryStatus.READY_FOR_EXECUTION.value,
            Story.id.notin_(active_claim_subq_story),
        )
        .all()
    )
    candidates.extend(("story", s) for s in stories)

    # Tasks
    active_claim_subq_task = select(Claim.work_item_id).where(
        and_(Claim.work_item_type == WorkItemType.TASK.value, Claim.is_active == True)
    )
    tasks = (
        db.query(Task)
        .filter(
            Task.project_id == project_id,
            Task.status == TaskStatus.READY_FOR_EXECUTION.value,
            Task.id.notin_(active_claim_subq_task),
        )
        .all()
    )
    candidates.extend(("task", t) for t in tasks)

    # Bugs
    active_claim_subq_bug = select(Claim.work_item_id).where(
        and_(Claim.work_item_type == WorkItemType.BUG.value, Claim.is_active == True)
    )
    bugs = (
        db.query(Bug)
        .filter(
            Bug.project_id == project_id,
            Bug.status == BugStatus.READY_FOR_EXECUTION.value,
            Bug.id.notin_(active_claim_subq_bug),
        )
        .all()
    )
    candidates.extend(("bug", b) for b in bugs)

    if not candidates:
        return None

    def sort_key(item):
        _, obj = item
        priority = getattr(obj, "priority", "") or ""
        return (
            PRIORITY_ORDER.get(priority, 4),
            getattr(obj, "created_at", datetime.min),
        )

    candidates.sort(key=sort_key)
    item_type, item = candidates[0]
    return {"type": item_type, "item": item}


def get_work_item_project_id(db: Session, work_item_id: uuid.UUID, work_item_type: str):
    """Return the project_id for the given work item, or None if not found."""
    model_map = {
        WorkItemType.STORY.value: Story,
        WorkItemType.TASK.value: Task,
        WorkItemType.BUG.value: Bug,
    }
    model = model_map.get(work_item_type)
    if not model:
        return None
    item = db.query(model).filter(model.id == work_item_id).first()
    return item.project_id if item else None


def get_current_claim(db: Session, agent_user_id: uuid.UUID):
    return (
        db.query(Claim)
        .filter(Claim.claimed_by == agent_user_id, Claim.is_active == True)
        .first()
    )


def claim_work_item(
    db: Session,
    work_item_id: uuid.UUID,
    work_item_type: str,
    agent_user_id: uuid.UUID,
):
    # Check if already claimed
    existing = (
        db.query(Claim)
        .filter(
            Claim.work_item_id == work_item_id,
            Claim.work_item_type == work_item_type,
            Claim.is_active == True,
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Work item already claimed")

    # Check agent doesn't have another active claim
    current = get_current_claim(db, agent_user_id)
    if current:
        raise HTTPException(
            status_code=409,
            detail=f"Agent already has active claim {current.id}. Release it first.",
        )

    claim = Claim(
        work_item_id=work_item_id,
        work_item_type=work_item_type,
        claimed_by=agent_user_id,
        is_active=True,
        last_heartbeat_at=datetime.now(timezone.utc),
    )
    db.add(claim)
    db.commit()
    db.refresh(claim)

    log_activity(
        db=db,
        work_item_id=work_item_id,
        work_item_type=WorkItemType(work_item_type),
        actor_id=agent_user_id,
        actor_type=AuthorType.CLAUDE_AGENT,
        action="claimed",
        metadata={"claim_id": str(claim.id)},
    )
    db.commit()
    return claim


def release_work_item(
    db: Session,
    work_item_id: uuid.UUID,
    work_item_type: str,
    agent_user_id: uuid.UUID,
    reason: str = None,
):
    claim = (
        db.query(Claim)
        .filter(
            Claim.work_item_id == work_item_id,
            Claim.work_item_type == work_item_type,
            Claim.claimed_by == agent_user_id,
            Claim.is_active == True,
        )
        .first()
    )
    if not claim:
        raise HTTPException(status_code=404, detail="Active claim not found")

    claim.is_active = False
    claim.released_at = datetime.now(timezone.utc)
    claim.release_reason = reason
    db.add(claim)
    db.commit()
    db.refresh(claim)

    log_activity(
        db=db,
        work_item_id=work_item_id,
        work_item_type=WorkItemType(work_item_type),
        actor_id=agent_user_id,
        actor_type=AuthorType.CLAUDE_AGENT,
        action="released",
        metadata={"claim_id": str(claim.id), "reason": reason},
    )
    db.commit()
    return claim


def record_heartbeat(
    db: Session,
    claim_id: uuid.UUID,
    agent_user_id: uuid.UUID,
    status_message: str = None,
    progress_pct: int = None,
):
    claim = db.query(Claim).filter(Claim.id == claim_id, Claim.is_active == True).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Active claim not found")
    if claim.claimed_by != agent_user_id:
        raise HTTPException(status_code=403, detail="Claim belongs to a different agent")

    heartbeat = Heartbeat(
        claim_id=claim_id,
        agent_user_id=agent_user_id,
        status_message=status_message,
        progress_pct=progress_pct,
    )
    db.add(heartbeat)

    claim.last_heartbeat_at = datetime.now(timezone.utc)
    db.add(claim)
    db.commit()
    db.refresh(heartbeat)
    return heartbeat


def create_plan(
    db: Session,
    work_item_id: uuid.UUID,
    work_item_type: str,
    content: str,
    agent_user_id: uuid.UUID,
):
    # Find active claim
    claim = (
        db.query(Claim)
        .filter(
            Claim.work_item_id == work_item_id,
            Claim.work_item_type == work_item_type,
            Claim.claimed_by == agent_user_id,
            Claim.is_active == True,
        )
        .first()
    )

    plan = Plan(
        work_item_id=work_item_id,
        work_item_type=work_item_type,
        claim_id=claim.id if claim else None,
        content=content,
        created_by=agent_user_id,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)

    log_activity(
        db=db,
        work_item_id=work_item_id,
        work_item_type=WorkItemType(work_item_type),
        actor_id=agent_user_id,
        actor_type=AuthorType.CLAUDE_AGENT,
        action="plan_created",
        metadata={"plan_id": str(plan.id)},
    )
    db.commit()
    return plan


def create_completion_summary(
    db: Session,
    work_item_id: uuid.UUID,
    work_item_type: str,
    summary: str,
    outcome: str,
    files_changed: dict,
    agent_user_id: uuid.UUID,
):
    claim = (
        db.query(Claim)
        .filter(
            Claim.work_item_id == work_item_id,
            Claim.work_item_type == work_item_type,
            Claim.claimed_by == agent_user_id,
            Claim.is_active == True,
        )
        .first()
    )

    cs = CompletionSummary(
        work_item_id=work_item_id,
        work_item_type=work_item_type,
        claim_id=claim.id if claim else None,
        summary=summary,
        outcome=outcome,
        files_changed=files_changed,
        created_by=agent_user_id,
    )
    db.add(cs)
    db.commit()
    db.refresh(cs)

    log_activity(
        db=db,
        work_item_id=work_item_id,
        work_item_type=WorkItemType(work_item_type),
        actor_id=agent_user_id,
        actor_type=AuthorType.CLAUDE_AGENT,
        action="completion_summary_submitted",
        metadata={"outcome": outcome, "summary_id": str(cs.id)},
    )
    db.commit()
    return cs


def bulk_create_subtasks_for_work_item(
    db: Session,
    work_item_id: uuid.UUID,
    task_id: uuid.UUID,
    subtasks_data: list,
    agent_user_id: uuid.UUID,
):
    from app.subtasks.model import Subtask

    created = []
    for idx, item in enumerate(subtasks_data):
        subtask = Subtask(
            task_id=task_id,
            story_id=work_item_id if task_id != work_item_id else None,
            title=item.title,
            description=item.description,
            priority=item.priority,
            estimated_hours=item.estimated_hours,
            order_index=item.order_index if item.order_index is not None else idx,
            status="ready_for_execution",
            created_by=agent_user_id,
        )
        db.add(subtask)
        created.append(subtask)

    db.commit()
    for s in created:
        db.refresh(s)

    log_activity(
        db=db,
        work_item_id=work_item_id,
        work_item_type=WorkItemType.STORY,
        actor_id=agent_user_id,
        actor_type=AuthorType.CLAUDE_AGENT,
        action="bulk_subtasks_created",
        metadata={"count": len(created), "task_id": str(task_id)},
    )
    db.commit()
    return created


def compute_agent_status(last_heartbeat_at) -> str:
    """Compute agent connectivity status based on last heartbeat time."""
    if last_heartbeat_at is None:
        return "offline"
    now = datetime.now(timezone.utc)
    delta = now - last_heartbeat_at
    seconds = delta.total_seconds()
    if seconds < 60:
        return "active"
    if seconds < 600:
        return "idle"
    return "offline"


def get_agents_status(db: Session) -> list[dict]:
    """Return all claude_agent users with their active claim and computed status."""
    agent_users = (
        db.query(User)
        .join(Role, User.role_id == Role.id)
        .filter(Role.name == "claude_agent", User.is_active == True)
        .all()
    )

    results = []
    for user in agent_users:
        claim = (
            db.query(Claim)
            .filter(Claim.claimed_by == user.id, Claim.is_active == True)
            .first()
        )

        last_hb = claim.last_heartbeat_at if claim else None
        status = compute_agent_status(last_hb)

        results.append({
            "user": {
                "id": str(user.id),
                "full_name": user.full_name,
                "email": user.email,
            },
            "claim": {
                "work_item_id": str(claim.work_item_id),
                "work_item_type": claim.work_item_type,
                "claimed_at": claim.claimed_at.isoformat(),
            } if claim else None,
            "last_heartbeat_at": last_hb.isoformat() if last_hb else None,
            "status": status,
        })

    return results
