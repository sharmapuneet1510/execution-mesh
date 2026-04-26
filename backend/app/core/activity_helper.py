from sqlalchemy.orm import Session
from app.core.enums import WorkItemType, AuthorType
from typing import Optional, Any
import uuid


def log_activity(
    db: Session,
    work_item_id: Any,
    work_item_type: WorkItemType,
    actor_id: Optional[Any],
    actor_type: AuthorType,
    action: str,
    from_value: Optional[Any] = None,
    to_value: Optional[Any] = None,
    metadata: Optional[dict] = None,
):
    """Log an activity record. Imported by services to avoid circular imports."""
    from app.activities.model import Activity

    activity = Activity(
        work_item_id=work_item_id if isinstance(work_item_id, uuid.UUID) else uuid.UUID(str(work_item_id)),
        work_item_type=work_item_type.value if hasattr(work_item_type, "value") else str(work_item_type),
        actor_id=actor_id if (actor_id is None or isinstance(actor_id, uuid.UUID)) else uuid.UUID(str(actor_id)),
        actor_type=actor_type.value if hasattr(actor_type, "value") else str(actor_type),
        action=action,
        from_value=str(from_value) if from_value is not None else None,
        to_value=str(to_value) if to_value is not None else None,
        metadata_=metadata,
    )
    db.add(activity)
    return activity
