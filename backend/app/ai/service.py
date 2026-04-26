import json
import re
import textwrap
from typing import Optional
import httpx
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.config import settings
from app.stories.model import Story, TechnicalTranslation
from app.stories.service import upsert_technical_translation
from app.stories.schemas import TechnicalTranslationCreate
from app.core.enums import AuthorType
from app.ai.schemas import (
    IntakeAnalyseResponse, IntakeItemOut, AssigneeInfo, IntakeRequest,
    IntakeCreateRequest, IntakeCreateResponse, CreatedItemRef, FailedItemRef,
    IntakeChunkDebug,
    BulkReviewRequest, BulkReviewResponse, BulkReviewedItem, BulkCreateRequest,
    BulkCsvItem,
)
from app.epics import service as epics_service
from app.stories import service as stories_service
from app.tasks import service as tasks_service
from app.bugs import service as bugs_service
from app.epics.schemas import EpicCreate
from app.stories.schemas import StoryCreate
from app.tasks.schemas import TaskCreate
from app.bugs.schemas import BugCreate
from datetime import datetime, timezone
import uuid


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
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail=f"Cannot connect to Ollama at {settings.OLLAMA_URL}")
    except httpx.TimeoutException:
        raise HTTPException(status_code=503, detail="Ollama request timed out on /api/tags")
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Ollama error: {str(e)}")


def select_best_model(available: list[str]) -> str:
    """Return the best available model from the preferred list, or first available."""
    if not available:
        raise HTTPException(status_code=503, detail="No Ollama models available")
    for preferred in PREFERRED_MODELS:
        if preferred in available:
            return preferred
    return available[0]


# ── Chunking helper ──────────────────────────────────────────────────────────

CHUNK_SIZE = 2000       # chars per chunk — keeps TTFT under 60 s on CPU-only 7B models
CHUNK_OVERLAP = 150     # overlap between chunks to avoid cutting mid-sentence


