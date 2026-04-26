## Active Project
- Project Name: execution-mesh
- Project Path: /Users/puneetsharma/Workspace/projects/ai-lab/execution-mesh
- ExecPlane Project ID: 9e0f687a-c809-4305-850e-6a9b601e334a

## Active Scope
- Feature: Intake File Upload + Test Plan Generation + Dev/QA Agent Assignment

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
- IntakeFormStep, IntakeReviewStep, IntakePage wizard
- AgentsTab with live heartbeat status + 30s auto-refresh
- UserManagementPage enhanced with Tabs + Type indicator (human vs agent)
- App.tsx route /intake added
- Sidebar.tsx AI Intake nav entry added
- All 17 backend tests passing
- Epic assignee_id column + migration 0005 applied
- Epic name shown in ProjectDetailPage (was epic.title bug → fixed to epic.name)
- deploy.sh: Ollama container check + background model pull (qwen2.5-coder:7b fallback)
- deploy.sh: health check URL fixed to /health (not /api/health)
- Dashboard: project selector dropdown, flat DashboardStats schema, epics/stories/tasks/bugs/members/agents stat cards, quality row, recent activity feed
- Dashboard: backend service updated (project-scoped activities, members/agents count, bugs_by_status)
- Audit Log page at /audit: table of all activities, filter by item type + actor type, colour-coded action badges, links to items
- Epic detail: Activity tab added (ActivityLog component)
- Sidebar: Audit Log link added
- WorkItemType.EPIC added to core/enums.py
- log_activity calls added to epic create/update

- Intake: file upload (.txt/.md drag-drop or browse) → reads client-side → populates requirements textarea
- Intake: INTAKE_PROMPT updated to generate test_plan items for every task
- Intake: auto-fetches project claude_agent members, splits into dev_agents (no qa/test in email) and qa_agents
- Intake: test_plan items created as tasks with "Test Plan: " prefix, assigned to QA agent
- Backend schemas: test_plan added as valid type in IntakeItemBase and CreatedItemRef
- Python client v3.0.0: DevAgentClient + QAAgentClient subclasses, get_next_dev_task, get_next_test_plan, list_tasks_by_role, role param on get_next_work_item
- Intake: BRD file also uploaded to MinIO as project attachment (work_item_type=project, attachment_type=requirement); shows green checkmark when saved
- Audit page: added "Project Uploads" tab with project dropdown showing all BRD/requirement files uploaded per project with download links
- User Management: added "Projects" action per user row → opens modal with all projects as checkboxes; toggle adds/removes membership instantly; works for both human users and agents
- Backend: GET /api/users/{user_id}/projects returns all project memberships for a user
- Integration tab: full Agent Setup Guide updated for v3.0.0 — Dev agent workflow (get requirements → design/plan → implement → dev_done) and QA agent workflow (get test plan → write test steps → run tests → test_passed/test_failed)
- Integration tab: on-page quick setup shows both DevAgentClient and QAAgentClient code snippets
- Backend client router: CLIENT_VERSION updated 1.0.0 → 3.0.0; /api/client/version now returns 3.0.0
- Intake large-doc fix: call_ollama now passes num_ctx=16384 + num_predict=4096 + temperature=0.1; timeout raised to 300s
- Intake chunking: requirements >4500 chars are split at paragraph boundaries into overlapping chunks; each chunk analysed separately; results merged with offset temp_ids; combined summary counts all types
- JSON repair: _extract_json() tries direct parse → regex extraction → truncation repair before raising HTTPException; replace all json.loads calls in service
- Intake debug panel: IntakeAnalyseResponse now includes chunks[] (per-chunk debug) and warnings[]; IntakeReviewStep shows collapsible OllamaDebugPanel — grey when ok, amber when warnings, shows model, chunks processed, chars, items found per chunk, and any raw error preview
- CRITICAL FIX: call_ollama rewritten to use httpx streaming (stream=True, aiter_lines()) — num_ctx=4096 (was 16384 causing CPU OOM/timeout), num_predict=2000, read timeout=60s per chunk (not 300s total). Fixes 100% timeout failure on CPU-only qwen2.5-coder:7b.
- INTAKE_PROMPT simplified from ~400 words to ~100 words (removed assignee_pool/dev_agents_list/qa_agents_list from prompt); _analyse_chunk signature updated accordingly
- Test plans moved to post-processing loop (no extra Ollama call) — mirror each task as test_plan item; saves ~100s per intake run
- DEPLOYED and VERIFIED: intake now returns items successfully (tested 2026-04-21)

