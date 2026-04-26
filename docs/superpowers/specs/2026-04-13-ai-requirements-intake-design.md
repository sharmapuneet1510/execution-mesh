# AI Requirements Intake & User Management Enhancement
**Date:** 2026-04-13  
**Project:** execution-mesh  
**Status:** Approved  

---

## Overview

Two features delivered together:

1. **AI Requirements Intake** — a dedicated wizard page where a user pastes raw requirements, selects a project and assignees, and Ollama analyses and breaks the text into epics/stories/tasks/bugs for review and one-click creation.
2. **User Management Enhancement** — adds a type indicator (human vs agent) to the existing user list and a new Agents tab with live heartbeat-based connection status.

All AI work uses local Ollama models (no external API spend). No Git commits are made at any point.

---

## Feature 1: AI Requirements Intake

### Route
`/intake`

### Step 1 — Input Form

| Field | Detail |
|---|---|
| Project | Dropdown, fetches `GET /api/projects` |
| Assignees | Multi-select, fetches `GET /api/users`, excludes `claude_agent` role, shows name + role badge |
| Requirements | Large textarea, multi-paragraph paste supported, min 5 rows |
| Submit | "Analyse Requirements" red primary button, disabled until project + text filled |

On submit → `POST /api/ai/intake` → transitions to Step 2.

### Step 2 — Preview & Approve

Ollama response rendered as an editable card list grouped by type: Epic → Stories → Tasks → Bugs.

Each card contains:
- **Type badge** — overridable via dropdown (Epic / Story / Task / Bug)
- **Title** — inline editable text field
- **Description** — inline editable textarea
- **Priority chip** — High / Medium / Low, clickable to cycle
- **Assignee** — per-card dropdown, pre-filled from Ollama suggestion, overridable
- **Confidence score** — 1–10 bar, colour coded: green (7–10), amber (4–6), red (1–3)

Additional controls:
- "Add item" — appends a blank card
- "Remove" — per card delete
- "Create All" — posts items to existing service endpoints in dependency order (epics first, then stories linked to epics, tasks linked to stories, bugs linked to project)
- Success state — shows links to each created item

A one-line summary from Ollama ("Understood: 3 epics, 7 stories, 4 tasks, 1 bug") shown above the card list.
Model name shown in footer: "Analysed by qwen2.5-coder:14b".

### Step navigation
Red progress bar at top: Step 1 (Input) → Step 2 (Review). Back button on Step 2 returns to Step 1 with form pre-filled.

---

## Feature 2: User Management Enhancement

### Route
`/admin/users` (existing page, enhanced)

### Tab 1 — All Users

Enhancements to existing table:

| Column | Change |
|---|---|
| Type | New column — person icon (Human) or bot icon (Agent) based on `claude_agent` role |
| Role | Existing badge, now colour-coded: red = admin, blue = claude_agent, grey = others; inline edit via dropdown, saved via `PATCH /api/users/:id` |
| Status | Existing active/inactive toggle (unchanged) |
| Actions | Existing activate/deactivate (unchanged) |

### Tab 2 — Agents

Filtered to `claude_agent` role only.

| Column | Detail |
|---|---|
| Agent | Name + email |
| Status | Animated pulse dot: green = Active (heartbeat <60s), amber = Idle (1–10 min), grey = Offline (>10 min or no heartbeat) |
| Current Work Item | Title + type of active claim, links to item detail page |
| Last Heartbeat | Relative time ("2 min ago") |
| Claim Duration | Time since claim started |
| Actions | "View Claim" button → item detail page |

Auto-refreshes every 30 seconds via React Query `refetchInterval`.

---

## Backend Changes

### New endpoints

#### `POST /api/ai/intake`
Analyses raw requirements using Ollama.

**Request:**
```json
{
  "project_id": "uuid",
  "requirements": "string",
  "assignee_ids": ["uuid"]
}
```

**Model auto-selection** (priority order, first available wins):
1. `qwen2.5-coder:32b`
2. `qwen2.5-coder:14b`
3. `deepseek-coder-v2`
4. `gemma3:27b`
5. `llama3.3:70b`
6. First available model from Ollama `/api/tags` as fallback

**Ollama prompt** returns structured JSON:
```json
{
  "summary": "One-line description of what was understood",
  "items": [
    {
      "temp_id": 1,
      "parent_temp_id": null,
      "type": "epic|story|task|bug",
      "title": "string",
      "description": "string",
      "priority": "high|medium|low",
      "confidence": 8,
      "suggested_assignee_index": 0
    }
  ]
}
```