def _split_requirements(text: str, chunk_size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    """
    Split a large requirements document into overlapping chunks at paragraph
    or sentence boundaries so each chunk fits comfortably in the model's context.
    Returns a list of strings. For text <= chunk_size, returns [text].
    """
    if len(text) <= chunk_size:
        return [text]

    chunks: list[str] = []
    # Split on double-newlines (paragraphs) first; fall back to single newlines
    paragraphs = re.split(r'\n\n+', text)
    current: list[str] = []
    current_len = 0

    for para in paragraphs:
        para_len = len(para) + 2  # +2 for \n\n
        if current_len + para_len > chunk_size and current:
            chunks.append('\n\n'.join(current))
            # Keep last paragraph as overlap for context continuity
            overlap_paras = []
            olen = 0
            for p in reversed(current):
                if olen + len(p) < overlap:
                    overlap_paras.insert(0, p)
                    olen += len(p)
                else:
                    break
            current = overlap_paras
            current_len = sum(len(p) + 2 for p in current)
        current.append(para)
        current_len += para_len

    if current:
        chunks.append('\n\n'.join(current))

    return chunks


INTAKE_PROMPT = """You are a software architect. Analyse the requirements below and output a flat JSON list of work items.

Assignees (use index for suggested_assignee_index, or null):
{assignees_list}

Requirements:
{requirements}

Output ONLY this JSON structure, nothing else:
{{"summary":"X epics, Y stories, Z tasks","items":[{{"temp_id":1,"parent_temp_id":null,"type":"epic","title":"...","description":"...","priority":"high","confidence":8,"suggested_assignee_index":null}}]}}

Rules (read carefully):
- type: epic | story | task | bug
- Every epic must have at least one story child. Every story must have at least one task child.
- Stories go under epics (parent_temp_id = epic temp_id). Tasks go under stories (parent_temp_id = story temp_id).
- priority: high | medium | low
- confidence: 1-10
- temp_id: unique integers from 1
- Do NOT add any text outside the JSON."""


def _build_items_out(
    raw_items: list[dict],
    assignee_users: list,
    dev_agents: list,
    qa_agents: list,
    temp_id_offset: int = 0,
) -> list[IntakeItemOut]:
    """Convert raw item dicts from Ollama JSON into IntakeItemOut objects.

    Assignment logic (simplified for small-model output):
    - tasks → first dev_agent, else first human, else null
    - stories/epics/bugs → suggested_assignee_index from human list, else null
    """
    dev_agent = dev_agents[0] if dev_agents else None
    out = []
    for idx, item_data in enumerate(raw_items):
        item_type = item_data.get("type", "story")
        if item_type not in ("epic", "story", "task", "bug", "test_plan"):
            item_type = "task"

        assignee = None
        assignee_idx = item_data.get("suggested_assignee_index")

        if item_type == "task" and dev_agent:
            assignee = AssigneeInfo(id=dev_agent.id, full_name=dev_agent.full_name, email=dev_agent.email)
        elif assignee_idx is not None and 0 <= assignee_idx < len(assignee_users):
            u = assignee_users[assignee_idx]
            assignee = AssigneeInfo(id=u.id, full_name=u.full_name, email=u.email)

        raw_tid = item_data.get("temp_id", idx + 1)
        raw_pid = item_data.get("parent_temp_id")

        out.append(
            IntakeItemOut(
                temp_id=raw_tid + temp_id_offset,
                parent_temp_id=(raw_pid + temp_id_offset) if raw_pid is not None else None,
                type=item_type,
                title=item_data.get("title", "Untitled"),
                description=item_data.get("description"),
                priority=item_data.get("priority", "medium"),
                confidence=item_data.get("confidence", 5),
                suggested_assignee_index=assignee_idx,
                assignee=assignee,
            )
        )
    return out


async def _analyse_chunk(
    chunk: str,
    model: str,
    assignees_list: str,
    chunk_label: str = "",
) -> tuple[list[dict], str, Optional[str]]:
    """
    Run one Ollama call for a single chunk.
    Returns (items_list, summary_str, warning_or_None).
    Never raises — on failure returns empty items + warning string.
    """
    prompt = INTAKE_PROMPT.format(
        assignees_list=assignees_list,
        requirements=chunk,
    )
    try:
        raw = await call_ollama(prompt, model)
    except HTTPException as exc:
        return [], "", f"Chunk {chunk_label}: Ollama call failed — {exc.detail}"

    try:
        data = _extract_json(raw)
        return data.get("items", []), data.get("summary", ""), None
    except ValueError:
        preview = (raw or "")[:300].replace("\n", " ")
        warning = f"Chunk {chunk_label}: JSON parse failed — raw preview: {preview}"
        return [], "", warning


async def analyse_requirements(
    request: IntakeRequest,
    assignee_users: list,
    dev_agents: list = None,
    qa_agents: list = None,
) -> IntakeAnalyseResponse:
    available = await fetch_available_models()
    model = select_best_model(available)

    dev_agents = dev_agents or []
    qa_agents = qa_agents or []

    assignees_list = "\n".join(
        f"{i}: {u.full_name or u.email} ({u.email})"
        for i, u in enumerate(assignee_users)
    ) or "No human assignees provided"

    dev_agents_list = "\n".join(
        f"{i}: {u.full_name or u.email} ({u.email})"
        for i, u in enumerate(dev_agents)
    ) or "No dev agents available"

    qa_agents_list = "\n".join(
        f"{i}: {u.full_name or u.email} ({u.email})"
        for i, u in enumerate(qa_agents)
    ) or "No QA agents available"

    # ── Chunking: split large requirements so each fits in the model context ──
    chunks = _split_requirements(request.requirements)
    all_items_out: list[IntakeItemOut] = []
    summaries: list[str] = []
    chunk_debugs: list[IntakeChunkDebug] = []
    all_warnings: list[str] = []
    temp_id_offset = 0

    total_chunks = len(chunks)
    for chunk_idx, chunk in enumerate(chunks):
        chunk_label = f"{chunk_idx + 1}/{total_chunks}"
        raw_items, summary, warning = await _analyse_chunk(
            chunk, model, assignees_list, chunk_label,
        )
        chunk_items = _build_items_out(raw_items, assignee_users, dev_agents, qa_agents, temp_id_offset)
        all_items_out.extend(chunk_items)
        summaries.append(summary)

        chunk_debugs.append(IntakeChunkDebug(
            chunk=chunk_idx + 1,
            total_chunks=total_chunks,
            chars=len(chunk),
            items_found=len(chunk_items),
            ollama_summary=summary or "(no summary)",
            warning=warning,
        ))
        if warning:
            all_warnings.append(warning)

        if chunk_items:
            temp_id_offset = max(it.temp_id for it in chunk_items)

    # ── Post-process: add test_plan items for every task ─────────────────────
    # Done here (not in Ollama) to avoid inflating output size for slow models.
    # QA agents get assigned; if none available, falls back to first dev agent.
    qa_agent = qa_agents[0] if qa_agents else (dev_agents[0] if dev_agents else None)
    qa_assignee = AssigneeInfo(id=qa_agent.id, full_name=qa_agent.full_name, email=qa_agent.email) if qa_agent else None
    test_plan_items: list[IntakeItemOut] = []
    if all_items_out:
        next_tid = max(it.temp_id for it in all_items_out) + 1
        for item in list(all_items_out):
            if item.type == "task":
                test_plan_items.append(IntakeItemOut(
                    temp_id=next_tid,
                    parent_temp_id=item.parent_temp_id,  # same story parent as the task
                    type="test_plan",
                    title=f"Test Plan: {item.title}",
                    description=f"Verify all acceptance criteria for: {item.title}",
                    priority=item.priority,
                    confidence=item.confidence,
                    suggested_assignee_index=None,
                    assignee=qa_assignee,
                ))
                next_tid += 1
    all_items_out.extend(test_plan_items)

    # Build combined summary
    counts: dict[str, int] = {"epic": 0, "story": 0, "task": 0, "test_plan": 0, "bug": 0}
    for it in all_items_out:
        counts[it.type] = counts.get(it.type, 0) + 1

    if total_chunks == 1 and summaries[0]:
        combined_summary = summaries[0]
    else:
        combined_summary = (
            f"{counts['epic']} epics, {counts['story']} stories, "
            f"{counts['task']} tasks, {counts['test_plan']} test plans, {counts['bug']} bugs"
            + (f" — analysed in {total_chunks} sections" if total_chunks > 1 else "")
        )

    return IntakeAnalyseResponse(
        summary=combined_summary,
        model_used=model,
        items=all_items_out,
        chunks=chunk_debugs,
        warnings=all_warnings if all_warnings else None,
    )


TECHNICAL_TRANSLATION_PROMPT = """
You are a senior software architect. Given the following business requirement story, generate a detailed technical translation.

Story Title: {title}
Business Summary: {summary}
Business Description: {description}
Business Acceptance Criteria: {acceptance_criteria}
Business Objectives: {objectives}

Respond in JSON format with these fields:
{{
  "technical_summary": "...",
  "execution_scope": "...",
  "api_impact": "...",
  "db_impact": "...",
  "ui_impact": "...",
  "validation_rules": "...",
  "edge_cases": "...",
  "suggested_subtasks": [
    {{"title": "...", "description": "...", "estimated_hours": N}}
  ],
  "claude_execution_notes": "..."
}}
"""

TEST_CASE_PROMPT = """
You are a QA engineer. Given the following business requirement story, suggest detailed test cases.

Story Title: {title}
Business Summary: {summary}
Business Description: {description}
Business Acceptance Criteria: {acceptance_criteria}

Respond in JSON format with this structure:
{{
  "test_cases": [
    {{
      "title": "...",
      "description": "...",
      "type": "functional|edge_case|negative|integration",
      "expected_result": "..."
    }}
  ]
}}
"""


async def call_ollama(prompt: str, model: str, num_ctx: int = 4096, num_predict: int = 2000) -> str:
    """
    Stream tokens from Ollama so slow (CPU-only) models don't hit read timeouts.

    Uses stream=True and collects response tokens until "done":true.
    Each individual chunk arrives within a few seconds, so the per-read
    timeout of 60 s is never hit even when total generation takes minutes.

    num_ctx     — context window (default 4096, safe for 7B models)
    num_predict — max output tokens (default 2000, enough for a typical intake)
    """
    try:
        collected = []
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(connect=10.0, read=120.0, write=10.0, pool=5.0)
        ) as client:
            async with client.stream(
                "POST",
                f"{settings.OLLAMA_URL}/api/generate",
                json={
                    "model": model,
                    "prompt": prompt,
                    "stream": True,
                    "format": "json",
                    "options": {
                        "num_ctx": num_ctx,
                        "num_predict": num_predict,
                        "temperature": 0.1,
                    },
                },
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if not line.strip():
                        continue
                    try:
                        chunk = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    collected.append(chunk.get("response", ""))
                    if chunk.get("done"):
                        break
        return "".join(collected)
    except httpx.ConnectError:
        raise HTTPException(
            status_code=503,
            detail=f"Cannot connect to Ollama at {settings.OLLAMA_URL}. Ensure Ollama is running.",
        )
    except httpx.ReadTimeout:
        raise HTTPException(
            status_code=504,
            detail="Ollama request timed out (>120 s). Try shorter requirements or a faster model.",
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ollama error: {str(e)}")


def _extract_json(raw: str) -> dict:
    """
    Best-effort JSON extraction from Ollama output.
    1. Try direct parse.
    2. Find the first {...} block via regex and parse that.
    3. Try to repair a truncated JSON array by closing open brackets.
    Raises ValueError if all strategies fail.
    """
    raw = raw.strip()

    # Strategy 1 — direct parse
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass

    # Strategy 2 — find outermost {...} in the string
    match = re.search(r'\{.*\}', raw, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            pass

    # Strategy 3 — truncated JSON: close any unclosed [ and {
    attempt = raw
    # Remove trailing incomplete object (last item cut off mid-key or mid-value)
    # Walk backwards to find the last complete item boundary
    for cut in (attempt.rfind('},'), attempt.rfind('},')):
        if cut > 0:
            attempt = attempt[:cut + 1]
            break
    # Re-close structures
    open_braces   = attempt.count('{') - attempt.count('}')
    open_brackets = attempt.count('[') - attempt.count(']')
    attempt += ']' * max(open_brackets, 0) + '}' * max(open_braces, 0)
    try:
        return json.loads(attempt)
    except json.JSONDecodeError:
        pass

    raise ValueError(f"Cannot parse JSON from Ollama response (len={len(raw)}). First 300 chars: {raw[:300]}")


async def generate_technical_translation(
    db: Session,
    story_id: uuid.UUID,
    model: str,
    actor_id: uuid.UUID,
):
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")

    prompt = TECHNICAL_TRANSLATION_PROMPT.format(
        title=story.business_title or "",
        summary=story.business_summary or "",
        description=story.business_description or "",
        acceptance_criteria=story.business_acceptance_criteria or "",
        objectives=story.business_objective or "",
    )

    raw = await call_ollama(prompt, model)

    try:
        data = _extract_json(raw)
    except ValueError:
        return {
            "story_id": str(story_id),
            "model": model,
            "translation": None,
            "raw_response": raw,
            "error": "Failed to parse JSON response from Ollama",
        }

    translation_data = TechnicalTranslationCreate(
        technical_summary=data.get("technical_summary"),
        execution_scope=data.get("execution_scope"),
        api_impact=data.get("api_impact"),
        db_impact=data.get("db_impact"),
        ui_impact=data.get("ui_impact"),
        validation_rules=data.get("validation_rules"),
        edge_cases=data.get("edge_cases"),
        suggested_subtasks=data.get("suggested_subtasks"),
        claude_execution_notes=data.get("claude_execution_notes"),
        generated_by=model,
    )

    tt = upsert_technical_translation(
        db, story_id, translation_data, actor_id, AuthorType.CLAUDE_AGENT
    )

    return {
        "story_id": str(story_id),
        "model": model,
        "translation": data,
        "raw_response": raw,
        "error": None,
    }


async def generate_test_cases(
    db: Session,
    story_id: uuid.UUID,
    model: str,
):
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")

    prompt = TEST_CASE_PROMPT.format(
        title=story.business_title or "",
        summary=story.business_summary or "",
        description=story.business_description or "",
        acceptance_criteria=story.business_acceptance_criteria or "",
    )

    raw = await call_ollama(prompt, model)

    try:
        data = _extract_json(raw)
        test_cases = data.get("test_cases", [])
    except ValueError:
        return {
            "story_id": str(story_id),
            "test_cases": [],
            "error": "Failed to parse JSON response from Ollama",
            "raw_response": raw,
        }

    return {
        "story_id": str(story_id),
        "test_cases": test_cases,
    }


BULK_REVIEW_PROMPT = """You are a senior software architect reviewing work items from a CSV upload.
For each item, improve the title if vague, expand the description, and add clear acceptance criteria.
Output ONLY valid JSON — same structure as input with enhanced fields plus an "ai_notes" field.

Items to review:
{items_json}

Output ONLY this JSON (no text outside):
{{"items":[{{"ref":"...","parent_ref":"...","type":"...","title":"...","description":"...","priority":"...","ai_notes":"Acceptance criteria: ..."}}]}}

Rules:
- Keep ref, parent_ref, type, priority unchanged
- Improve title only if it is vague (under 5 words with no context)
- Always expand description with technical detail
- ai_notes must contain clear acceptance criteria (2-4 bullet points starting with "- ")
- Output all items, in the same order"""


async def review_bulk_items(request: BulkReviewRequest) -> BulkReviewResponse:
    """Run Ollama to refine and add acceptance criteria to CSV-uploaded items."""
    available = await fetch_available_models()
    model = select_best_model(available)

    # Send items in batches of 8 to keep prompt size manageable on 7B model
    BATCH_SIZE = 8
    items = request.items
    all_reviewed: list[BulkReviewedItem] = []
    warning = None

    for batch_start in range(0, len(items), BATCH_SIZE):
        batch = items[batch_start:batch_start + BATCH_SIZE]
        items_json = json.dumps([
            {
                "ref": it.ref,
                "parent_ref": it.parent_ref or "",
                "type": it.type,
                "title": it.title,
                "description": it.description or "",
                "priority": it.priority if isinstance(it.priority, str) else it.priority.value,
            }
            for it in batch
        ], indent=2)

        prompt = BULK_REVIEW_PROMPT.format(items_json=items_json)

        try:
            raw = await call_ollama(prompt, model, num_ctx=4096, num_predict=2000)
            data = _extract_json(raw)
            refined = data.get("items", [])
        except (HTTPException, ValueError) as exc:
            warning = f"AI review failed (batch {batch_start // BATCH_SIZE + 1}): {getattr(exc, 'detail', str(exc))}. Items kept as-is."
            refined = []

        # Build reviewed items — fall back to originals if Ollama failed/returned fewer
        refined_by_ref = {r.get("ref"): r for r in refined}
        for orig in batch:
            r = refined_by_ref.get(orig.ref, {})
            all_reviewed.append(BulkReviewedItem(
                ref=orig.ref,
                parent_ref=orig.parent_ref,
                type=orig.type,
                title=r.get("title") or orig.title,
                description=r.get("description") or orig.description,
                priority=r.get("priority") or orig.priority,
                ai_notes=r.get("ai_notes"),
                original_title=orig.title,
                original_description=orig.description,
            ))

    return BulkReviewResponse(model_used=model, items=all_reviewed, warning=warning)


def create_from_bulk(
    db,
    request: BulkCreateRequest,
    actor_id: uuid.UUID,
) -> IntakeCreateResponse:
    """Create items from CSV bulk upload after user approval.
    Maps user-defined refs (E1, S1, T1) to real DB IDs.
    """
    ref_to_id: dict[str, uuid.UUID] = {}
    created_refs = []
    failed = []

    type_order = {"epic": 0, "story": 1, "task": 2, "bug": 2}
    sorted_items = sorted(request.items, key=lambda x: type_order.get(x.type, 9))

    for item in sorted_items:
        parent_real_id = ref_to_id.get(item.parent_ref) if item.parent_ref else None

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
                    ),
                    actor_id,
                )
                url = f"/bugs/{obj.id}"

            else:
                failed.append(FailedItemRef(temp_id=0, reason=f"Unknown type: {item.type}"))
                continue

            ref_to_id[item.ref] = obj.id
            created_refs.append(
                CreatedItemRef(
                    temp_id=0,
                    type=item.type,
                    id=obj.id,
                    title=item.title,
                    url=url,
                )
            )

        except HTTPException as e:
            db.rollback()
            failed.append(FailedItemRef(temp_id=0, reason=e.detail))
        except Exception as e:
            db.rollback()
            failed.append(FailedItemRef(temp_id=0, reason=str(e)))

    return IntakeCreateResponse(created=created_refs, failed=failed)


def create_from_intake(
    db,
    request: IntakeCreateRequest,
    actor_id: uuid.UUID,
) -> IntakeCreateResponse:
    """Bulk-create approved intake items in dependency order using temp_id parent linking."""
    id_map: dict[int, uuid.UUID] = {}  # temp_id -> real DB uuid
    created_refs = []
    failed = []

    # Sort: epics first, then stories, then tasks/test_plans, then bugs
    type_order = {"epic": 0, "story": 1, "task": 2, "test_plan": 2, "bug": 3}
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

            elif item.type == "test_plan":
                # Test plans are created as tasks with [TEST] prefix so QA agents can filter them
                test_title = item.title if item.title.startswith("Test Plan:") else f"Test Plan: {item.title}"
                obj = tasks_service.create_task(
                    db,
                    TaskCreate(
                        project_id=request.project_id,
                        story_id=parent_real_id,
                        title=test_title,
                        description=item.description,
                        priority=item.priority,
                        assignee_id=item.assignee_id,
                    ),
                    actor_id,
                )
                url = f"/tasks/{obj.id}"

            else:
                failed.append(FailedItemRef(temp_id=item.temp_id, reason=f"Unknown type: {item.type}"))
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

        except HTTPException as e:
            db.rollback()
            failed.append(FailedItemRef(temp_id=item.temp_id, reason=e.detail))
        except Exception as e:
            db.rollback()
            failed.append(FailedItemRef(temp_id=item.temp_id, reason=str(e)))

    return IntakeCreateResponse(created=created_refs, failed=failed)
