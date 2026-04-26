from sqlalchemy.orm import Session, joinedload
from app.worklogs.model import WorkLog
from app.worklogs.schemas import WorkLogCreate
import uuid


def create_worklog(db: Session, data: WorkLogCreate, agent_id: uuid.UUID) -> WorkLog:
    log = WorkLog(
        work_item_id=data.work_item_id,
        work_item_type=data.work_item_type,
        agent_id=agent_id,
        description=data.description,
        started_at=data.started_at,
        ended_at=data.ended_at,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


def list_worklogs(
    db: Session,
    work_item_id: uuid.UUID,
    work_item_type: str,
    skip: int = 0,
    limit: int = 100,
):
    return (
        db.query(WorkLog)
        .options(joinedload(WorkLog.agent))
        .filter(
            WorkLog.work_item_id == work_item_id,
            WorkLog.work_item_type == work_item_type,
        )
        .order_by(WorkLog.started_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
