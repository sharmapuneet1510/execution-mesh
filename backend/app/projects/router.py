# backend/app/projects/router.py
from fastapi import APIRouter, Depends, HTTPException, status, Query, Request
from fastapi.responses import Response
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user, require_roles
from app.projects import service, schemas
from app.projects.membership import get_accessible_project_ids, require_project_member
from app.users.model import User
from app.core.permissions import ADMIN_ROLES
import uuid

router = APIRouter()


@router.get("/", response_model=List[schemas.ProjectOut])
def list_projects(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    return service.list_projects(db, accessible_ids=accessible, skip=skip, limit=limit)


@router.post("/", response_model=schemas.ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    data: schemas.ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.create_project(db, data, current_user.id)


@router.get("/{project_id}", response_model=schemas.ProjectOut)
def get_project(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_project_member()),
):
    project = service.get_project(db, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.patch("/{project_id}", response_model=schemas.ProjectOut)
def update_project(
    project_id: uuid.UUID,
    data: schemas.ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_project_member()),
):
    return service.update_project(db, project_id, data, current_user.id)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    service.delete_project(db, project_id)


# ── Member endpoints ──────────────────────────────────────────────────────────

@router.get("/{project_id}/members", response_model=List[schemas.ProjectMemberOut])
def list_members(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_project_member()),
):
    return service.list_members(db, project_id)


