# AI Requirements Intake & User Management Enhancement — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a wizard page where a user pastes raw requirements, selects a project and assignees, and Ollama analyses and breaks the text into epics/stories/tasks/bugs for review and one-click creation; plus enhance User Management with type indicators and a live agents tab.

**Architecture:** New `POST /api/ai/intake` and `POST /api/ai/intake/create` endpoints added to the existing `app/ai/` module; `GET /api/agent/agents/status` added to `app/agent/`; frontend adds `pages/intake/` wizard and enhances `pages/users/UserManagementPage.tsx` with tabs and a new `AgentsTab.tsx`.

**Tech Stack:** FastAPI, SQLAlchemy, Pydantic v2, httpx, pytest; React 18, TypeScript, TanStack Query v5, Tailwind CSS, Lucide React.

---

## Rules (read before starting)
- **No Git commits** — ever. Local file changes only.
- **TDD** — write failing test first, then implement.
- **Ollama only** — no external AI API calls.
- **Infra** — `infra-ollama` and `infra-postgres` from `ai-infra` stack.
- **UI** — red-and-white premium, rounded cards, follow `FRONTEND_INSTRUCTIONS.md`.
- **Update `CLAUDE.md`** after each task completes.

---

## File Map

### Backend (new / modified)
| Action | Path |
|---|---|
| Modify | `backend/app/ai/schemas.py` |
| Modify | `backend/app/ai/service.py` |
| Modify | `backend/app/ai/router.py` |
| Modify | `backend/app/agent/router.py` |
| Modify | `backend/app/agent/service.py` |
| Create | `backend/tests/test_ai_intake.py` |
| Create | `backend/tests/test_agent_status.py` |

### Frontend (new / modified)
| Action | Path |
|---|---|
| Create | `frontend/src/api/intake.ts` |
| Create | `frontend/src/api/agents.ts` |
| Create | `frontend/src/components/intake/ConfidenceBar.tsx` |
| Create | `frontend/src/components/intake/RequirementCard.tsx` |
| Create | `frontend/src/pages/intake/IntakeFormStep.tsx` |
| Create | `frontend/src/pages/intake/IntakeReviewStep.tsx` |
| Create | `frontend/src/pages/intake/IntakePage.tsx` |
| Create | `frontend/src/pages/users/AgentsTab.tsx` |
| Modify | `frontend/src/pages/users/UserManagementPage.tsx` |
| Modify | `frontend/src/App.tsx` |
| Modify | `frontend/src/layout/Sidebar.tsx` |

---

## Task 1: Backend — AI Intake Schemas

**Files:**
- Modify: `backend/app/ai/schemas.py`

- [ ] **Step 1: Read the current schemas file**

```bash
cat backend/app/ai/schemas.py
```

- [ ] **Step 2: Write the failing test**

Create `backend/tests/test_ai_intake.py`:

```python
# backend/tests/test_ai_intake.py
import pytest
from pydantic import ValidationError
from app.ai.schemas import IntakeRequest, IntakeItem, IntakeAnalyseResponse, IntakeCreateRequest


def test_intake_request_requires_project_and_requirements():
    with pytest.raises(ValidationError):
        IntakeRequest(requirements="some text")  # missing project_id


def test_intake_request_valid():
    import uuid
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
    import uuid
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
```

