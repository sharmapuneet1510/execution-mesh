# backend/tests/test_ai_intake.py
import json
import uuid
import pytest
from pydantic import ValidationError
from unittest.mock import AsyncMock, patch, MagicMock
from app.ai.schemas import IntakeRequest, IntakeItem, IntakeAnalyseResponse, IntakeCreateRequest


def test_intake_request_requires_project_and_requirements():
    with pytest.raises(ValidationError):
        IntakeRequest(requirements="some text")  # missing project_id


def test_intake_request_valid():
    req = IntakeRequest(
        project_id=uuid.uuid4(),
        requirements="Build a login system",
        assignee_ids=[uuid.uuid4()],
    )
    assert req.requirements == "Build a login system"
    assert len(req.assignee_ids) == 1


def test_intake_item_defaults():
    item = IntakeItem(
        temp_id=1,
        type="story",
        title="User login",
        description="Allow users to log in",
        priority="high",
        confidence=8,
    )
    assert item.parent_temp_id is None
    assert item.suggested_assignee_index is None


def test_intake_create_request_valid():
    req = IntakeCreateRequest(
        project_id=uuid.uuid4(),
        items=[
            {
                "temp_id": 1,
                "parent_temp_id": None,
                "type": "epic",
                "title": "Auth Epic",
                "description": "Authentication",
                "priority": "high",
                "assignee_id": None,
            }
        ],
    )
    assert len(req.items) == 1
    assert req.items[0].type == "epic"


def test_intake_request_rejects_short_requirements():
    with pytest.raises(ValidationError):
        IntakeRequest(project_id=uuid.uuid4(), requirements="short")


def test_intake_item_confidence_bounds():
    with pytest.raises(ValidationError):
        IntakeItem(temp_id=1, type="story", title="x", priority="high", confidence=0)
    with pytest.raises(ValidationError):
        IntakeItem(temp_id=1, type="story", title="x", priority="high", confidence=11)


def test_select_best_model_picks_first_preferred():
    available = ["qwen2.5-coder:14b", "llama3.3:70b", "mistral"]
    from app.ai.service import select_best_model
    result = select_best_model(available)
    assert result == "qwen2.5-coder:14b"


def test_select_best_model_falls_back_when_none_preferred():
    available = ["mistral:7b", "phi3"]
    from app.ai.service import select_best_model
    result = select_best_model(available)
    assert result == "mistral:7b"


def test_select_best_model_empty_raises():
    from app.ai.service import select_best_model
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as exc:
        select_best_model([])
    assert exc.value.status_code == 503


