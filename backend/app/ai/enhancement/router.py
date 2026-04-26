from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.dependencies import get_current_user
from app.users.model import User
from app.ai.enhancement import service
from app.ai.enhancement.worker import WORKER_COUNT

router = APIRouter()


@router.get("/queue")
def get_queue(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return queue stats + pending / recent items."""
    stats = service.get_stats(db)
    stats["worker_count"] = WORKER_COUNT
    return stats


@router.post("/retry")
def retry_failed(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Re-queue all permanently failed enhancement jobs."""
    count = service.retry_failed(db)
    return {"requeued": count}