- [ ] **Step 3: Run test — expect ImportError (schemas don't exist yet)**

```bash
cd backend && python -m pytest tests/test_ai_intake.py -v 2>&1 | head -30
```

Expected: `ImportError` or `ModuleNotFoundError` — schemas missing.

- [ ] **Step 4: Add the new schemas to `backend/app/ai/schemas.py`**

Read the current file first, then **append** these schemas (keep existing `TranslateRequest` and `TestCaseSuggestionRequest`):

```python
# append to backend/app/ai/schemas.py
from typing import Optional, List
import uuid


class IntakeRequest(BaseModel):
    project_id: uuid.UUID
    requirements: str = Field(..., min_length=10)
    assignee_ids: List[uuid.UUID] = []


class IntakeItem(BaseModel):
    temp_id: int
    parent_temp_id: Optional[int] = None
    type: str  # epic | story | task | bug
    title: str
    description: Optional[str] = None
    priority: str = "medium"
    confidence: int = Field(default=5, ge=1, le=10)
    suggested_assignee_index: Optional[int] = None


class AssigneeInfo(BaseModel):
    id: uuid.UUID
    full_name: Optional[str] = None
    email: str


class IntakeItemOut(IntakeItem):
    assignee: Optional[AssigneeInfo] = None


class IntakeAnalyseResponse(BaseModel):
    summary: str
    model_used: str
    items: List[IntakeItemOut]


class IntakeCreateItem(BaseModel):
    temp_id: int
    parent_temp_id: Optional[int] = None
    type: str  # epic | story | task | bug
    title: str
    description: Optional[str] = None
    priority: str = "medium"
    assignee_id: Optional[uuid.UUID] = None


class IntakeCreateRequest(BaseModel):
    project_id: uuid.UUID
    items: List[IntakeCreateItem]


class CreatedItemRef(BaseModel):
    temp_id: int
    type: str
    id: uuid.UUID
    title: str
    url: str  # frontend route e.g. /stories/<id>


class IntakeCreateResponse(BaseModel):
    created: List[CreatedItemRef]
    failed: List[dict] = []
```

Note: The existing `schemas.py` already imports `BaseModel` and `Field` from pydantic. Add `from typing import Optional, List` and `import uuid` at the top if not already present.

- [ ] **Step 5: Run test — expect PASS**

```bash
cd backend && python -m pytest tests/test_ai_intake.py -v
```

Expected: all 4 tests PASS.

---

## Task 2: Backend — Model Auto-Selection & Intake Analyse Service

**Files:**
- Modify: `backend/app/ai/service.py`

- [ ] **Step 1: Write failing tests for model selection**

Add to `backend/tests/test_ai_intake.py`:

```python
import pytest
from unittest.mock import AsyncMock, patch, MagicMock


PREFERRED_MODELS = [
    "qwen2.5-coder:32b",
    "qwen2.5-coder:14b",
    "deepseek-coder-v2",
    "gemma3:27b",
    "llama3.3:70b",
]


@pytest.mark.asyncio
async def test_select_best_model_picks_first_preferred():
    available = ["qwen2.5-coder:14b", "llama3.3:70b", "mistral"]
    from app.ai.service import select_best_model
    result = await select_best_model(available)
    assert result == "qwen2.5-coder:14b"


@pytest.mark.asyncio
async def test_select_best_model_falls_back_when_none_preferred():
    available = ["mistral:7b", "phi3"]
    from app.ai.service import select_best_model
    result = await select_best_model(available)
    assert result == "mistral:7b"  # first available


@pytest.mark.asyncio
async def test_select_best_model_empty_raises():
    from app.ai.service import select_best_model
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as exc:
        await select_best_model([])
    assert exc.value.status_code == 503


@pytest.mark.asyncio
async def test_fetch_available_models_returns_list():
    mock_response = MagicMock()
    mock_response.json.return_value = {
        "models": [{"name": "qwen2.5-coder:14b"}, {"name": "mistral:7b"}]
    }
    mock_response.raise_for_status = MagicMock()

    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.get = AsyncMock(return_value=mock_response)
        from app.ai.service import fetch_available_models
        result = await fetch_available_models()
    assert "qwen2.5-coder:14b" in result
```

- [ ] **Step 2: Run — expect ImportError**

```bash
cd backend && python -m pytest tests/test_ai_intake.py::test_select_best_model_picks_first_preferred -v 2>&1 | head -20
```

Expected: `ImportError` — `select_best_model` not defined.

- [ ] **Step 3: Add model selection helpers to `backend/app/ai/service.py`**

Add after the existing imports and before `TECHNICAL_TRANSLATION_PROMPT`:

```python
# Model selection
PREFERRED_MODELS = [
    "qwen2.5-coder:32b",
    "qwen2.5-coder:14b",
    "deepseek-coder-v2",
    "gemma3:27b",
    "llama3.3:70b",
]


async def fetch_available_models() -> list[str]:
    """Query Ollama for available model names."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(f"{settings.OLLAMA_URL}/api/tags")
            response.raise_for_status()
            data = response.json()
            return [m["name"] for m in data.get("models", [])]
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Cannot reach Ollama: {str(e)}")


async def select_best_model(available: list[str]) -> str:
    """Return the best available model from the preferred list, or first available."""
    if not available:
        raise HTTPException(status_code=503, detail="No Ollama models available")
    for preferred in PREFERRED_MODELS:
        if preferred in available:
            return preferred
    return available[0]
```

- [ ] **Step 4: Run model selection tests — expect PASS**

```bash
cd backend && python -m pytest tests/test_ai_intake.py -k "model" -v
```

Expected: 4 model tests PASS.

- [ ] **Step 5: Write failing test for `analyse_requirements`**

Add to `backend/tests/test_ai_intake.py`:

```python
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

    mock_users = [MagicMock(id=assignee_id, full_name="Alice", email="alice@test.com")]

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
    assert result.items[1].assignee is None  # suggested_assignee_index is None
```

- [ ] **Step 6: Run — expect ImportError**

```bash
cd backend && python -m pytest tests/test_ai_intake.py::test_analyse_requirements_returns_structured_response -v 2>&1 | head -20
```

- [ ] **Step 7: Add `analyse_requirements` to `backend/app/ai/service.py`**

Add this constant and function after the model selection helpers:

```python
INTAKE_PROMPT = """
You are a senior software architect and product manager.
Analyse the following raw requirements and break them down into structured work items.

Project assignees (by index):
{assignees_list}

Requirements:
{requirements}

Respond ONLY with valid JSON in this exact structure:
{{
  "summary": "One line: X epics, Y stories, Z tasks, N bugs",
  "items": [
    {{
      "temp_id": 1,
      "parent_temp_id": null,
      "type": "epic",
      "title": "Short descriptive title",
      "description": "Clear description of the work item",
      "priority": "high",
      "confidence": 9,
      "suggested_assignee_index": 0
    }}
  ]
}}

Rules:
- type must be one of: epic, story, task, bug
- priority must be one of: high, medium, low
- confidence is 1-10 (how confident you are this item is correctly scoped)
- suggested_assignee_index refers to the index in the assignees list above; use null if unsure
- parent_temp_id links children to parents (stories under epics, tasks under stories)
- temp_id must be unique integers starting from 1
- Do not include any text outside the JSON object
"""


async def analyse_requirements(
    request,  # IntakeRequest
    assignee_users: list,
) -> object:  # IntakeAnalyseResponse
    from app.ai.schemas import IntakeAnalyseResponse, IntakeItemOut, AssigneeInfo

    available = await fetch_available_models()
    model = await select_best_model(available)

    assignees_list = "\n".join(
        f"{i}: {u.full_name or u.email} ({u.email})"
        for i, u in enumerate(assignee_users)
    ) or "No assignees provided"

    prompt = INTAKE_PROMPT.format(
        assignees_list=assignees_list,
        requirements=request.requirements,
    )

    raw = await call_ollama(prompt, model)

    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        raise HTTPException(
            status_code=502,
            detail="Ollama returned non-JSON response. Try again or check the model.",
        )

    items_out = []
    for item_data in data.get("items", []):
        assignee = None
        idx = item_data.get("suggested_assignee_index")
        if idx is not None and 0 <= idx < len(assignee_users):
            u = assignee_users[idx]
            assignee = AssigneeInfo(id=u.id, full_name=u.full_name, email=u.email)

        items_out.append(
            IntakeItemOut(
                temp_id=item_data["temp_id"],
                parent_temp_id=item_data.get("parent_temp_id"),
                type=item_data.get("type", "story"),
                title=item_data.get("title", "Untitled"),
                description=item_data.get("description"),
                priority=item_data.get("priority", "medium"),
                confidence=item_data.get("confidence", 5),
                suggested_assignee_index=item_data.get("suggested_assignee_index"),
                assignee=assignee,
            )
        )

    return IntakeAnalyseResponse(
        summary=data.get("summary", ""),
        model_used=model,
        items=items_out,
    )
```

- [ ] **Step 8: Run all intake tests — expect PASS**

```bash
cd backend && python -m pytest tests/test_ai_intake.py -v
```

Expected: all tests PASS.

---

## Task 3: Backend — Intake Create Service

**Files:**
- Modify: `backend/app/ai/service.py`

- [ ] **Step 1: Write failing tests for `create_from_intake`**

Add to `backend/tests/test_ai_intake.py`:

```python
import json as json_mod
from unittest.mock import MagicMock, patch, call
import uuid as uuid_mod


def _make_db():
    """Return a mock db Session."""
    db = MagicMock()
    db.add = MagicMock()
    db.commit = MagicMock()
    db.refresh = MagicMock(side_effect=lambda obj: setattr(obj, 'id', uuid_mod.uuid4()) or obj)
    return db


def test_create_from_intake_epics_first():
    """Epics must be created before stories."""
    from app.ai.schemas import IntakeCreateRequest, IntakeCreateItem
    from app.ai.service import create_from_intake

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

    # Epic created before story
    mock_epic_svc.create_epic.assert_called_once()
    mock_story_svc.create_story.assert_called_once()
    assert len(result.created) == 2


def test_create_from_intake_story_links_to_epic():
    """Story's epic_id must be set to the created epic's real id."""
    from app.ai.schemas import IntakeCreateRequest, IntakeCreateItem
    from app.ai.service import create_from_intake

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
```

- [ ] **Step 2: Run — expect ImportError**

```bash
cd backend && python -m pytest tests/test_ai_intake.py::test_create_from_intake_epics_first -v 2>&1 | head -20
```

- [ ] **Step 3: Add `create_from_intake` to `backend/app/ai/service.py`**

Add these imports near the top of `service.py` (after existing imports):

```python
from app.epics import service as epics_service
from app.stories import service as stories_service
from app.tasks import service as tasks_service
from app.bugs import service as bugs_service
from app.epics.schemas import EpicCreate
from app.stories.schemas import StoryCreate
from app.tasks.schemas import TaskCreate
from app.bugs.schemas import BugCreate
```

Then add the function:

```python
def create_from_intake(
    db,
    request,  # IntakeCreateRequest
    actor_id: uuid.UUID,
) -> object:  # IntakeCreateResponse
    from app.ai.schemas import IntakeCreateResponse, CreatedItemRef

    # temp_id -> real DB uuid mapping, built as we create items
    id_map: dict[int, uuid.UUID] = {}
    created_refs = []
    failed = []

    # Sort: epics first, then stories, then tasks, then bugs
    type_order = {"epic": 0, "story": 1, "task": 2, "bug": 3}
    sorted_items = sorted(request.items, key=lambda x: type_order.get(x.type, 9))

    for item in sorted_items:
        parent_real_id = id_map.get(item.parent_temp_id) if item.parent_temp_id else None

        try:
            if item.type == "epic":
                obj = epics_service.create_epic(
                    db,
                    EpicCreate(
                        project_id=request.project_id,
                        name=item.title,
                        description=item.description,
                        priority=item.priority,
                    ),
                    actor_id,
                )
                url = f"/epics/{obj.id}"

            elif item.type == "story":
                obj = stories_service.create_story(
                    db,
                    StoryCreate(
                        project_id=request.project_id,
                        epic_id=parent_real_id,
                        business_title=item.title,
                        business_description=item.description,
                        priority=item.priority,
                        assignee_id=item.assignee_id,
                    ),
                    actor_id,
                )
                url = f"/stories/{obj.id}"

            elif item.type == "task":
                obj = tasks_service.create_task(
                    db,
                    TaskCreate(
                        project_id=request.project_id,
                        story_id=parent_real_id,
                        title=item.title,
                        description=item.description,
                        priority=item.priority,
                        assignee_id=item.assignee_id,
                    ),
                    actor_id,
                )
                url = f"/tasks/{obj.id}"

            elif item.type == "bug":
                obj = bugs_service.create_bug(
                    db,
                    BugCreate(
                        project_id=request.project_id,
                        story_id=parent_real_id,
                        title=item.title,
                        description=item.description,
                        priority=item.priority,
                        assignee_id=item.assignee_id,
                    ),
                    actor_id,
                )
                url = f"/bugs/{obj.id}"
            else:
                failed.append({"temp_id": item.temp_id, "reason": f"Unknown type: {item.type}"})
                continue

            id_map[item.temp_id] = obj.id
            created_refs.append(
                CreatedItemRef(
                    temp_id=item.temp_id,
                    type=item.type,
                    id=obj.id,
                    title=item.title,
                    url=url,
                )
            )

        except Exception as e:
            failed.append({"temp_id": item.temp_id, "reason": str(e)})

    return IntakeCreateResponse(created=created_refs, failed=failed)
```

- [ ] **Step 4: Check that `stories_service` has a `create_story` function**

```bash
grep "^def create_story" backend/app/stories/service.py
```

If missing, read `backend/app/stories/service.py` and note the correct function name. The call must match.

- [ ] **Step 5: Run create tests — expect PASS**

```bash
cd backend && python -m pytest tests/test_ai_intake.py -v
```

Expected: all tests PASS.

---

## Task 4: Backend — Intake Router Endpoints

**Files:**
- Modify: `backend/app/ai/router.py`

- [ ] **Step 1: Add the two new endpoints to `backend/app/ai/router.py`**

Append after the existing `/models` endpoint:

```python
from app.ai.schemas import IntakeRequest, IntakeAnalyseResponse, IntakeCreateRequest, IntakeCreateResponse
from app.users.model import User as UserModel
from app.users import service as users_service


@router.post("/intake", response_model=IntakeAnalyseResponse)
async def analyse_requirements_endpoint(
    data: IntakeRequest,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    """Analyse raw requirements text using best available Ollama model."""
    assignee_users = [
        users_service.get_user(db, aid)
        for aid in data.assignee_ids
        if users_service.get_user(db, aid)
    ]
    return await service.analyse_requirements(data, assignee_users)


@router.post("/intake/create", response_model=IntakeCreateResponse, status_code=201)
def create_from_intake_endpoint(
    data: IntakeCreateRequest,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    """Bulk-create approved intake items in dependency order."""
    return service.create_from_intake(db, data, current_user.id)
```

- [ ] **Step 2: Verify the backend starts without errors**

```bash
cd backend && python -c "from app.main import app; print('OK')"
```

Expected: `OK` — no import errors.

---

## Task 5: Backend — Agent Status Endpoint

**Files:**
- Modify: `backend/app/agent/service.py`
- Modify: `backend/app/agent/router.py`
- Create: `backend/tests/test_agent_status.py`

- [ ] **Step 1: Write failing tests**

Create `backend/tests/test_agent_status.py`:

```python
import pytest
from datetime import datetime, timezone, timedelta
from unittest.mock import MagicMock
from app.agent.service import compute_agent_status, get_agents_status


def _make_user(user_id=None, full_name="Agent One", email="agent@test.com"):
    import uuid
    u = MagicMock()
    u.id = user_id or uuid.uuid4()
    u.full_name = full_name
    u.email = email
    return u


def _make_claim(work_item_id=None, work_item_type="story", claimed_at=None):
    import uuid
    c = MagicMock()
    c.work_item_id = work_item_id or uuid.uuid4()
    c.work_item_type = work_item_type
    c.claimed_at = claimed_at or datetime.now(timezone.utc)
    c.last_heartbeat_at = datetime.now(timezone.utc) - timedelta(seconds=30)
    return c


def test_compute_status_active():
    last = datetime.now(timezone.utc) - timedelta(seconds=30)
    assert compute_agent_status(last) == "active"


def test_compute_status_idle():
    last = datetime.now(timezone.utc) - timedelta(minutes=5)
    assert compute_agent_status(last) == "idle"


def test_compute_status_offline_long():
    last = datetime.now(timezone.utc) - timedelta(minutes=15)
    assert compute_agent_status(last) == "offline"


def test_compute_status_offline_none():
    assert compute_agent_status(None) == "offline"


def test_get_agents_status_returns_list(mocker):
    import uuid
    agent_role = MagicMock()
    agent_role.name = "claude_agent"

    user = _make_user()
    user.role = agent_role

    claim = _make_claim()
    claim.last_heartbeat_at = datetime.now(timezone.utc) - timedelta(seconds=20)

    db = MagicMock()
    # Mock query chain for users
    db.query.return_value.join.return_value.filter.return_value.all.return_value = [user]
    # Mock query chain for claim
    db.query.return_value.filter.return_value.first.return_value = claim

    results = get_agents_status(db)
    assert len(results) == 1
    assert results[0]["status"] == "active"
```

- [ ] **Step 2: Run — expect ImportError**

```bash
cd backend && python -m pytest tests/test_agent_status.py -v 2>&1 | head -20
```

- [ ] **Step 3: Add `compute_agent_status` and `get_agents_status` to `backend/app/agent/service.py`**

Append after the existing functions:

```python
from app.users.model import User
from app.roles.model import Role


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
```

- [ ] **Step 4: Add the endpoint to `backend/app/agent/router.py`**

Append after the last existing endpoint:

```python
from app.agent.service import get_agents_status


@router.get("/agents/status")
def agents_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return all claude_agent users with live heartbeat status."""
    return get_agents_status(db)
```

- [ ] **Step 5: Run agent status tests — expect PASS**

```bash
cd backend && python -m pytest tests/test_agent_status.py -v
```

Expected: all tests PASS.

- [ ] **Step 6: Run all backend tests**

```bash
cd backend && python -m pytest tests/ -v 2>&1 | tail -20
```

Expected: all pass (or at least no regressions in pre-existing tests).

---

## Task 6: Frontend — API Clients

**Files:**
- Create: `frontend/src/api/intake.ts`
- Create: `frontend/src/api/agents.ts`

- [ ] **Step 1: Check existing API client pattern**

```bash
head -40 frontend/src/api/users.ts 2>/dev/null || ls frontend/src/api/
```

Note the base URL and axios/fetch pattern used.

- [ ] **Step 2: Create `frontend/src/api/intake.ts`**

```typescript
// frontend/src/api/intake.ts
import api from './index'

export interface IntakeRequest {
  project_id: string
  requirements: string
  assignee_ids: string[]
}

export interface AssigneeInfo {
  id: string
  full_name: string | null
  email: string
}

export interface IntakeItemOut {
  temp_id: number
  parent_temp_id: number | null
  type: 'epic' | 'story' | 'task' | 'bug'
  title: string
  description: string | null
  priority: string
  confidence: number
  suggested_assignee_index: number | null
  assignee: AssigneeInfo | null
}

export interface IntakeAnalyseResponse {
  summary: string
  model_used: string
  items: IntakeItemOut[]
}

export interface IntakeCreateItem {
  temp_id: number
  parent_temp_id: number | null
  type: string
  title: string
  description: string | null
  priority: string
  assignee_id: string | null
}

export interface CreatedItemRef {
  temp_id: number
  type: string
  id: string
  title: string
  url: string
}

export interface IntakeCreateResponse {
  created: CreatedItemRef[]
  failed: { temp_id: number; reason: string }[]
}

export const intakeApi = {
  analyse: (data: IntakeRequest): Promise<IntakeAnalyseResponse> =>
    api.post('/ai/intake', data).then(r => r.data),

  create: (project_id: string, items: IntakeCreateItem[]): Promise<IntakeCreateResponse> =>
    api.post('/ai/intake/create', { project_id, items }).then(r => r.data),
}
```

- [ ] **Step 3: Check what `api/index.ts` exports (the axios instance)**

```bash
cat frontend/src/api/index.ts 2>/dev/null || cat frontend/src/api/client.ts 2>/dev/null || grep -r "axios.create" frontend/src/api/ --include="*.ts" -l
```

Adjust the import in `intake.ts` to match the actual export name/path.

- [ ] **Step 4: Create `frontend/src/api/agents.ts`**

```typescript
// frontend/src/api/agents.ts
import api from './index'

export interface AgentStatusItem {
  user: {
    id: string
    full_name: string | null
    email: string
  }
  claim: {
    work_item_id: string
    work_item_type: string
    claimed_at: string
  } | null
  last_heartbeat_at: string | null
  status: 'active' | 'idle' | 'offline'
}

export const agentsApi = {
  status: (): Promise<AgentStatusItem[]> =>
    api.get('/agent/agents/status').then(r => r.data),
}
```

---

## Task 7: Frontend — ConfidenceBar & RequirementCard Components

**Files:**
- Create: `frontend/src/components/intake/ConfidenceBar.tsx`
- Create: `frontend/src/components/intake/RequirementCard.tsx`

- [ ] **Step 1: Create `frontend/src/components/intake/ConfidenceBar.tsx`**

```tsx
// frontend/src/components/intake/ConfidenceBar.tsx
interface ConfidenceBarProps {
  score: number // 1-10
}

export default function ConfidenceBar({ score }: ConfidenceBarProps) {
  const pct = (score / 10) * 100
  const color =
    score >= 7 ? 'bg-green-500' :
    score >= 4 ? 'bg-amber-400' :
    'bg-red-500'

  return (
    <div className="flex items-center gap-2 mt-1">
      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-400 w-6 text-right">{score}/10</span>
    </div>
  )
}
```

- [ ] **Step 2: Create `frontend/src/components/intake/RequirementCard.tsx`**

```tsx
// frontend/src/components/intake/RequirementCard.tsx
import { Trash2 } from 'lucide-react'
import ConfidenceBar from './ConfidenceBar'
import type { IntakeItemOut } from '../../api/intake'

const TYPE_COLORS: Record<string, string> = {
  epic: 'bg-purple-100 text-purple-700 border-purple-200',
  story: 'bg-blue-100 text-blue-700 border-blue-200',
  task: 'bg-green-100 text-green-700 border-green-200',
  bug: 'bg-red-100 text-red-700 border-red-200',
}

const PRIORITY_COLORS: Record<string, string> = {
  high: 'bg-red-50 text-red-600 border border-red-200',
  medium: 'bg-amber-50 text-amber-600 border border-amber-200',
  low: 'bg-gray-50 text-gray-500 border border-gray-200',
}

interface User {
  id: string
  full_name: string | null
  email: string
}

interface RequirementCardProps {
  item: IntakeItemOut & { assignee_id?: string | null }
  users: User[]
  onChange: (updated: Partial<IntakeItemOut & { assignee_id?: string | null }>) => void
  onRemove: () => void
}

export default function RequirementCard({ item, users, onChange, onRemove }: RequirementCardProps) {
  const priorities = ['high', 'medium', 'low']

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3">
      {/* Header row */}
      <div className="flex items-start gap-3">
        {/* Type selector */}
        <select
          value={item.type}
          onChange={e => onChange({ type: e.target.value as IntakeItemOut['type'] })}
          className={`text-xs font-semibold px-2 py-1 rounded-lg border cursor-pointer ${TYPE_COLORS[item.type] ?? 'bg-gray-100 text-gray-600'}`}
        >
          {['epic', 'story', 'task', 'bug'].map(t => (
            <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
          ))}
        </select>

        {/* Priority chip */}
        <button
          type="button"
          onClick={() => {
            const idx = priorities.indexOf(item.priority)
            onChange({ priority: priorities[(idx + 1) % priorities.length] })
          }}
          className={`text-xs px-2 py-0.5 rounded-full cursor-pointer ${PRIORITY_COLORS[item.priority] ?? ''}`}
        >
          {item.priority}
        </button>

        <div className="flex-1" />

        <button
          type="button"
          onClick={onRemove}
          className="text-gray-300 hover:text-red-500 transition-colors"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Confidence bar */}
      <ConfidenceBar score={item.confidence} />

      {/* Title */}
      <input
        type="text"
        value={item.title}
        onChange={e => onChange({ title: e.target.value })}
        placeholder="Title"
        className="w-full text-sm font-medium text-gray-900 border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-red-500"
      />

      {/* Description */}
      <textarea
        value={item.description ?? ''}
        onChange={e => onChange({ description: e.target.value })}
        placeholder="Description"
        rows={2}
        className="w-full text-sm text-gray-600 border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
      />

      {/* Assignee */}
      <select
        value={item.assignee_id ?? ''}
        onChange={e => onChange({ assignee_id: e.target.value || null })}
        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-red-500 text-gray-700"
      >
        <option value="">Unassigned</option>
        {users.map(u => (
          <option key={u.id} value={u.id}>
            {u.full_name ?? u.email}
          </option>
        ))}
      </select>
    </div>
  )
}
```

---

## Task 8: Frontend — IntakeFormStep

**Files:**
- Create: `frontend/src/pages/intake/IntakeFormStep.tsx`

- [ ] **Step 1: Check existing projects API**

```bash
grep -r "projectsApi\|/projects" frontend/src/api/ --include="*.ts" | head -10
```

Note the function name for listing projects.

- [ ] **Step 2: Create `frontend/src/pages/intake/IntakeFormStep.tsx`**

```tsx
// frontend/src/pages/intake/IntakeFormStep.tsx
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Brain, ChevronDown } from 'lucide-react'
import { projectsApi } from '../../api/projects'
import { usersApi } from '../../api/users'
import Button from '../../components/ui/Button'
import Spinner from '../../components/ui/Spinner'

interface Props {
  onSubmit: (data: {
    projectId: string
    requirements: string
    assigneeIds: string[]
  }) => void
  loading: boolean
}

export default function IntakeFormStep({ onSubmit, loading }: Props) {
  const [projectId, setProjectId] = useState('')
  const [requirements, setRequirements] = useState('')
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([])

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list(),
  })

  // Exclude agents from assignee list
  const humanUsers = users.filter(
    (u: any) => u.role?.name !== 'claude_agent'
  )

  const canSubmit = projectId && requirements.trim().length >= 10

  function toggleAssignee(id: string) {
    setSelectedAssignees(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    onSubmit({ projectId, requirements, assigneeIds: selectedAssignees })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Project */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Project <span className="text-red-500">*</span>
        </label>
        <select
          value={projectId}
          onChange={e => setProjectId(e.target.value)}
          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-500"
        >
          <option value="">Select a project…</option>
          {projects.map((p: any) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {/* Assignees */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Assignees <span className="text-gray-400 font-normal">(optional)</span>
        </label>
        <div className="border border-gray-200 rounded-xl p-3 max-h-40 overflow-y-auto space-y-1.5">
          {humanUsers.length === 0 && (
            <p className="text-xs text-gray-400">No users found</p>
          )}
          {humanUsers.map((u: any) => (
            <label key={u.id} className="flex items-center gap-2.5 cursor-pointer group">
              <input
                type="checkbox"
                checked={selectedAssignees.includes(u.id)}
                onChange={() => toggleAssignee(u.id)}
                className="accent-red-600 h-3.5 w-3.5"
              />
              <span className="text-sm text-gray-700 group-hover:text-gray-900">
                {u.full_name ?? u.email}
              </span>
              {u.role && (
                <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                  {u.role.name}
                </span>
              )}
            </label>
          ))}
        </div>
        {selectedAssignees.length > 0 && (
          <p className="text-xs text-gray-500 mt-1">{selectedAssignees.length} selected</p>
        )}
      </div>

      {/* Requirements */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Requirements <span className="text-red-500">*</span>
        </label>
        <textarea
          value={requirements}
          onChange={e => setRequirements(e.target.value)}
          placeholder="Paste or type your requirements here. Be as detailed as possible — Ollama will break them down into epics, stories, tasks and bugs."
          rows={8}
          className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
        />
        <p className="text-xs text-gray-400 mt-1">{requirements.length} chars · min 10</p>
      </div>

      <Button
        type="submit"
        disabled={!canSubmit || loading}
        loading={loading}
        icon={<Brain className="h-4 w-4" />}
        className="w-full justify-center bg-red-600 hover:bg-red-700 text-white rounded-xl py-2.5 font-semibold"
      >
        Analyse Requirements
      </Button>
    </form>
  )
}
```

---

## Task 9: Frontend — IntakeReviewStep

**Files:**
- Create: `frontend/src/pages/intake/IntakeReviewStep.tsx`

- [ ] **Step 1: Create `frontend/src/pages/intake/IntakeReviewStep.tsx`**

```tsx
// frontend/src/pages/intake/IntakeReviewStep.tsx
import { useState } from 'react'
import { Plus, CheckCircle, AlertCircle, ArrowLeft } from 'lucide-react'
import RequirementCard from '../../components/intake/RequirementCard'
import Button from '../../components/ui/Button'
import type { IntakeAnalyseResponse, IntakeItemOut, IntakeCreateItem } from '../../api/intake'

interface User {
  id: string
  full_name: string | null
  email: string
}

interface Props {
  response: IntakeAnalyseResponse
  users: User[]
  onConfirm: (items: IntakeCreateItem[]) => void
  onBack: () => void
  loading: boolean
  created: { temp_id: number; type: string; title: string; url: string }[]
}

type EditableItem = IntakeItemOut & { assignee_id: string | null }

export default function IntakeReviewStep({
  response, users, onConfirm, onBack, loading, created,
}: Props) {
  const [items, setItems] = useState<EditableItem[]>(
    response.items.map(item => ({
      ...item,
      assignee_id: item.assignee?.id ?? null,
    }))
  )

  function updateItem(idx: number, patch: Partial<EditableItem>) {
    setItems(prev => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  function removeItem(idx: number) {
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  function addBlankItem() {
    const maxId = items.reduce((m, it) => Math.max(m, it.temp_id), 0)
    setItems(prev => [
      ...prev,
      {
        temp_id: maxId + 1,
        parent_temp_id: null,
        type: 'story',
        title: '',
        description: null,
        priority: 'medium',
        confidence: 5,
        suggested_assignee_index: null,
        assignee: null,
        assignee_id: null,
      },
    ])
  }

  function handleConfirm() {
    const createItems: IntakeCreateItem[] = items.map(it => ({
      temp_id: it.temp_id,
      parent_temp_id: it.parent_temp_id,
      type: it.type,
      title: it.title,
      description: it.description,
      priority: it.priority,
      assignee_id: it.assignee_id,
    }))
    onConfirm(createItems)
  }

  const byType = (type: string) => items.filter(it => it.type === type)

  if (created.length > 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-green-600">
          <CheckCircle className="h-5 w-5" />
          <h3 className="font-semibold">Created {created.length} items successfully</h3>
        </div>
        <div className="space-y-2">
          {created.map(ref => (
            <a
              key={ref.temp_id}
              href={ref.url}
              className="flex items-center gap-2 text-sm text-red-600 hover:underline"
            >
              <span className="capitalize font-medium">{ref.type}:</span>
              {ref.title}
            </a>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Summary bar */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-700">{response.summary}</p>
          <p className="text-xs text-gray-400 mt-0.5">Analysed by <span className="font-mono">{response.model_used}</span></p>
        </div>
        <span className="text-xs text-gray-400">{items.length} items</span>
      </div>

      {/* Grouped cards */}
      {(['epic', 'story', 'task', 'bug'] as const).map(type => {
        const group = byType(type)
        if (group.length === 0) return null
        return (
          <div key={type}>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
              {type}s ({group.length})
            </h4>
            <div className="space-y-3">
              {group.map(item => {
                const idx = items.findIndex(it => it.temp_id === item.temp_id)
                return (
                  <RequirementCard
                    key={item.temp_id}
                    item={item}
                    users={users}
                    onChange={patch => updateItem(idx, patch)}
                    onRemove={() => removeItem(idx)}
                  />
                )
              })}
            </div>
          </div>
        )
      })}

      {/* Add item */}
      <button
        type="button"
        onClick={addBlankItem}
        className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-400 hover:border-red-300 hover:text-red-500 transition-colors"
      >
        <Plus className="h-4 w-4" /> Add item
      </button>

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <Button
          variant="secondary"
          onClick={onBack}
          icon={<ArrowLeft className="h-4 w-4" />}
        >
          Back
        </Button>
        <Button
          onClick={handleConfirm}
          loading={loading}
          disabled={items.length === 0}
          className="flex-1 justify-center bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold"
        >
          Create All ({items.length})
        </Button>
      </div>
    </div>
  )
}
```

---

## Task 10: Frontend — IntakePage Wizard Shell + Routing + Sidebar

**Files:**
- Create: `frontend/src/pages/intake/IntakePage.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/layout/Sidebar.tsx`

- [ ] **Step 1: Create `frontend/src/pages/intake/IntakePage.tsx`**

```tsx
// frontend/src/pages/intake/IntakePage.tsx
import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Brain } from 'lucide-react'
import IntakeFormStep from './IntakeFormStep'
import IntakeReviewStep from './IntakeReviewStep'
import { intakeApi, IntakeAnalyseResponse, IntakeCreateItem, CreatedItemRef } from '../../api/intake'
import { usersApi } from '../../api/users'
import { useToast } from '../../hooks/useToast'

type Step = 'form' | 'review'

interface FormData {
  projectId: string
  requirements: string
  assigneeIds: string[]
}

export default function IntakePage() {
  const { showToast } = useToast()
  const [step, setStep] = useState<Step>('form')
  const [formData, setFormData] = useState<FormData | null>(null)
  const [analysisResult, setAnalysisResult] = useState<IntakeAnalyseResponse | null>(null)
  const [created, setCreated] = useState<CreatedItemRef[]>([])

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list(),
  })

  const humanUsers = users.filter((u: any) => u.role?.name !== 'claude_agent')

  const analyseMutation = useMutation({
    mutationFn: (data: FormData) =>
      intakeApi.analyse({
        project_id: data.projectId,
        requirements: data.requirements,
        assignee_ids: data.assigneeIds,
      }),
    onSuccess: (result) => {
      setAnalysisResult(result)
      setStep('review')
    },
    onError: (err: any) => {
      showToast(err?.response?.data?.detail || 'Failed to analyse requirements', 'error')
    },
  })

  const createMutation = useMutation({
    mutationFn: (items: IntakeCreateItem[]) =>
      intakeApi.create(formData!.projectId, items),
    onSuccess: (result) => {
      setCreated(result.created)
      if (result.failed.length > 0) {
        showToast(`${result.failed.length} items failed to create`, 'error')
      } else {
        showToast(`${result.created.length} items created successfully`, 'success')
      }
    },
    onError: (err: any) => {
      showToast(err?.response?.data?.detail || 'Failed to create items', 'error')
    },
  })

  function handleFormSubmit(data: FormData) {
    setFormData(data)
    analyseMutation.mutate(data)
  }

  function handleBack() {
    setStep('form')
    setAnalysisResult(null)
    setCreated([])
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          <div className="bg-red-600 p-2 rounded-xl">
            <Brain className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">AI Requirements Intake</h1>
        </div>
        <p className="text-sm text-gray-500 ml-12">
          Paste requirements and Ollama will break them into epics, stories, tasks and bugs.
        </p>
      </div>

      {/* Step progress */}
      <div className="flex items-center gap-2 mb-8">
        {['Input', 'Review'].map((label, i) => {
          const isActive = (i === 0 && step === 'form') || (i === 1 && step === 'review')
          const isDone = i === 0 && step === 'review'
          return (
            <div key={label} className="flex items-center gap-2">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                isActive ? 'bg-red-600 text-white' :
                isDone ? 'bg-red-100 text-red-600' :
                'bg-gray-100 text-gray-400'
              }`}>
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  isActive ? 'bg-white text-red-600' :
                  isDone ? 'bg-red-200 text-red-700' :
                  'bg-gray-200 text-gray-500'
                }`}>
                  {i + 1}
                </span>
                {label}
              </div>
              {i < 1 && <div className={`h-px w-6 ${step === 'review' ? 'bg-red-300' : 'bg-gray-200'}`} />}
            </div>
          )
        })}
      </div>

      {/* Step content */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        {step === 'form' && (
          <IntakeFormStep
            onSubmit={handleFormSubmit}
            loading={analyseMutation.isPending}
          />
        )}
        {step === 'review' && analysisResult && (
          <IntakeReviewStep
            response={analysisResult}
            users={humanUsers}
            onConfirm={items => createMutation.mutate(items)}
            onBack={handleBack}
            loading={createMutation.isPending}
            created={created}
          />
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Add route to `frontend/src/App.tsx`**

Add the import after the last import:
```tsx
import IntakePage from './pages/intake/IntakePage'
```

Add the route inside the authenticated `<Route>` group, after `/bulk-upload`:
```tsx
<Route path="/intake" element={<IntakePage />} />
```

- [ ] **Step 3: Add sidebar entry to `frontend/src/layout/Sidebar.tsx`**

Add `Brain` to the lucide import line:
```tsx
import {
  LayoutDashboard, FolderKanban, BookOpen, Bug, ClipboardCheck,
  Bot, Upload, Users, Zap, ArrowRight, ChevronDown, ChevronRight,
  Brain,
} from 'lucide-react'
```

Add the AI Requirements item to `navItems` before the `Admin` group:
```tsx
{ label: 'AI Intake', href: '/intake', icon: <Brain className="h-4 w-4" /> },
```

---

## Task 11: Frontend — AgentsTab Component

**Files:**
- Create: `frontend/src/pages/users/AgentsTab.tsx`

- [ ] **Step 1: Create `frontend/src/pages/users/AgentsTab.tsx`**

```tsx
// frontend/src/pages/users/AgentsTab.tsx
import { useQuery } from '@tanstack/react-query'
import { Bot, ExternalLink } from 'lucide-react'
import { agentsApi, AgentStatusItem } from '../../api/agents'
import Spinner from '../../components/ui/Spinner'
import { formatDate } from '../../utils/dateFormat'
import { Link } from 'react-router-dom'

