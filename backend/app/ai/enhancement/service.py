"""
AI Enhancement Pipeline Service
--------------------------------
- enqueue_for_enhancement: called on item creation, inserts a pending row
- process_next: picks oldest pending row, calls Ollama, writes results back
- get_stats: returns queue counts + recent items for the API
"""
import logging
import uuid
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.ai.enhancement.model import AIEnhancementQueue

logger = logging.getLogger("enhancement")


# ── Enqueue ───────────────────────────────────────────────────────────────────

def enqueue_for_enhancement(
    db: Session,
    item_type: str,           # "epic" | "story" | "task"
    item_id: uuid.UUID,
    item_title: str,
    project_id: uuid.UUID,
):
    """Insert a pending enhancement job. Silently skips if already queued."""
    try:
        row = AIEnhancementQueue(
            item_type=item_type,
            item_id=item_id,
            item_title=item_title,
            project_id=project_id,
            status="pending",
        )
        db.add(row)
        db.flush()   # raise IntegrityError immediately if duplicate
    except IntegrityError:
        db.rollback()   # already queued — ignore


# ── Process one item ──────────────────────────────────────────────────────────

async def process_next(db: Session) -> bool:
    """
    Pick the oldest pending item, enhance it with Ollama, write results back.
    Returns True if an item was processed, False if queue was empty.
    """
    from app.ai.service import call_ollama, select_best_model, fetch_available_models, _extract_json
    from app.stories.model import Story
    from app.tasks.model import Task
    from app.epics.model import Epic

    row = (
        db.query(AIEnhancementQueue)
        .filter(AIEnhancementQueue.status == "pending")
        .order_by(AIEnhancementQueue.created_at)
        .with_for_update(skip_locked=True)
        .first()
    )
    if not row:
        return False

    row.status = "processing"
    row.started_at = datetime.now(timezone.utc)
    db.commit()

    try:
        available = await fetch_available_models()
        model = select_best_model(available)

        if row.item_type == "story":
            item = db.query(Story).filter(Story.id == row.item_id).first()
            if not item:
                raise ValueError("Story not found")
            prompt = _story_prompt(item.business_title, item.business_description or "")
            raw = await call_ollama(prompt, model, num_ctx=2048, num_predict=600)
            data = _extract_json(raw)
            if data.get("description"):
                item.business_description = data["description"]
            if data.get("acceptance_criteria"):
                item.business_acceptance_criteria = data["acceptance_criteria"]
            db.commit()

        elif row.item_type == "task":
            item = db.query(Task).filter(Task.id == row.item_id).first()
            if not item:
                raise ValueError("Task not found")
            prompt = _task_prompt(item.title, item.description or "")
            raw = await call_ollama(prompt, model, num_ctx=2048, num_predict=400)
            data = _extract_json(raw)
            if data.get("description"):
                item.description = data["description"]
            db.commit()

        elif row.item_type == "epic":
            item = db.query(Epic).filter(Epic.id == row.item_id).first()
            if not item:
                raise ValueError("Epic not found")
            prompt = _epic_prompt(item.name, item.description or "")
            raw = await call_ollama(prompt, model, num_ctx=2048, num_predict=400)
            data = _extract_json(raw)
            if data.get("description"):
                item.description = data["description"]
            db.commit()

        row.status = "done"
        row.done_at = datetime.now(timezone.utc)
        db.commit()
        logger.info(f"Enhanced {row.item_type} {row.item_id} ({row.item_title})")
        return True

    except Exception as exc:
        db.rollback()
        row.retry_count = (row.retry_count or 0) + 1
        row.error_msg = str(exc)[:500]
        if row.retry_count < row.max_retries:
            # Auto-retry: put back in queue
            row.status = "pending"
            row.started_at = None
            logger.info(
                f"Auto-retrying {row.item_type} {row.item_id} "
                f"(attempt {row.retry_count}/{row.max_retries}): {exc}"
            )
        else:
            row.status = "failed"
            logger.warning(
                f"Permanently failed {row.item_type} {row.item_id} "
                f"after {row.retry_count} retries: {exc}"
            )
        db.commit()
        return False


# ── Prompts ───────────────────────────────────────────────────────────────────

def _story_prompt(title: str, description: str) -> str:
    return f"""Improve this user story for a software team.
Title: {title}
Description: {description or 'none'}

Return ONLY JSON:
{{"description":"2-3 sentences explaining what and why","acceptance_criteria":"- Given/When/Then or bullet list, 3-4 criteria"}}"""


def _task_prompt(title: str, description: str) -> str:
    return f"""Improve this development task.
Title: {title}
Description: {description or 'none'}

Return ONLY JSON:
{{"description":"What to implement and how, 2-3 sentences with key technical steps"}}"""


def _epic_prompt(name: str, description: str) -> str:
    return f"""Improve this epic description for a software project.
Epic: {name}
Description: {description or 'none'}

Return ONLY JSON:
{{"description":"2-3 sentences covering scope, goal, and delivery outcome"}}"""


# ── Stats / list for API ──────────────────────────────────────────────────────

def get_stats(db: Session) -> dict:
    from sqlalchemy import func
    rows = (
        db.query(AIEnhancementQueue.status, func.count())
        .group_by(AIEnhancementQueue.status)
        .all()
    )
    counts = {status: cnt for status, cnt in rows}

    recent_done = (
        db.query(AIEnhancementQueue)
        .filter(AIEnhancementQueue.status == "done")
        .order_by(AIEnhancementQueue.done_at.desc())
        .limit(20)
        .all()
    )
    pending = (
        db.query(AIEnhancementQueue)
        .filter(AIEnhancementQueue.status.in_(["pending", "processing"]))
        .order_by(AIEnhancementQueue.created_at)
        .limit(50)
        .all()
    )
    failed = (
        db.query(AIEnhancementQueue)
        .filter(AIEnhancementQueue.status == "failed")
        .order_by(AIEnhancementQueue.created_at.desc())
        .limit(10)
        .all()
    )

    def _row(r):
        return {
            "id": str(r.id),
            "item_type": r.item_type,
            "item_id": str(r.item_id),
            "item_title": r.item_title,
            "project_id": str(r.project_id) if r.project_id else None,
            "status": r.status,
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "started_at": r.started_at.isoformat() if r.started_at else None,
            "done_at": r.done_at.isoformat() if r.done_at else None,
            "error_msg": r.error_msg,
            "retry_count": r.retry_count or 0,
            "max_retries": r.max_retries or 3,
        }

    return {
        "counts": {
            "pending": counts.get("pending", 0),
            "processing": counts.get("processing", 0),
            "done": counts.get("done", 0),
            "failed": counts.get("failed", 0),
        },
        "pending": [_row(r) for r in pending],
        "recent_done": [_row(r) for r in recent_done],
        "failed": [_row(r) for r in failed],
    }


def retry_failed(db: Session, item_type: str = None, item_id: uuid.UUID = None) -> int:
    """Re-queue failed items. If item_type+item_id given, only that one."""
    q = db.query(AIEnhancementQueue).filter(AIEnhancementQueue.status == "failed")
    if item_type and item_id:
        q = q.filter(
            AIEnhancementQueue.item_type == item_type,
            AIEnhancementQueue.item_id == item_id,
        )
    count = 0
    for row in q.all():
        row.status = "pending"
        row.error_msg = None
        row.started_at = None
        row.done_at = None
        row.retry_count = 0
        count += 1
    db.commit()
    return count