@pytest.mark.asyncio
async def test_fetch_available_models_returns_list():
    mock_response = MagicMock()
    mock_response.json.return_value = {
        "models": [{"name": "qwen2.5-coder:14b"}, {"name": "mistral:7b"}]
    }
    mock_response.raise_for_status = MagicMock()

    with patch("app.ai.service.httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.get = AsyncMock(return_value=mock_response)
        from app.ai.service import fetch_available_models
        result = await fetch_available_models()
    assert "qwen2.5-coder:14b" in result


@pytest.mark.asyncio
async def test_analyse_requirements_returns_structured_response():
    import uuid
    from app.ai.schemas import IntakeRequest

    ollama_json = {
        "summary": "1 epic, 2 stories",
        "items": [
            {
                "temp_id": 1,
                "parent_temp_id": None,
                "type": "epic",
                "title": "Auth System",
                "description": "Handle auth",
                "priority": "high",
                "confidence": 9,
                "suggested_assignee_index": 0,
            },
            {
                "temp_id": 2,
                "parent_temp_id": 1,
                "type": "story",
                "title": "Login Page",
                "description": "User login",
                "priority": "high",
                "confidence": 8,
                "suggested_assignee_index": None,
            },
        ],
    }

    assignee_id = uuid.uuid4()
    request = IntakeRequest(
        project_id=uuid.uuid4(),
        requirements="Build an auth system with login",
        assignee_ids=[assignee_id],
    )

    mock_user = MagicMock()
    mock_user.id = assignee_id
    mock_user.full_name = "Alice"
    mock_user.email = "alice@test.com"
    mock_users = [mock_user]

    with patch("app.ai.service.fetch_available_models", new_callable=AsyncMock) as mock_models, \
         patch("app.ai.service.call_ollama", new_callable=AsyncMock) as mock_ollama:
        mock_models.return_value = ["qwen2.5-coder:14b"]
        mock_ollama.return_value = json.dumps(ollama_json)

        from app.ai.service import analyse_requirements
        result = await analyse_requirements(request, mock_users)

    assert result.model_used == "qwen2.5-coder:14b"
    assert result.summary == "1 epic, 2 stories"
    assert len(result.items) == 2
    assert result.items[0].assignee is not None
    assert result.items[0].assignee.email == "alice@test.com"
    assert result.items[1].assignee is None


import uuid as uuid_mod


def test_create_from_intake_epics_first():
    """Epics must be created before stories."""
    from app.ai.schemas import IntakeCreateRequest, IntakeCreateItem
    from app.ai.service import create_from_intake
    from unittest.mock import patch, MagicMock

    project_id = uuid_mod.uuid4()
    actor_id = uuid_mod.uuid4()
    request = IntakeCreateRequest(
        project_id=project_id,
        items=[
            IntakeCreateItem(temp_id=2, parent_temp_id=1, type="story",
                             title="Login Story", description="desc", priority="high"),
            IntakeCreateItem(temp_id=1, parent_temp_id=None, type="epic",
                             title="Auth Epic", description="desc", priority="high"),
        ],
    )

    with patch("app.ai.service.epics_service") as mock_epic_svc, \
         patch("app.ai.service.stories_service") as mock_story_svc, \
         patch("app.ai.service.tasks_service") as mock_task_svc, \
         patch("app.ai.service.bugs_service") as mock_bug_svc:

        mock_epic = MagicMock()
        mock_epic.id = uuid_mod.uuid4()
        mock_epic_svc.create_epic.return_value = mock_epic

        mock_story = MagicMock()
        mock_story.id = uuid_mod.uuid4()
        mock_story_svc.create_story.return_value = mock_story

        db = MagicMock()
        result = create_from_intake(db, request, actor_id)

    mock_epic_svc.create_epic.assert_called_once()
    mock_story_svc.create_story.assert_called_once()
    assert len(result.created) == 2


def test_create_from_intake_story_links_to_epic():
    """Story's epic_id must be set to the created epic's real id."""
    from app.ai.schemas import IntakeCreateRequest, IntakeCreateItem
    from app.ai.service import create_from_intake
    from unittest.mock import patch, MagicMock

    project_id = uuid_mod.uuid4()
    actor_id = uuid_mod.uuid4()
    epic_real_id = uuid_mod.uuid4()

    request = IntakeCreateRequest(
        project_id=project_id,
        items=[
            IntakeCreateItem(temp_id=1, parent_temp_id=None, type="epic",
                             title="Auth Epic", description="d", priority="high"),
            IntakeCreateItem(temp_id=2, parent_temp_id=1, type="story",
                             title="Login", description="d", priority="medium"),
        ],
    )

    with patch("app.ai.service.epics_service") as mock_epic_svc, \
         patch("app.ai.service.stories_service") as mock_story_svc, \
         patch("app.ai.service.tasks_service"), \
         patch("app.ai.service.bugs_service"):

        mock_epic = MagicMock()
        mock_epic.id = epic_real_id
        mock_epic_svc.create_epic.return_value = mock_epic

        mock_story = MagicMock()
        mock_story.id = uuid_mod.uuid4()
        mock_story_svc.create_story.return_value = mock_story

        db = MagicMock()
        create_from_intake(db, request, actor_id)

    call_args = mock_story_svc.create_story.call_args
    story_data = call_args[0][1]  # second positional arg is StoryCreate
    assert story_data.epic_id == epic_real_id