- Bulk CSV Upload: new page at /bulk-upload — upload CSV (type,ref,parent_ref,title,description,priority), Ollama refines each item (better title, expanded description, acceptance criteria), user reviews original vs AI-enhanced side-by-side, approves individual items, creates approved items in DB ready for agent work
- Backend: POST /api/ai/bulk-review (AI refine), POST /api/ai/bulk-create (create approved), BulkCsvItem/BulkReviewedItem/BulkReviewResponse schemas
- Frontend: BulkUploadPage.tsx replaced — CSV drop/paste, parse preview, ReviewCard with expand/edit/approve, batch size 8 items per Ollama call, LoadingOverlay during analysis, loading state during create
- Nginx: proxy_read_timeout 120s for /api, 600s for /api/ai (fixes Ollama 504 Gateway Timeout)
- Intake chunking: CHUNK_SIZE reduced to 2000 chars, read timeout raised to 120s per chunk (fixes TTFT exceeding 60s on CPU)
- DB rollback fix: db.rollback() added in except blocks of create_from_bulk() and create_from_intake() to prevent cascade failures when one item creation fails
- Project detail page: separate limit=500 queries for real story/bug counts (was using display limit of 5); backend max limit raised from 200→500 for stories/bugs/tasks routers
- DEPLOYED and VERIFIED: project detail page now shows correct totals (e.g. 53 Stories, 10 Bugs)

### In Progress
- (none)

### Pending
- Docker image build + validation after dashboard/audit deploy

## Infra Notes
- Ollama: infra-ollama:11434 (from ai-infra stack)
- Postgres: infra-postgres:5432 (from ai-infra stack)
- No new infra added locally
- Ollama model pull (qwen2.5-coder:7b) runs in background on deploy

## Key Files
### Backend
- backend/app/core/enums.py — added WorkItemType.EPIC
- backend/app/dashboard/schemas.py — new flat DashboardStats schema
- backend/app/dashboard/service.py — project-scoped stats + recent activities
- backend/app/epics/model.py — assignee_id FK + relationship
- backend/app/epics/schemas.py — assignee_id in EpicCreate/Update/Out + AssigneeInfo
- backend/app/epics/service.py — log_activity on create/update, actor_id in update
- backend/app/epics/router.py — passes actor_id to update_epic
- backend/alembic/versions/0005_epic_assignee.py — migration (applied)

### Frontend
- frontend/src/api/dashboard.ts — updated DashboardStats type + project_id param
- frontend/src/pages/dashboard/DashboardPage.tsx — project selector + 6 stat cards + quality row + activity feed
- frontend/src/pages/epics/EpicDetailPage.tsx — assignee selector + Activity tab
- frontend/src/pages/audit/AuditPage.tsx — NEW: full audit log table
- frontend/src/pages/projects/ProjectDetailPage.tsx — epic.name fix (was epic.title)
- frontend/src/types/project.types.ts — Epic type updated (name, assignee_id, assignee)
- frontend/src/App.tsx — /audit route added
- frontend/src/layout/Sidebar.tsx — Audit Log nav item added

## Resume Instructions
- All code complete. Rebuild and validate in browser.
- deploy.sh handles migration automatically (alembic upgrade head on start)
- Test: Dashboard project selector, Audit Log page, Epic detail Activity tab, Bulk CSV Upload (/bulk-upload), Project detail page counts

## Agent Seeding Status
_Last updated by execplane_agent.py — 2026-04-15T18:01:09.554178+00:00_

### Stories: 23/26 done
### Bugs: 9/9 done

### Pending Stories
- Validate Docker images after dashboard/audit deploy
- Bulk story upload from CSV/structured input
- Self-seeding agent script for ExecPlane project

### Pending Bugs
- (all done)
