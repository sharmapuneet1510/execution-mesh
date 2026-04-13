# Project-Level Access Control

**Date:** 2026-04-13  
**Status:** Approved  

## Problem

All users and agents currently have access to every project, its stories, tasks, and bugs. There is no way to restrict a `claude_agent` or a human user to only the projects they should work on. Assignee dropdowns show all users regardless of project relevance.

## Goals

- Every resource (project, story, task, bug) is hidden from users who are not members of that project.
- Agents only pick up work items from projects they are explicitly assigned to.
- Assignee dropdowns in intake and work item forms show only project members.
- Admins always have access to all projects without needing explicit membership.
- Only admins can manage project membership.

## Non-Goals

- Per-project roles or permission levels (membership grants access; the user's system role governs what they can do).
- Membership audit log.
- Self-service membership requests.

---

## Data Model

### New table: `project_members`

| Column | Type | Notes |
|--------|------|-------|
| `project_id` | UUID FK → `projects.id` | PK (composite) |
| `user_id` | UUID FK → `users.id` | PK (composite) |
| `added_by` | UUID FK → `users.id` | who added this member |
| `added_at` | timestamptz | default `now()` |

- Composite PK `(project_id, user_id)` prevents duplicates and enables fast lookup.
- Cascade-delete when the parent project is deleted.
- Admin users bypass this table entirely via role check in code — no rows needed for them.

---

## Backend

### New file: `app/projects/membership.py`

Two exports:

**`get_accessible_project_ids(db, user) → set[UUID]`**  
Returns the set of project IDs the user may access.  
- If `user.role.name == "admin"`: query all project IDs.  
- Otherwise: query `project_members.project_id WHERE user_id = user.id`.  
Used to filter list endpoints.

**`require_project_member(get_project_id_fn)`**  
FastAPI dependency factory. Accepts a callable that extracts `project_id` from the request (path param or query param). Returns a dependency that:
1. Resolves `project_id`.
2. Calls `get_accessible_project_ids` (or a direct membership check).
3. Raises `HTTP 403` if the user is not a member and is not admin.

Follows the same pattern as the existing `require_roles(ADMIN_ROLES)` dependency.

### New endpoints (admin-only)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/projects/{id}/members` | List members of a project (includes role info) |
| `POST` | `/api/projects/{id}/members` | Add a user to a project — body: `{ user_id }` |
| `DELETE` | `/api/projects/{id}/members/{user_id}` | Remove a user from a project |

### Modified endpoints

| Endpoint | Change |
|----------|--------|
| `GET /api/projects/` | Filter results to `get_accessible_project_ids` |
| `GET /api/projects/{id}` | Apply `require_project_member` |
| `PATCH /api/projects/{id}` | Apply `require_project_member` |
| `DELETE /api/projects/{id}` | Apply `require_project_member` (admin-only remains) |
| `GET /api/stories/` | Filter by accessible project IDs |
| `GET /api/stories/{id}` | Check story's `project_id` against accessible set |
| `PATCH /api/stories/{id}` | Same |
| `DELETE /api/stories/{id}` | Same |
| `GET /api/tasks/` | Filter by accessible project IDs |
| `GET /api/tasks/{id}` | Check task's `project_id` |
| `PATCH /api/tasks/{id}` | Same |
| `GET /api/bugs/` | Filter by accessible project IDs |
| `GET /api/bugs/{id}` | Check bug's `project_id` |
| `PATCH /api/bugs/{id}` | Same |
| `GET /api/agent/work-items/next` | `project_id` becomes required query param; check agent membership; return `400` if omitted, `403` if not a member |
| `POST /api/agent/work-items/{id}/claim` | Verify agent is a member of the work item's project before allowing claim |

### Assignee validation

When a story, task, or bug is created or updated with an `assignee_id`, validate that the assignee is a member of the item's project (or is admin). Return `HTTP 422` with a clear message if not.

---

## Frontend

### Project Members UI (Admin only)

Location: new "Members" tab on the Project detail page.  

- Lists current members: avatar, name, email, role badge, "Remove" button.
- "+ Add Member" button opens a modal with a user dropdown (all active users, excluding those already members).
- Remove action calls `DELETE /api/projects/{id}/members/{user_id}`.
- Tab is hidden for non-admin users.

### Filtered assignee dropdowns

**`IntakeFormStep.tsx`**  
- Currently loads all users and excludes `claude_agent`.  
- Change: once a project is selected, fetch `GET /api/projects/{project_id}/members`.  
- Show all members (human and agent) in the assignee list — agents are valid assignees from intake.  
- If no project is selected, assignee list is empty/disabled.

**Story create/edit forms and task create/edit forms**  
- Same change: load members of the work item's project instead of all users.

### Agent Console

- `GET /api/agent/work-items/next` now requires `project_id`.  
- The Agent Console page must include a project selector and pass the selected `project_id` in the query.  
- If no project is selected, the "Get Next Work Item" action is disabled.

---

## Migration

One new Alembic migration:
1. Create `project_members` table with composite PK and FK constraints.
2. No data backfill — existing projects start with no members (admin access is role-based, so admins are unaffected immediately).

> **Note:** After deploying, an admin must explicitly add members to each project before non-admin users can see those projects.

---

## Error Responses

| Scenario | HTTP status | Message |
|----------|-------------|---------|
| Non-member accesses project/story/task/bug | 403 | "Access denied" |
| Agent queries next work item without `project_id` | 400 | "`project_id` is required" |
| Agent not a member of specified project | 403 | "Agent is not a member of this project" |
| Assignee not a member of the work item's project | 422 | "Assignee is not a member of this project" |
| Non-admin tries to manage members | 403 | "Admin access required" |