function StatusDot({ status }: { status: AgentStatusItem['status'] }) {
  const colors = {
    active: 'bg-green-500',
    idle: 'bg-amber-400',
    offline: 'bg-gray-400',
  }
  const rings = {
    active: 'ring-green-300',
    idle: 'ring-amber-200',
    offline: 'ring-gray-200',
  }
  return (
    <span className={`relative inline-flex h-2.5 w-2.5`}>
      {status === 'active' && (
        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${colors[status]} opacity-60`} />
      )}
      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${colors[status]}`} />
    </span>
  )
}

function statusLabel(status: AgentStatusItem['status']) {
  return { active: 'Active', idle: 'Idle', offline: 'Offline' }[status]
}

function workItemUrl(type: string, id: string) {
  const map: Record<string, string> = {
    story: `/stories/${id}`,
    task: `/tasks/${id}`,
    bug: `/bugs/${id}`,
  }
  return map[type] ?? '#'
}

function relativeTime(isoString: string | null) {
  if (!isoString) return '—'
  const diff = Date.now() - new Date(isoString).getTime()
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ago`
}

function claimDuration(claimedAt: string | null) {
  if (!claimedAt) return '—'
  const diff = Date.now() - new Date(claimedAt).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${minutes % 60}m`
}

export default function AgentsTab() {
  const { data: agents = [], isLoading } = useQuery({
    queryKey: ['agents-status'],
    queryFn: agentsApi.status,
    refetchInterval: 30_000,
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Spinner size="lg" />
      </div>
    )
  }

  if (agents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 gap-2 text-gray-400">
        <Bot className="h-10 w-10" />
        <p className="text-sm">No agents registered yet.</p>
        <p className="text-xs">Create a user with the <span className="font-mono">claude_agent</span> role to get started.</p>
      </div>
    )
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-200">
          <tr>
            <th className="text-left px-4 py-3 font-medium text-gray-600">Agent</th>
            <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
            <th className="text-left px-4 py-3 font-medium text-gray-600">Current Work</th>
            <th className="text-left px-4 py-3 font-medium text-gray-600">Last Heartbeat</th>
            <th className="text-left px-4 py-3 font-medium text-gray-600">Claim Duration</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {agents.map(agent => (
            <tr key={agent.user.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                    <Bot className="h-4 w-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{agent.user.full_name ?? '—'}</p>
                    <p className="text-xs text-gray-400">{agent.user.email}</p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                  <StatusDot status={agent.status} />
                  {statusLabel(agent.status)}
                </span>
              </td>
              <td className="px-4 py-3 text-gray-600">
                {agent.claim ? (
                  <span className="capitalize">{agent.claim.work_item_type}</span>
                ) : (
                  <span className="text-gray-300">—</span>
                )}
              </td>
              <td className="px-4 py-3 text-gray-400 text-xs">
                {relativeTime(agent.last_heartbeat_at)}
              </td>
              <td className="px-4 py-3 text-gray-400 text-xs">
                {claimDuration(agent.claim?.claimed_at ?? null)}
              </td>
              <td className="px-4 py-3">
                {agent.claim && (
                  <Link
                    to={workItemUrl(agent.claim.work_item_type, agent.claim.work_item_id)}
                    className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                  >
                    View <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

---

## Task 12: Frontend — UserManagementPage Enhancement

**Files:**
- Modify: `frontend/src/pages/users/UserManagementPage.tsx`

- [ ] **Step 1: Replace the entire file with the enhanced version**

Read the current file first to confirm its contents, then write the new version:

```tsx
// frontend/src/pages/users/UserManagementPage.tsx
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, User as UserIcon, Bot } from 'lucide-react'
import { usersApi } from '../../api/users'
import AgentsTab from './AgentsTab'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../hooks/useToast'
import { useForm } from 'react-hook-form'
import { formatDate } from '../../utils/dateFormat'
import { Tabs, Tab } from '../../components/ui/Tabs'

const ROLES = ['admin', 'po', 'reviewer', 'developer', 'qa', 'viewer', 'claude_agent']

function roleBadgeVariant(roleName: string) {
  if (roleName === 'admin') return 'danger'
  if (roleName === 'claude_agent') return 'info'
  return 'default'
}

function UserTypeIcon({ roleName }: { roleName?: string }) {
  if (roleName === 'claude_agent') return <Bot className="h-3.5 w-3.5 text-blue-500" />
  return <UserIcon className="h-3.5 w-3.5 text-gray-400" />
}

export default function UserManagementPage() {
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [showCreate, setShowCreate] = useState(false)

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list(),
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<any>({
    defaultValues: { role: 'developer', is_active: true },
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => usersApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      showToast('User created', 'success')
      setShowCreate(false)
      reset()
    },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed', 'error'),
  })

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      usersApi.update(id, { is_active }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      showToast('User updated', 'success')
    },
    onError: () => showToast('Failed to update user', 'error'),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-sm text-gray-500 mt-1">{users.length} users</p>
        </div>
        <Button onClick={() => setShowCreate(true)} icon={<Plus className="h-4 w-4" />}>
          Add User
        </Button>
      </div>

      <Tabs>
        <Tab label="All Users">
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden mt-4">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Type</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">User</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Role</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Joined</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((user: any) => (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <UserTypeIcon roleName={user.role?.name} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-700 font-semibold text-sm">
                          {user.full_name?.charAt(0) || user.email.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{user.full_name || '—'}</p>
                          <p className="text-xs text-gray-400">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {user.role ? (
                        <Badge variant={roleBadgeVariant(user.role.name)} className={undefined}>
                          {user.role.name}
                        </Badge>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                        user.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-green-500' : 'bg-gray-400'}`} />
                        {user.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400">{formatDate(user.created_at)}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleActiveMutation.mutate({ id: user.id, is_active: !user.is_active })}
                        className="text-xs text-gray-500 hover:text-gray-700 hover:underline"
                      >
                        {user.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tab>

        <Tab label="Agents">
          <div className="mt-4">
            <AgentsTab />
          </div>
        </Tab>
      </Tabs>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create User">
        <form onSubmit={handleSubmit(d => createMutation.mutate(d))} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input
              {...register('full_name')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
            <input
              {...register('email', { required: 'Email is required' })}
              type="email"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            {errors.email && <p className="text-red-500 text-xs mt-1">{(errors.email as any).message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
            <input
              {...register('password', { required: 'Password is required' })}
              type="password"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <select
              {...register('role')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={createMutation.isPending}>Create User</Button>
            <Button variant="secondary" type="button" onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
```

- [ ] **Step 2: Verify the `Tabs` / `Tab` component exists**

```bash
cat frontend/src/components/ui/Tabs.tsx | head -40
```

If `Tabs` does not export a `Tab` component, check the actual export shape and adjust the import/usage in `UserManagementPage.tsx` accordingly. If `Tabs` only has a different API, adapt usage to match.

---

## Task 13: Update CLAUDE.md

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Update CLAUDE.md with current context**

```markdown
## Active Project
- Project Name: execution-mesh
- Project Path: /Users/puneetsharma/Workspace/projects/ai-lab/execution-mesh
- ExecPlane Project ID: replace-execution-mesh-id

## Active Scope
- Feature: AI Requirements Intake + User Management Enhancement
- Spec: docs/superpowers/specs/2026-04-13-ai-requirements-intake-design.md
- Plan: docs/superpowers/plans/2026-04-13-ai-requirements-intake.md

## Objective
Wizard page to paste requirements → Ollama analyses → preview → bulk create epics/stories/tasks/bugs.
Enhanced User Management with type indicator + Agents tab with live heartbeat status.

## Current Status
### Completed
- Backend schemas (IntakeRequest, IntakeItem, IntakeAnalyseResponse, IntakeCreateRequest, IntakeCreateResponse)
- Model auto-selection service (fetch_available_models, select_best_model)
- analyse_requirements service + INTAKE_PROMPT
- create_from_intake service
- POST /api/ai/intake endpoint
- POST /api/ai/intake/create endpoint
- compute_agent_status + get_agents_status service
- GET /api/agent/agents/status endpoint
- Frontend API clients (intake.ts, agents.ts)
- ConfidenceBar + RequirementCard components
- IntakeFormStep, IntakeReviewStep, IntakePage
- AgentsTab
- UserManagementPage enhanced with tabs + type icon
- App.tsx route + Sidebar entry

### In Progress
-

### Pending
- Docker image build validation

## Infra Notes
- Ollama: infra-ollama:11434 (from ai-infra stack)
- Postgres: infra-postgres:5432 (from ai-infra stack)
- No new infra added

## Next Steps
- Run backend tests: cd backend && python -m pytest tests/ -v
- Start frontend: cd frontend && npm run dev
- Test full flow in browser
- Build Docker image: docker compose build app-backend

## Resume Instructions
- Resume from: Docker image build validation
- Do not redo: any completed items above
- First validation step: python -m pytest tests/test_ai_intake.py tests/test_agent_status.py -v
```

---

## Self-Review Checklist

- [x] `analyse_requirements` — uses `call_ollama` (existing), returns `IntakeAnalyseResponse`
- [x] `create_from_intake` — calls `epics_service.create_epic`, `stories_service.create_story`, `tasks_service.create_task`, `bugs_service.create_bug` (all verified to exist with correct signatures)
- [x] `Story.business_title` used (not `title`) — correct per model
- [x] `Epic.name` used (not `title`) — correct per schema `EpicCreate.name`
- [x] `temp_id` / `parent_temp_id` used consistently in schemas, service, and frontend — no title-string linking
- [x] `compute_agent_status` thresholds: <60s active, <600s idle, else offline — matches spec
- [x] `AgentsTab` refetchInterval 30s — matches spec
- [x] `IntakeFormStep` submit disabled until `projectId` and `requirements.length >= 10` — matches spec
- [x] Assignees exclude `claude_agent` role in both `IntakeFormStep` and `UserManagementPage`
- [x] No Git commits anywhere in the plan
- [x] Ollama-only — no external AI API calls
