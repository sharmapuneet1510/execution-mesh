from sqlalchemy.orm import Session
from typing import Optional
import uuid

from app.stories.model import Story
from app.tasks.model import Task
from app.bugs.model import Bug


INTAKE_COLUMNS = [
    ("draft", "Draft"),
    ("uploaded", "Uploaded"),
    ("under_review", "Under Review"),
    ("needs_clarification", "Needs Clarification"),
    ("approved", "Approved"),
    ("ready_for_execution", "Ready for Execution"),
]

EXECUTION_COLUMNS = [
    ("ready_for_execution", "Ready for Execution"),
    ("planning", "Planning"),
    ("in_progress", "In Progress"),
    ("blocked", "Blocked"),
    ("in_review", "In Review"),
    ("done", "Done"),
]

BUG_COLUMNS = [
    ("new", "New"),
    ("triaged", "Triaged"),
    ("ready_for_execution", "Ready for Execution"),
    ("in_progress", "In Progress"),
    ("fixed", "Fixed"),
    ("in_qa", "In QA"),
    ("reopened", "Reopened"),
    ("done", "Done"),
]


def _serialize_story(s: Story) -> dict:
    return {
        "id": str(s.id),
        "type": "story",
        "key": s.key,
        "title": s.business_title,
        "status": s.status,
        "priority": s.priority,
        "criticality": s.criticality,
        "project_id": str(s.project_id),
        "epic_id": str(s.epic_id) if s.epic_id else None,
        "assignee_id": str(s.assignee_id) if s.assignee_id else None,
        "created_at": s.created_at.isoformat() if s.created_at else None,
        "updated_at": s.updated_at.isoformat() if s.updated_at else None,
    }


def _serialize_task(t: Task) -> dict:
    return {
        "id": str(t.id),
        "type": "task",
        "key": None,
        "title": t.title,
        "status": t.status,
        "priority": t.priority,
        "criticality": t.criticality,
        "project_id": str(t.project_id),
        "story_id": str(t.story_id) if t.story_id else None,
        "assignee_id": str(t.assignee_id) if t.assignee_id else None,
        "created_at": t.created_at.isoformat() if t.created_at else None,
        "updated_at": t.updated_at.isoformat() if t.updated_at else None,
    }


def _serialize_bug(b: Bug) -> dict:
    return {
        "id": str(b.id),
        "type": "bug",
        "key": None,
        "title": b.title,
        "status": b.status,
        "priority": b.priority,
        "severity": b.severity,
        "project_id": str(b.project_id),
        "story_id": str(b.story_id) if b.story_id else None,
        "assignee_id": str(b.assignee_id) if b.assignee_id else None,
        "created_at": b.created_at.isoformat() if b.created_at else None,
        "updated_at": b.updated_at.isoformat() if b.updated_at else None,
    }


def get_intake_board(db: Session, project_id: Optional[uuid.UUID] = None):
    q = db.query(Story)
    if project_id:
        q = q.filter(Story.project_id == project_id)
    stories = q.all()

    by_status: dict = {col_id: [] for col_id, _ in INTAKE_COLUMNS}
    for s in stories:
        if s.status in by_status:
            by_status[s.status].append(_serialize_story(s))

    columns = [
        {"id": col_id, "label": label, "items": by_status[col_id]}
        for col_id, label in INTAKE_COLUMNS
    ]
    return {"columns": columns, "total": len(stories)}


def get_execution_board(db: Session, project_id: Optional[uuid.UUID] = None):
    execution_statuses = {col_id for col_id, _ in EXECUTION_COLUMNS}
    items_by_status: dict = {col_id: [] for col_id, _ in EXECUTION_COLUMNS}

    # Stories
    sq = db.query(Story).filter(Story.status.in_(list(execution_statuses)))
    if project_id:
        sq = sq.filter(Story.project_id == project_id)
    for s in sq.all():
        items_by_status[s.status].append(_serialize_story(s))

    # Tasks
    tq = db.query(Task).filter(Task.status.in_(list(execution_statuses)))
    if project_id:
        tq = tq.filter(Task.project_id == project_id)
    for t in tq.all():
        items_by_status[t.status].append(_serialize_task(t))

    total = sum(len(v) for v in items_by_status.values())
    columns = [
        {"id": col_id, "label": label, "items": items_by_status[col_id]}
        for col_id, label in EXECUTION_COLUMNS
    ]
    return {"columns": columns, "total": total}


def get_bug_board(db: Session, project_id: Optional[uuid.UUID] = None):
    q = db.query(Bug)
    if project_id:
        q = q.filter(Bug.project_id == project_id)
    bugs = q.all()

    by_status: dict = {col_id: [] for col_id, _ in BUG_COLUMNS}
    for b in bugs:
        if b.status in by_status:
            by_status[b.status].append(_serialize_bug(b))

    columns = [
        {"id": col_id, "label": label, "items": by_status[col_id]}
        for col_id, label in BUG_COLUMNS
    ]
    return {"columns": columns, "total": len(bugs)}