@router.post(
    "/{project_id}/members",
    response_model=schemas.ProjectMemberOut,
    status_code=status.HTTP_201_CREATED,
)
def add_member(
    project_id: uuid.UUID,
    data: schemas.ProjectMemberAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    return service.add_member(db, project_id, data.user_id, current_user.id)


@router.delete("/{project_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(
    project_id: uuid.UUID,
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    service.remove_member(db, project_id, user_id)


@router.get("/{project_id}/agent-instructions")
def download_agent_instructions(
    project_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Download a Markdown agent setup + instruction file for this project.
    Contains: startup sequence, mandatory comment protocol, full workflow,
    client API reference, and status transition table.
    """
    project = service.get_project(db, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    api_url = str(request.base_url).rstrip("/")
    pid = str(project_id)
    pname = project.name

    content = f"""# ExecPlane Agent Instructions - {pname}
> Client version: **4.2.0** · API: {api_url} · Project: `{pid}`
> Download URL: `{api_url}/api/projects/{pid}/agent-instructions`

---

## First-Time Setup

```bash
# 1. Download the Python client
curl -o execplane_client.py {api_url}/api/client/download

# 2. Install dependency
pip install requests

# 3. Save credentials to .env (NEVER commit this file)
cat > .env << 'EOF'
EXECPLANE_API_URL={api_url}
EXECPLANE_PROJECT_ID={pid}
EXECPLANE_EMAIL=<your-agent-email>
EXECPLANE_PASSWORD=<your-agent-password>
EOF
```

---

## MANDATORY STARTUP - Run at the top of EVERY script

```python
import os
from execplane_client import DevAgentClient  # or QAAgentClient

client = DevAgentClient(os.getenv("EXECPLANE_API_URL"))
client.login(os.getenv("EXECPLANE_EMAIL"), os.getenv("EXECPLANE_PASSWORD"))

# Always check version - update if needed
info = client.check_version()
if info["needs_update"]:
    client.download_latest_client()
    raise SystemExit("Client updated. Please restart the script.")
```

---

## MANDATORY COMMENT PROTOCOL

Post a comment at **every** one of these points - humans watch comments as the primary audit trail.

| # | Point | When | What to write |
|---|-------|------|---------------|
| 1 | **CLAIM** | Right after claiming | `"Starting work. Plan: <brief one-liner>"` |
| 2 | **DESIGN** | After `create_plan()` | Auto-posted by client as `[DESIGN PLAN] ...` |
| 3 | **MID-WORK** | Every major milestone | `"50% done - <what's done, what's next>"` |
| 4 | **BLOCKED** | When stuck | `"BLOCKED: <reason>. Needs: <what's required>"` |
| 5 | **DEPLOY** | After `deploy_and_restart()` | `"[DEPLOYED] SUCCESS/FAILED - <output tail>"` |
| 6 | **PLAYWRIGHT** | After `run_playwright_tests()` | `"[PLAYWRIGHT] PASSED/FAILED - <test output>"` |
| 7 | **COMPLETE** | After dev_done / test_passed | Auto-posted by `complete_work()` as `[DONE] ...` |
| 8 | **FAILED** | After test_failed | Auto-posted by `complete_work(outcome='blocked')` + manual detail |

> **Note:** `create_plan()` and `complete_work()` automatically post their content as comments.
> You still need to manually call `add_comment()` for claim, mid-work, blocked, deploy, and playwright points.

### Design Comment - What to Include

When calling `create_plan()`, write a thorough design so humans can review it before you code:

```python
client.create_plan(item["id"], item["type"], '''
DESIGN: <feature name>

What I am building:
  <describe the feature/fix in plain English>

Implementation steps:
  1. <step 1 - e.g. add migration for new column>
  2. <step 2 - e.g. update model and schema>
  3. <step 3 - e.g. implement endpoint>
  4. <step 4 - e.g. write unit tests>

API / DB changes:
  - Endpoint: <method> <path>
  - DB: <table changes, new columns, new tables>
  - Schema: <new fields in request/response>

Edge cases I will handle:
  - <validation case 1>
  - <error case 2>

Files I expect to change:
  - <file 1>
  - <file 2>

Assumptions / open questions:
  - <any assumptions made or things to confirm>
''')
# This automatically posts [DESIGN PLAN] as a visible comment.
```

```python
client.add_comment(item["id"], item["type"], "Your message here")
```

---

## MANDATORY CLAUDE.MD UPDATE

After **every completed task**, update CLAUDE.md:

```python
client.update_claude_md(
    item["id"], item["type"],
    summary="Implemented POST /api/orders with validation and DB persistence.",
    files_changed=[
        "backend/app/orders/router.py",
        "backend/app/orders/service.py",
        "backend/alembic/versions/0011_orders.py",
    ],
)
```

This keeps project memory current for other agents and humans reviewing progress.

---

## MANDATORY AFTER DEV_DONE: Deploy and Restart

After every story or task you complete, **before** calling `transition_task(id, 'dev_done')`:

```python
# 1. Run deploy script
result = client.deploy_and_restart("bash deploy.sh", working_dir="/path/to/project")

# 2. Post result as comment (MANDATORY)
client.add_comment(item["id"], item["type"],
    f"[DEPLOYED] {{'SUCCESS' if result['success'] else 'FAILED'}}\\n"
    f"Exit code: {{result['returncode']}}\\n"
    f"{{result['output'][-500:]}}")

# 3. Do NOT mark dev_done if deploy failed
if not result["success"]:
    client.add_comment(item["id"], item["type"],
        "BLOCKED: Deploy failed. Fixing deployment issue before marking dev_done.")
    raise SystemExit("Fix deploy failure first")

# 4. Now safe to mark dev_done
client.transition_task(item["id"], "dev_done")
```

---

## Dev Agent - Full Workflow

```python
import os
from datetime import datetime, timezone
from execplane_client import DevAgentClient

client = DevAgentClient(os.getenv("EXECPLANE_API_URL"))
client.login(os.getenv("EXECPLANE_EMAIL"), os.getenv("EXECPLANE_PASSWORD"))
info = client.check_version()
if info["needs_update"]:
    client.download_latest_client()
    raise SystemExit("Client updated - restart script")

project_id = os.getenv("EXECPLANE_PROJECT_ID")
project_dir = os.getenv("EXECPLANE_PROJECT_DIR", ".")  # directory with deploy.sh

# ── 1. Get next task ──────────────────────────────────────────────────────────
item = client.get_next_dev_task(project_id)
if not item.get("id"):
    print("No work available"); exit()
print(f"[{{item['type'].upper()}}] {{item['title']}}  ({{item['status']}})")

# Read full requirements
details = client.get_story(item["id"]) if item["type"] == "story" else client.get_task(item["id"])

# ── 2. Claim ──────────────────────────────────────────────────────────────────
claim = client.claim_work_item(item["id"], item["type"], role="dev")
started = datetime.now(timezone.utc).isoformat()

# MANDATORY COMMENT - state your intention before designing
client.add_comment(item["id"], item["type"],
    "Claimed. Reading requirements and writing design plan now.")

# ── 3. Design (auto-posts as [DESIGN PLAN] comment) ──────────────────────────
# Write a thorough design BEFORE writing any code. Humans review this.
client.create_plan(item["id"], item["type"], '''
DESIGN: <feature name>

What I am building:
  <describe the feature in plain English>

Implementation steps:
  1. Add migration for new table/column
  2. Update model and Pydantic schema
  3. Implement endpoint with validation
  4. Write unit tests

API / DB changes:
  - Endpoint: POST /api/...
  - DB: add column X to table Y
  - Response: { id, field1, field2 }

Edge cases:
  - Missing required field -> 422
  - Duplicate record -> 409
  - Unauthorised -> 401

Files I expect to change:
  - backend/app/.../router.py
  - backend/app/.../service.py
  - backend/alembic/versions/XXXX.py
'''
# create_plan() automatically posts this as a [DESIGN PLAN] comment
)

client.transition_task(item["id"], "in_progress")
client.send_heartbeat(claim["id"], "Writing implementation", progress_pct=10)

# ── 4. Implement ──────────────────────────────────────────────────────────────
# ... your implementation here ...

client.send_heartbeat(claim["id"], "Implementation 60% complete", progress_pct=60)

# MANDATORY COMMENT - progress update
client.add_comment(item["id"], item["type"],
    "60% done - migration added, endpoint implemented. Writing tests now.")

# ── 5. Deploy and restart (MANDATORY before dev_done) ─────────────────────────
files_changed = ["app/orders/router.py", "app/orders/service.py", "alembic/versions/0011.py"]

client.add_worklog(item["id"], item["type"],
    description="Implemented feature per acceptance criteria. All tests passing.",
    started_at=started)

result = client.deploy_and_restart("bash deploy.sh", working_dir=project_dir)
client.add_comment(item["id"], item["type"],
    f"[DEPLOYED] {{'SUCCESS' if result['success'] else 'FAILED'}}\\n"
    f"Exit code: {{result['returncode']}}\\n{{result['output'][-500:]}}")
if not result["success"]:
    client.add_comment(item["id"], item["type"],
        "BLOCKED: Deploy failed. Cannot mark dev_done until deploy succeeds.")
    raise SystemExit("Deploy failed - fix before dev_done")

# ── 6. Complete ───────────────────────────────────────────────────────────────
client.transition_task(item["id"], "dev_done")

# MANDATORY COMMENT - completion summary
client.add_comment(item["id"], item["type"],
    f"Done: implemented feature, deployed successfully. "
    f"Files changed: {{', '.join(files_changed)}}. Ready for QA.")

client.complete_work(item["id"], item["type"],
    summary="Feature implemented, deployed, and ready for QA.",
    outcome="completed")

client.release_work_item(item["id"], item["type"])

# MANDATORY CLAUDE.MD UPDATE
client.update_claude_md(item["id"], item["type"],
    summary="Implemented POST /api/orders with validation and DB persistence.",
    files_changed=files_changed)
```

---

## QA Agent - Full Workflow (with Playwright)

```python
import os
from datetime import datetime, timezone
from execplane_client import QAAgentClient

client = QAAgentClient(os.getenv("EXECPLANE_API_URL"))
client.login(os.getenv("EXECPLANE_EMAIL"), os.getenv("EXECPLANE_PASSWORD"))
info = client.check_version()
if info["needs_update"]:
    client.download_latest_client()
    raise SystemExit("Client updated - restart script")

project_id = os.getenv("EXECPLANE_PROJECT_ID")
frontend_dir = os.getenv("EXECPLANE_FRONTEND_DIR", "./frontend")

# ── 1. Get next test plan ─────────────────────────────────────────────────────
item = client.get_next_test_plan(project_id)
if not item.get("id"):
    print("No test plans available"); exit()

# ── 2. Claim ──────────────────────────────────────────────────────────────────
claim = client.claim_work_item(item["id"], item["type"], role="qa")
started = datetime.now(timezone.utc).isoformat()

client.add_comment(item["id"], item["type"],
    "Starting QA. Will write Playwright tests and run the full E2E suite.")

# ── 3. Write Playwright test plan (auto-posts as [DESIGN PLAN] comment) ───────
client.create_plan(item["id"], item["type"], '''
Playwright Test Plan:

1. Happy path
   test("creates item successfully", async ({{ page }}) => {{
     await page.goto("/feature-url");
     await page.fill('[name="title"]', "Test Item");
     await page.click('button[type="submit"]');
     await expect(page.locator(".success-toast")).toBeVisible();
   }});

2. Validation errors
   test("shows error for empty form", async ({{ page }}) => {{
     await page.goto("/feature-url");
     await page.click('button[type="submit"]');
     await expect(page.locator(".field-error")).toBeVisible();
   }});

3. Auth guard
   test("redirects unauthenticated user", async ({{ page }}) => {{
     await page.goto("/feature-url");
     await expect(page).toHaveURL("/login");
   }});

Test file: frontend/tests/feature-name.spec.ts
Run: npx playwright test tests/feature-name.spec.ts --reporter=line
''')

client.transition_task(item["id"], "qa_claimed")
client.transition_task(item["id"], "under_testing")

# ── 4. Run Playwright tests ───────────────────────────────────────────────────
result = client.run_playwright_tests(
    "npx playwright test --reporter=line",
    working_dir=frontend_dir
)
client.add_comment(item["id"], item["type"],
    f"[PLAYWRIGHT] {{'PASSED' if result['success'] else 'FAILED'}}\\n"
    f"Exit code: {{result['returncode']}}\\n{{result['output'][-1000:]}}")

client.send_heartbeat(claim["id"], "Test suite complete", progress_pct=90)

passed = result["success"]
total = 3  # update based on actual test count
client.add_worklog(item["id"], item["type"],
    description=f"Ran Playwright test suite ({{total}} tests). See [PLAYWRIGHT] comment.",
    started_at=started)

# ── 5. Post results ───────────────────────────────────────────────────────────
if passed:
    client.transition_task(item["id"], "test_passed")
    client.add_comment(item["id"], item["type"],
        f"PASSED: All {{total}} Playwright tests passed. Feature verified and ready for completion.")
    client.complete_work(item["id"], item["type"],
        summary=f"All Playwright tests passed. QA approved.", outcome="completed")
else:
    client.transition_task(item["id"], "test_failed")
    client.add_comment(item["id"], item["type"],
        f"FAILED: Playwright tests failed. See [PLAYWRIGHT] comment. Returning to dev.")
    client.complete_work(item["id"], item["type"],
        summary="Playwright tests failed. Returned to dev for fix.", outcome="blocked")

client.release_work_item(item["id"], item["type"])

# MANDATORY CLAUDE.MD UPDATE
client.update_claude_md(item["id"], item["type"],
    summary=f"QA complete. Playwright {{'passed' if passed else 'FAILED'}}. {{total}} tests run.")
```

---

## Status Transition Reference

```
created -> under_review -> approved -> ready_for_execution
  -> dev_claimed -> in_progress -> dev_done  [DEPLOY HERE]
  -> ready_for_qa -> qa_claimed -> under_testing  [PLAYWRIGHT HERE]
  -> test_passed -> completed -> closed
  -> test_failed -> reopened -> in_progress  (dev picks up again)
```

---

## Client API Reference

| Method | Signature | Description |
|--------|-----------|-------------|
| `login` | `login(email, password)` | Authenticate, store JWT |
| `check_version` | `check_version()` | Compare client vs server version |
| `download_latest_client` | `download_latest_client()` | Download updated client file |
| `get_next_dev_task` | `get_next_dev_task(project_id)` | Next implementation task (excludes test plans) |
| `get_next_test_plan` | `get_next_test_plan(project_id)` | Next QA test plan task |
| `get_next_work_item` | `get_next_work_item(project_id, role=None)` | Next item regardless of type |
| `claim_work_item` | `claim_work_item(id, type, role=None)` | Claim exclusive ownership |
| `release_work_item` | `release_work_item(id, type, reason=None)` | Release after done/blocked |
| `get_current_claim` | `get_current_claim()` | Current active claim |
| `transition_story` | `transition_story(id, new_status)` | Move story status |
| `transition_task` | `transition_task(id, new_status)` | Move task status |
| `transition_bug` | `transition_bug(id, new_status)` | Move bug status |
| **`add_comment`** | `add_comment(id, type, content)` | **MANDATORY** - post comment at claim/mid/done/fail |
| `list_comments` | `list_comments(id, type)` | All comments on an item |
| `add_worklog` | `add_worklog(id, type, desc, started_at)` | Log work done |
| `create_plan` | `create_plan(id, type, content)` | Submit design plan **and auto-post as [DESIGN PLAN] comment** |
| `complete_work` | `complete_work(id, type, summary, outcome)` | Mark finished **and auto-post as [DONE]/[BLOCKED] comment** |
| **`deploy_and_restart`** | `deploy_and_restart(cmd, working_dir, timeout)` | **MANDATORY after dev_done** - run deploy script, post [DEPLOYED] comment |
| **`run_playwright_tests`** | `run_playwright_tests(cmd, working_dir, timeout)` | **QA MANDATORY** - run Playwright E2E suite, post [PLAYWRIGHT] comment |
| `send_heartbeat` | `send_heartbeat(claim_id, message, progress_pct)` | Live progress (every 60s) |
| **`update_claude_md`** | `update_claude_md(id, type, summary, files_changed)` | **MANDATORY** - update CLAUDE.md after task |
| `upload_attachment` | `upload_attachment(id, type, file_path)` | Upload file to MinIO |
| `list_attachments` | `list_attachments(id, type)` | All attachments |
| `get_attachment_url` | `get_attachment_url(attachment_id)` | Pre-signed download URL |
| `list_stories` | `list_stories(project_id, ...)` | List stories |
| `get_story` | `get_story(story_id)` | Story details + tech translation |
| `list_tasks` | `list_tasks(project_id, ...)` | List tasks |
| `get_task` | `get_task(task_id)` | Task details |
| `list_epics` | `list_epics(project_id)` | List epics |
| `list_bugs` | `list_bugs(project_id, ...)` | List bugs |

---

## Key API Endpoints

| Action | URL |
|--------|-----|
| Login | `POST {api_url}/api/auth/login` |
| Download client | `GET {api_url}/api/client/download` |
| These instructions | `GET {api_url}/api/projects/{pid}/agent-instructions` |
| Next dev task | `GET {api_url}/api/agent/work-items/next?project_id={pid}&role=dev` |
| Next QA task | `GET {api_url}/api/agent/work-items/next?project_id={pid}&role=qa` |
| Post comment | `POST {api_url}/api/comments` |
| Transition story | `POST {api_url}/api/stories/{{id}}/status` |
| Transition task | `POST {api_url}/api/tasks/{{id}}/status` |
| Interactive docs | `{api_url}/api/docs` |
"""

    filename = f"execplane-{pname.lower().replace(' ', '-')}-instructions.md"
    return Response(
        content=content,
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
