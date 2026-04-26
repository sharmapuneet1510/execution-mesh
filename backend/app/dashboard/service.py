from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import Optional
import uuid

from app.stories.model import Story
from app.tasks.model import Task
from app.bugs.model import Bug
from app.epics.model import Epic
from app.projects.membership import ProjectMember
from app.users.model import User
from app.roles.model import Role
from app.activities.model import Activity
from app.core.enums import ItemStatus
BugStatus = ItemStatus
StoryStatus = ItemStatus


def _by_status_dict(counts: list) -> dict:
    return {row[0]: row[1] for row in counts}


def get_dashboard_stats(db: Session, project_id: Optional[uuid.UUID] = None):
    # ── Epics ──────────────────────────────────────────────────────────────────
    eq = db.query(func.count(Epic.id))
    if project_id:
        eq = eq.filter(Epic.project_id == project_id)
    total_epics = eq.scalar() or 0

    # ── Stories ────────────────────────────────────────────────────────────────
    sq = db.query(Story.status, func.count(Story.id).label("n")).group_by(Story.status)
    if project_id:
        sq = sq.filter(Story.project_id == project_id)
    story_counts = sq.all()
    stories_by_status = _by_status_dict(story_counts)
    total_stories = sum(stories_by_status.values())

    # ── Tasks ──────────────────────────────────────────────────────────────────
    tq = db.query(func.count(Task.id))
    if project_id:
        tq = tq.filter(Task.project_id == project_id)
    total_tasks = tq.scalar() or 0

    # ── Bugs ───────────────────────────────────────────────────────────────────
    bq = db.query(Bug.status, func.count(Bug.id).label("n")).group_by(Bug.status)
    if project_id:
        bq = bq.filter(Bug.project_id == project_id)
    bug_counts = bq.all()
    bugs_by_status = _by_status_dict(bug_counts)
    total_bugs = sum(bugs_by_status.values())

    # ── Members & Agents ───────────────────────────────────────────────────────
    if project_id:
        members_q = (
            db.query(ProjectMember)
            .options(joinedload(ProjectMember.user).joinedload(User.role))
            .filter(ProjectMember.project_id == project_id)
            .all()
        )
        total_members = len(members_q)
        total_agents = sum(
            1 for m in members_q
            if m.user and m.user.role and m.user.role.name == "claude_agent"
        )
    else:
        total_members = db.query(func.count(User.id)).filter(User.is_active == True).scalar() or 0
        total_agents = (
            db.query(func.count(User.id))
            .join(Role, User.role_id == Role.id)
            .filter(Role.name == "claude_agent", User.is_active == True)
            .scalar() or 0
        )

    # ── Quality ────────────────────────────────────────────────────────────────
    open_bug_statuses = {
        BugStatus.CREATED.value, BugStatus.UNDER_REVIEW.value,
        BugStatus.APPROVED.value, BugStatus.READY_FOR_EXECUTION.value,
        BugStatus.DEV_CLAIMED.value, BugStatus.IN_PROGRESS.value,
        BugStatus.REOPENED.value, BugStatus.UNDER_TESTING.value,
        BugStatus.TEST_FAILED.value,
    }
    open_bugs = sum(v for k, v in bugs_by_status.items() if k in open_bug_statuses)

    critical_bugs_q = db.query(func.count(Bug.id)).filter(
        Bug.severity == "critical",
        Bug.status.in_(list(open_bug_statuses)),
    )
    if project_id:
        critical_bugs_q = critical_bugs_q.filter(Bug.project_id == project_id)
    critical_bugs = critical_bugs_q.scalar() or 0

    done_stories = stories_by_status.get(StoryStatus.COMPLETED.value, 0)
    in_progress_stories = stories_by_status.get(StoryStatus.IN_PROGRESS.value, 0)
    completion_rate = (done_stories / total_stories * 100) if total_stories > 0 else 0.0

    # ── Recent Activities (project-scoped when project_id given) ───────────────
    if project_id:
        # collect all item UUIDs for this project
        epic_ids   = [r.id for r in db.query(Epic.id).filter(Epic.project_id == project_id).all()]
        story_ids  = [r.id for r in db.query(Story.id).filter(Story.project_id == project_id).all()]
        task_ids   = [r.id for r in db.query(Task.id).filter(Task.project_id == project_id).all()]
        bug_ids    = [r.id for r in db.query(Bug.id).filter(Bug.project_id == project_id).all()]
        all_ids    = epic_ids + story_ids + task_ids + bug_ids
        act_q = (
            db.query(Activity)
            .filter(Activity.work_item_id.in_(all_ids))
            .options(joinedload(Activity.actor))
            .order_by(Activity.created_at.desc())
            .limit(20)
        )
    else:
        act_q = (
            db.query(Activity)
            .options(joinedload(Activity.actor))
            .order_by(Activity.created_at.desc())
            .limit(20)
        )

    activities = act_q.all()
    recent = [
        {
            "id": str(a.id),
            "work_item_id": str(a.work_item_id),
            "work_item_type": a.work_item_type,
            "actor_type": a.actor_type,
            "actor": {
                "id": str(a.actor.id),
                "full_name": a.actor.full_name,
                "email": a.actor.email,
            } if a.actor else None,
            "action": a.action,
            "from_value": a.from_value,
            "to_value": a.to_value,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in activities
    ]

    return {
        "total_epics": total_epics,
        "total_stories": total_stories,
        "total_tasks": total_tasks,
        "total_bugs": total_bugs,
        "total_members": total_members,
        "total_agents": total_agents,
        "stories_by_status": stories_by_status,
        "bugs_by_status": bugs_by_status,
        "quality": {
            "open_bugs": open_bugs,
            "critical_bugs": critical_bugs,
            "done_stories": done_stories,
            "in_progress_stories": in_progress_stories,
            "completion_rate": round(completion_rate, 2),
        },
        "recent_activities": recent,
    }
