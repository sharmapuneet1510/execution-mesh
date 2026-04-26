from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.dependencies import get_current_user
from app.ai import service, schemas
from app.ai.schemas import (
    IntakeRequest, IntakeAnalyseResponse, IntakeCreateRequest, IntakeCreateResponse,
    BulkReviewRequest, BulkReviewResponse, BulkCreateRequest,
)
from app.users.model import User
from app.users import service as users_service
from app.projects.membership import ProjectMember
from app.roles.model import Role
import uuid

router = APIRouter()


@router.post("/translate/{story_id}")
async def translate_story(
    story_id: uuid.UUID,
    data: schemas.TranslateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate technical translation for a story using Ollama."""
    return await service.generate_technical_translation(
        db, story_id, data.model, current_user.id
    )


@router.post("/test-cases/{story_id}")
async def suggest_test_cases(
    story_id: uuid.UUID,
    data: schemas.TestCaseSuggestionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate test case suggestions for a story using Ollama."""
    return await service.generate_test_cases(db, story_id, data.model)


@router.post("/intake", response_model=IntakeAnalyseResponse)
async def analyse_requirements_endpoint(
    data: IntakeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Analyse raw requirements text using best available Ollama model."""
    assignee_users = [
        u for aid in data.assignee_ids
        if (u := users_service.get_user(db, aid)) is not None
    ]

    # Auto-fetch claude_agent members of this project and split by role name
    members = (
        db.query(ProjectMember)
        .filter(ProjectMember.project_id == data.project_id)
        .all()
    )
    agent_users = [
        m.user for m in members
        if m.user and m.user.role and m.user.role.name == "claude_agent"
    ]

    # Heuristic: agents whose email/name contains "qa" or "test" go to QA pool
    dev_agents = [u for u in agent_users if "qa" not in (u.email or "").lower() and "test" not in (u.email or "").lower()]
    qa_agents  = [u for u in agent_users if "qa" in (u.email or "").lower() or "test" in (u.email or "").lower()]

    return await service.analyse_requirements(data, assignee_users, dev_agents=dev_agents, qa_agents=qa_agents)


@router.post("/intake/create", response_model=IntakeCreateResponse, status_code=201)
def create_from_intake_endpoint(
    data: IntakeCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Bulk-create approved intake items in dependency order."""
    return service.create_from_intake(db, data, current_user.id)


@router.post("/bulk-review", response_model=BulkReviewResponse)
async def bulk_review_endpoint(
    data: BulkReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Run Ollama AI review on CSV-uploaded items — refines descriptions and adds acceptance criteria."""
    return await service.review_bulk_items(data)


@router.post("/bulk-create", response_model=IntakeCreateResponse, status_code=201)
def bulk_create_endpoint(
    data: BulkCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Bulk-create user-approved CSV items in dependency order."""
    return service.create_from_bulk(db, data, current_user.id)


@router.get("/models")
async def list_ollama_models(
    current_user: User = Depends(get_current_user),
):
    """List available Ollama models."""
    import httpx
    from app.config import settings

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(f"{settings.OLLAMA_URL}/api/tags")
            response.raise_for_status()
            return response.json()
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Cannot reach Ollama: {str(e)}")
