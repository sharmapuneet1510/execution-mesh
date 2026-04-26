from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import Optional
from app.database import get_db
from app.dependencies import get_current_user
from app.agent import service, schemas
from app.subtasks.schemas import SubtaskOut
from app.users.model import User
from app.projects.membership import get_accessible_project_ids, ProjectMember
from typing import List
import uuid

router = APIRouter()


@router.get("/work-items/next", response_model=schemas.WorkItemNextResponse)
def get_next_work_item(
    project_id: uuid.UUID = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Verify agent is a member of this project
    accessible = get_accessible_project_ids(db, current_user)
    if project_id not in accessible:
        raise HTTPException(status_code=403, detail="Agent is not a member of this project")

    result = service.get_next_work_item(db, project_id, agent_user_id=current_user.id)
    if not result:
        return schemas.WorkItemNextResponse()

    item_type = result["type"]
    item = result["item"]

    title = (
        getattr(item, "name", None)
        or getattr(item, "business_title", None)
        or getattr(item, "title", None)
        or "Untitled"
    )

    child_progress = result.get("child_progress")

    return schemas.WorkItemNextResponse(
        type=item_type,
        id=item.id,
        title=title,
        priority=getattr(item, "priority", None),
        status=item.status,
        project_id=getattr(item, "project_id", None),
        executable=result.get("executable", True),
        message=result.get("message"),
        child_progress=schemas.ChildProgress(**child_progress) if child_progress else None,
    )


@router.get("/work-items/current", response_model=Optional[schemas.ClaimOut])
def get_current_claim(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.get_current_claim(db, current_user.id)


@router.post(
    "/work-items/{work_item_id}/claim",
    response_model=schemas.ClaimOut,
    status_code=status.HTTP_201_CREATED,
)
def claim_work_item(
    work_item_id: uuid.UUID,
    data: schemas.ClaimRequest,
    work_item_type: str = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Verify agent is a member of the work item's project
    item_project_id = service.get_work_item_project_id(db, work_item_id, work_item_type)
    if item_project_id is None:
        raise HTTPException(status_code=404, detail="Work item not found")
    accessible = get_accessible_project_ids(db, current_user)
    if item_project_id not in accessible:
        raise HTTPException(status_code=403, detail="Agent is not a member of this project")
    return service.claim_work_item(db, work_item_id, work_item_type, current_user.id, role=data.role)


@router.post("/work-items/{work_item_id}/release", response_model=schemas.ClaimOut)
def release_work_item(
    work_item_id: uuid.UUID,
    data: schemas.ReleaseRequest,
    work_item_type: str = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.release_work_item(
        db, work_item_id, work_item_type, current_user.id, data.reason
    )


@router.post("/heartbeat", response_model=schemas.HeartbeatOut, status_code=status.HTTP_201_CREATED)
def send_heartbeat(
    data: schemas.HeartbeatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.record_heartbeat(
        db,
        data.claim_id,
        current_user.id,
        data.status_message,
        data.progress_pct,
    )


@router.post("/work-items/{work_item_id}/plan", response_model=schemas.PlanOut, status_code=status.HTTP_201_CREATED)
def create_plan(
    work_item_id: uuid.UUID,
    data: schemas.PlanCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_plan(
        db, work_item_id, data.work_item_type, data.content, current_user.id
    )


@router.post(
    "/work-items/{work_item_id}/subtasks/bulk",
    response_model=List[SubtaskOut],
    status_code=status.HTTP_201_CREATED,
)
def bulk_create_subtasks(
    work_item_id: uuid.UUID,
    data: schemas.BulkSubtaskRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.bulk_create_subtasks_for_work_item(
        db, work_item_id, data.task_id, data.subtasks, current_user.id
    )


@router.post(
    "/work-items/{work_item_id}/completion-summary",
    response_model=schemas.CompletionSummaryOut,
    status_code=status.HTTP_201_CREATED,
)
def create_completion_summary(
    work_item_id: uuid.UUID,
    data: schemas.CompletionSummaryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_completion_summary(
        db,
        work_item_id,
        data.work_item_type,
        data.summary,
        data.outcome,
        data.files_changed,
        current_user.id,
    )


from app.agent.service import get_agents_status


@router.get("/agents/status")
def agents_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return all claude_agent users with live heartbeat status."""
    return get_agents_status(db)