- `temp_id` — integer assigned by Ollama per item in this response (1-based)
- `parent_temp_id` — references another item's `temp_id`; null for top-level items
- Assignees are injected into the prompt by index to avoid hallucination
- `suggested_assignee_index` is null when no assignees were provided

**Response:**
```json
{
  "summary": "string",
  "model_used": "qwen2.5-coder:14b",
  "items": [ /* enriched with assignee objects resolved from indices */ ]
}
```

#### `POST /api/ai/intake/create`
Bulk-creates approved items in dependency order.

**Request:**
```json
{
  "project_id": "uuid",
  "items": [
    {
      "temp_id": 1,
      "parent_temp_id": null,
      "type": "epic|story|task|bug",
      "title": "string",
      "description": "string",
      "priority": "string",
      "assignee_id": "uuid|null"
    }
  ]
}
```

Creates in order: epics first (no parent), then children resolved by `parent_temp_id` → real DB id mapping built as items are created. Returns created item IDs and links.

#### `GET /api/agent/agents/status`
Returns all `claude_agent` users with their latest heartbeat and active claim in one response (avoids N+1 from frontend).

**Response:**
```json
[
  {
    "user": { "id": "uuid", "full_name": "...", "email": "..." },
    "claim": { "work_item_id": "uuid", "work_item_type": "story", "claimed_at": "..." } | null,
    "last_heartbeat_at": "datetime" | null,
    "status": "active|idle|offline"
  }
]
```

Status computed server-side based on `last_heartbeat_at`.

---

## Frontend Structure

```
frontend/src/
  pages/
    intake/
      IntakePage.tsx          # wizard shell, step state
      IntakeFormStep.tsx      # step 1 form
      IntakeReviewStep.tsx    # step 2 preview + edit cards
    users/
      UserManagementPage.tsx  # existing, enhanced with tabs
      AgentsTab.tsx           # new agents live status tab
  api/
    intake.ts                 # POST /ai/intake, POST /ai/intake/create
    agents.ts                 # GET /agent/agents/status
  components/
    intake/
      RequirementCard.tsx     # editable preview card
      ConfidenceBar.tsx       # coloured 1-10 score bar
```

---

## UI System

- **Palette:** Corporate red primary, white base, light neutrals, dark text
- **Shape:** Rounded cards (radius-xl), soft shadows, breathable padding
- **Wizard progress:** Red filled step indicator at top of page
- **Buttons:** Red primary with white text; white secondary with red border
- **Type badges:** Colour-coded pill (purple=Epic, blue=Story, green=Task, red=Bug)
- **Confidence bar:** Inline coloured bar below each card title
- **Agent pulse dot:** Animated CSS ring in green/amber/grey

---

## Testing (TDD)

### Backend tests
- `test_intake_model_selection` — verifies priority order when multiple models available
- `test_intake_model_fallback` — verifies fallback when preferred models absent
- `test_intake_prompt_structure` — verifies assignees injected by index, JSON response parsed correctly
- `test_intake_create_order` — verifies epics created before stories, stories before tasks
- `test_intake_create_parent_linking` — verifies story linked to correct epic by title match
- `test_agents_status_active` — heartbeat <60s → active
- `test_agents_status_idle` — heartbeat 1–10 min → idle
- `test_agents_status_offline` — no heartbeat or >10 min → offline

### Frontend tests
- `IntakeFormStep` — project + text required before submit enabled
- `IntakeReviewStep` — type override changes badge, card removal works, create all fires correctly
- `AgentsTab` — renders correct status dot per heartbeat age, auto-refresh wired

---

## Constraints & Rules Applied

- No Git commits at any point
- Ollama only — no external AI API calls
- Standard infra reused: `infra-ollama`, `infra-postgres` from `ai-infra` stack
- Frontend follows FRONTEND_INSTRUCTIONS.md: red-and-white premium liquid UI
- Backend follows BACKEND_INSTRUCTIONS.md: modular, layered, TDD-first
- Docker image must build successfully before delivery is complete
- CLAUDE.md updated as work progresses

---

## Out of Scope

- Real-time streaming of Ollama response (future)
- Bulk requirement file upload (future — BulkUploadPage already exists for CSV)
- Agent-to-agent assignment (future)
