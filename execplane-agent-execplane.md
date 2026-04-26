# ExecPlane Agent Setup — ExecPlane

## 1. Add credentials to your `.env` file

```
EXECPLANE_API_URL=http://macbook.local:3000
EXECPLANE_PROJECT_ID=9e0f687a-c809-4305-850e-6a9b601e334a
EXECPLANE_EMAIL=<agent-email>
EXECPLANE_PASSWORD=<agent-password>
```

> ⚠️  Do NOT commit `.env` to version control.

## 2. Authentication

```
POST http://macbook.local:3000/api/auth/login
Content-Type: application/json

{ "email": "$EXECPLANE_EMAIL", "password": "$EXECPLANE_PASSWORD" }
```

Response: `{ "access_token": "..." }`
Use header: `Authorization: Bearer <token>`

## 3. Agent Workflow

### Step 1 — Get next work item
```
GET http://macbook.local:3000/api/agent/work-items/next?project_id=9e0f687a-c809-4305-850e-6a9b601e334a
```
Returns: `{ type, id, title, priority, status, project_id }`
Returns all nulls when queue is empty.

### Step 2 — Claim it
```
POST http://macbook.local:3000/api/agent/work-items/{id}/claim?work_item_type={type}
```
Save `claim.id` for heartbeats.

### Step 3 — Send heartbeats (every 30–60s)
```
POST http://macbook.local:3000/api/agent/heartbeat
{ "claim_id": "...", "status_message": "Working on X", "progress_pct": 40 }
```
Agent goes idle after 60s silence, offline after 600s.

### Step 4 — Submit plan (optional)
```
POST http://macbook.local:3000/api/agent/work-items/{id}/plan
{ "content": "## Plan\n1. ...", "work_item_type": "{type}" }
```

### Step 5 — Update status to in_progress
```
POST http://macbook.local:3000/api/stories/{id}/status      # or /tasks/ or /bugs/
{ "status": "in_progress" }
```

### Step 6 — Submit completion summary
```
POST http://macbook.local:3000/api/agent/work-items/{id}/completion-summary
{
  "summary": "Implemented X",
  "work_item_type": "{type}",
  "outcome": "success",
  "files_changed": { "modified": ["src/foo.py"] }
}
```

### Step 7 — Mark done + release
```
POST http://macbook.local:3000/api/stories/{id}/status   { "status": "done" }
POST http://macbook.local:3000/api/agent/work-items/{id}/release?work_item_type={type}
  { "reason": "Completed" }
```

Then loop back to Step 1.

## 4. Status Transitions

| Type | Flow |
|------|------|
| Story | `ready_for_execution → in_progress → in_review → done` |
| Task | `ready_for_execution → in_progress → in_review → done` |
| Bug | `ready_for_execution → in_progress → in_review → done` |

## 5. API Reference

Full interactive docs: http://macbook.local:3000/api/docs

