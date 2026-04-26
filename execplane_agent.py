#!/usr/bin/env python3
"""
ExecPlane Self-Agent
====================
Populates the ExecPlane project with requirements (stories) and bugs
derived from CLAUDE.md, then monitors for completions and updates CLAUDE.md.

Usage:
    python3 execplane_agent.py              # seed + monitor loop
    python3 execplane_agent.py --seed-only  # seed once and exit
    python3 execplane_agent.py --status     # show current status
"""
import sys
import os
import re
import json
import time
import argparse
from datetime import datetime, timezone
from pathlib import Path

# ── bootstrap execplane client ─────────────────────────────────────────────────
CLIENT_PATH = Path(__file__).parent / "backend" / "app" / "client" / "execplane_client.py"
if not CLIENT_PATH.exists():
    sys.exit(f"execplane_client.py not found at {CLIENT_PATH}")

import importlib.util
spec = importlib.util.spec_from_file_location("execplane_client", CLIENT_PATH)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
ExecPlaneClient = mod.ExecPlaneClient

# ── config ─────────────────────────────────────────────────────────────────────
API_URL    = os.getenv("EXECPLANE_API_URL", "http://localhost:8000")
EMAIL      = os.getenv("EXECPLANE_EMAIL",   "claude@execplane.local")
PASSWORD   = os.getenv("EXECPLANE_PASSWORD","Claude@123")
PROJECT_ID = os.getenv("EXECPLANE_PROJECT_ID", "9e0f687a-c809-4305-850e-6a9b601e334a")
CLAUDE_MD  = Path(__file__).parent / "CLAUDE.md"
STATE_FILE = Path(__file__).parent / ".agent_state.json"

POLL_INTERVAL = 60  # seconds between monitor cycles

# ── requirements catalogue ─────────────────────────────────────────────────────
# Each story: (title, summary, priority, status_hint)
# status_hint: "done" means already completed, "pending" means needs work
EPICS = [
    ("Core Platform Infrastructure",   "Database, auth, migrations, deploy pipeline"),
    ("AI Intake & Agent Console",      "AI-powered requirements intake and agent status monitoring"),
    ("Project Management",             "Epics, stories, tasks, bugs with full lifecycle management"),
    ("Analytics & Observability",      "Project-scoped dashboard, audit log, activity history"),
    ("Agent Integration Layer",        "Python client SDK, work claiming, worklogs, heartbeats"),
]

STORIES = [
    # ── Core Platform ──────────────────────────────────────────────────────────
    {
        "epic_hint": "Core Platform Infrastructure",
        "title": "Initial database schema and Alembic migrations",
        "summary": "Create all core tables (users, roles, projects, epics, stories, tasks, bugs, comments, activities, attachments, agent) with proper FK relationships and indexes.",
        "priority": "critical",
        "done": True,
    },
    {
        "epic_hint": "Core Platform Infrastructure",
        "title": "Seed roles and default admin/agent users",
        "summary": "Seed 7 roles (admin, po, reviewer, developer, qa, viewer, claude_agent) and default admin + Claude agent users via migration 0002.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Core Platform Infrastructure",
        "title": "JWT authentication and user management",
        "summary": "Login endpoint, JWT token issuance, current_user dependency, user CRUD, role-based access.",
        "priority": "critical",
        "done": True,
    },
    {
        "epic_hint": "Core Platform Infrastructure",
        "title": "Docker Compose deploy pipeline with Ollama health check",
        "summary": "deploy.sh: builds images, runs migrations, checks Ollama availability, pulls fallback model (qwen2.5-coder:7b) in background if no models exist.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Core Platform Infrastructure",
        "title": "Validate Docker images after dashboard/audit deploy",
        "summary": "Rebuild and smoke-test all containers. Verify: dashboard project selector, audit log page, epic activity tab, Python client download endpoint, worklog API.",
        "priority": "medium",
        "done": False,
    },
    # ── AI Intake ──────────────────────────────────────────────────────────────
    {
        "epic_hint": "AI Intake & Agent Console",
        "title": "AI requirements intake wizard (analyse + create)",
        "summary": "3-step wizard: paste raw requirements → AI analyses with confidence scores → user reviews → create stories/tasks/bugs. Backend: /api/ai/intake and /api/ai/intake/create. Model auto-selection from Ollama.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "AI Intake & Agent Console",
        "title": "Agent status console with live heartbeat",
        "summary": "AgentsTab shows all claude_agent users with last heartbeat, status (online/idle/offline), current claim. Auto-refreshes every 30s. Backend: /api/agent/agents/status.",
        "priority": "medium",
        "done": True,
    },
    {
        "epic_hint": "AI Intake & Agent Console",
        "title": "Filter AI intake assignees by project members",
        "summary": "When creating items from intake, only show users who are members of the selected project in the assignee dropdown.",
        "priority": "medium",
        "done": True,
    },
    # ── Project Management ─────────────────────────────────────────────────────
    {
        "epic_hint": "Project Management",
        "title": "Epic CRUD with assignee and activity logging",
        "summary": "Epics with name, description, status, priority, assignee_id (FK users). Inline edit/delete on detail page. Activity logged on create/update. Migration 0005.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Project Management",
        "title": "Story form: link story to epic",
        "summary": "StoryFormPage shows epic dropdown populated from project epics. Epic options must show epic.name (was broken showing blank due to e.title vs e.name).",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Project Management",
        "title": "Project Members tab with role management",
        "summary": "ProjectDetailPage Members tab lists all project members with role, join date. Admin can add/remove members.",
        "priority": "medium",
        "done": True,
    },
    {
        "epic_hint": "Project Management",
        "title": "Story/Task/Bug status machines with valid transitions",
        "summary": "Status transitions enforced on backend: story (draft→under_review→approved→ready_for_execution→in_progress→done), task and bug similar flows. Reopen logic for bugs.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Project Management",
        "title": "Bulk story upload from CSV/structured input",
        "summary": "Allow uploading multiple stories at once. Backend bulk_upload.py. Frontend wizard step for bulk import.",
        "priority": "low",
        "done": False,
    },
    # ── Analytics & Observability ──────────────────────────────────────────────
    {
        "epic_hint": "Analytics & Observability",
        "title": "Project-scoped dashboard with analytics stats",
        "summary": "Dashboard with project selector. Shows: epics, stories, tasks, bugs, members, agents counts. Quality row (completion rate, open bugs, critical bugs). Recent activity feed embedded in stats response.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Analytics & Observability",
        "title": "Audit Log page with filters",
        "summary": "/audit page: full activity table with timestamp, actor (agent badge), action (color-coded), type, change (from→to). Filter by work_item_type and actor_type. Clickable rows navigate to item.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Analytics & Observability",
        "title": "Epic detail Activity tab",
        "summary": "Epic detail page has Activity tab showing ActivityLog component with all changes to the epic (status, assignee, description changes logged via log_activity).",
        "priority": "medium",
        "done": True,
    },
    {
        "epic_hint": "Analytics & Observability",
        "title": "Story/Task/Bug detail activity history",
        "summary": "Each work item detail page should show an Activity tab similar to epics, listing all changes made to the item.",
        "priority": "medium",
        "done": False,
    },
    # ── Agent Integration ──────────────────────────────────────────────────────
    {
        "epic_hint": "Agent Integration Layer",
        "title": "Python client SDK with full API coverage",
        "summary": "execplane_client.py: auth, version check, list/get projects/epics/stories/tasks/bugs, get_next_work_item, claim/release, status transitions, worklogs, comments, heartbeat, plan, complete_work. help() method lists all functions.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Agent Integration Layer",
        "title": "Client download endpoint and version check",
        "summary": "GET /api/client/download serves execplane_client.py as file download. GET /api/client/version?client_version=X returns needs_update flag using semver comparison.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Agent Integration Layer",
        "title": "Worklog system (started_at, ended_at, description)",
        "summary": "worklogs table: work_item_id, work_item_type, agent_id, description, started_at, ended_at. POST /api/worklogs to create, GET /api/worklogs?work_item_id=&work_item_type= to list. Migration 0006.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Agent Integration Layer",
        "title": "Work claiming enforcement — agents must claim before working",
        "summary": "Agents call claim_work_item() before any status transition. Backend validates active claim exists. claim tracks agent_id, started_at, last_heartbeat, status_message, progress_pct.",
        "priority": "high",
        "done": True,
    },
    {
        "epic_hint": "Agent Integration Layer",
        "title": "Integration tab Python client section in project settings",
        "summary": "ProjectIntegrationTab shows Python Client card with: download button → /api/client/download, version badge (v1.0.0), inline code snippet for quick-start, updated Agent Setup Guide markdown.",
        "priority": "medium",
        "done": True,
    },
    {
        "epic_hint": "Agent Integration Layer",
        "title": "Worklog viewer in UI per work item",
        "summary": "Story/Task/Bug detail pages should show a Worklogs section listing all agent worklogs: who worked, when (started/ended), what they did. Helps humans review agent work.",
        "priority": "medium",
        "done": False,
    },
    {
        "epic_hint": "Agent Integration Layer",
        "title": "Self-seeding agent script for ExecPlane project",
        "summary": "execplane_agent.py: logs in as Claude agent, creates epics/stories/bugs in ExecPlane, monitors for completions, updates CLAUDE.md with current status. Runs as a loop.",
        "priority": "medium",
        "done": False,
    },
]

BUGS = [
    {
        "title": "[FIXED] Epic names blank in ProjectDetailPage",
        "description": "Epic links on project detail page were invisible because code used `epic.title` but API returns `epic.name`. Fixed to `epic.name` in ProjectDetailPage.tsx:113.",
        "priority": "high",
        "done": True,
    },
    {
        "title": "[FIXED] Story form epic dropdown showing blank options",
        "description": "Epic dropdown in StoryFormPage used `e.title` but API returns `e.name`. Fixed to `e.name` in StoryFormPage.tsx:82.",
        "priority": "high",
        "done": True,
    },
    {
        "title": "[FIXED] Dashboard recent activity feed empty",
        "description": "Separate activitiesApi.listGlobal() call was failing silently. Fixed by embedding recent_activities directly in DashboardStats response.",
        "priority": "high",
        "done": True,
    },
    {
        "title": "[FIXED] deploy.sh health check returning 404",
        "description": "Script was checking /api/health but backend only has /health. Fixed health check URL to http://localhost:8000/health.",
        "priority": "medium",
        "done": True,
    },
    {
        "title": "[FIXED] Ollama model pull blocking deploy script",
        "description": "docker exec was synchronous, blocking deploy until pull finished. Fixed with docker exec -d (detached) for background pull.",
        "priority": "medium",
        "done": True,
    },
    {
        "title": "Worklogs not visible in story/task/bug detail UI",
        "description": "WorkLog records are created via API but there is no UI section in StoryDetailPage, TaskDetailPage, or BugDetailPage to display them. Agent work is invisible to humans in the UI.",
        "priority": "medium",
        "done": False,
    },
    {
        "title": "Activity history missing from story/task/bug detail pages",
        "description": "Epic detail has an Activity tab but Story, Task, and Bug detail pages do not. Status changes, assignment changes, etc. are not visible per-item.",
        "priority": "medium",
        "done": False,
    },
]

# ── helpers ─────────────────────────────────────────────────────────────────────
def load_state() -> dict:
    if STATE_FILE.exists():
        return json.loads(STATE_FILE.read_text())
    return {"epics": {}, "stories": {}, "bugs": {}, "seeded_at": None}

def save_state(state: dict):
    STATE_FILE.write_text(json.dumps(state, indent=2))

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def get_status_for_type(item_type: str, done: bool, default_pending: str) -> str:
    if done:
        if item_type == "story": return "done"
        if item_type == "bug":   return "done"
    return default_pending

# ── core seeding ───────────────────────────────────────────────────────────────
def seed(client: ExecPlaneClient, state: dict) -> dict:
    print(f"\n{'='*60}")
    print("  ExecPlane Self-Agent — Seeding Requirements")
    print(f"  Project: {PROJECT_ID}")
    print(f"  Time: {now_iso()}")
    print(f"{'='*60}\n")

    # 1. Create epics
    print("► Creating epics...")
    for epic_name, epic_desc in EPICS:
        if epic_name in state["epics"]:
            print(f"  [skip] {epic_name}")
            continue
        try:
            result = client._post("/api/epics/", {
                "project_id": PROJECT_ID,
                "name": epic_name,
                "description": epic_desc,
                "status": "active",
                "priority": "medium",
            })
            state["epics"][epic_name] = result["id"]
            print(f"  [created] {epic_name} → {result['id']}")
        except Exception as e:
            print(f"  [error] {epic_name}: {e}")
        time.sleep(0.3)

    save_state(state)

    # 2. Create stories
    print("\n► Creating stories...")
    for story in STORIES:
        title = story["title"]
        if title in state["stories"]:
            print(f"  [skip] {title[:60]}")
            continue

        epic_id = state["epics"].get(story["epic_hint"])
        payload = {
            "project_id": PROJECT_ID,
            "business_title": title,
            "business_summary": story["summary"],
            "priority": story["priority"],
            "criticality": "medium",
        }
        if epic_id:
            payload["epic_id"] = epic_id

        try:
            result = client._post("/api/stories/", payload)
            story_id = result["id"]
            state["stories"][title] = {"id": story_id, "done": story["done"]}
            print(f"  [created] {title[:60]} → {story_id}")

            # Advance status if done
            if story["done"]:
                _advance_story_to_done(client, story_id)
        except Exception as e:
            print(f"  [error] {title[:60]}: {e}")
        time.sleep(0.3)

    save_state(state)

    # 3. Create bugs
    print("\n► Creating bugs...")
    for bug in BUGS:
        title = bug["title"]
        if title in state["bugs"]:
            print(f"  [skip] {title[:60]}")
            continue
        payload = {
            "project_id": PROJECT_ID,
            "title": title,
            "description": bug["description"],
            "priority": bug["priority"],
            "severity": bug["priority"],
        }
        try:
            result = client._post("/api/bugs/", payload)
            bug_id = result["id"]
            state["bugs"][title] = {"id": bug_id, "done": bug["done"]}
            print(f"  [created] {title[:60]} → {bug_id}")

            if bug["done"]:
                _advance_bug_to_done(client, bug_id)
        except Exception as e:
            print(f"  [error] {title[:60]}: {e}")
        time.sleep(0.3)

    save_state(state)
    state["seeded_at"] = now_iso()
    save_state(state)
    print(f"\n✓ Seeding complete at {state['seeded_at']}\n")
    return state


def _advance_story_to_done(client: ExecPlaneClient, story_id: str):
    """Walk story through required status transitions to reach done."""
    transitions = [
        "under_review", "approved", "ready_for_execution", "in_progress", "done",
    ]
    for status in transitions:
        try:
            client._post(f"/api/stories/{story_id}/status", {"status": status})
            time.sleep(0.1)
        except Exception:
            pass  # already at or past this status


def _advance_bug_to_done(client: ExecPlaneClient, bug_id: str):
    """Walk bug through required status transitions to reach done."""
    transitions = ["triaged", "ready_for_execution", "in_progress", "fixed", "in_qa", "done"]
    for status in transitions:
        try:
            client._post(f"/api/bugs/{bug_id}/status", {"status": status})
            time.sleep(0.1)
        except Exception:
            pass


# ── monitor + CLAUDE.md sync ───────────────────────────────────────────────────
def count_items(state: dict) -> tuple:
    total_stories  = len(state["stories"])
    done_stories   = sum(1 for v in state["stories"].values() if v.get("done"))
    total_bugs     = len(state["bugs"])
    done_bugs      = sum(1 for v in state["bugs"].values() if v.get("done"))
    return total_stories, done_stories, total_bugs, done_bugs


def sync_claude_md(state: dict):
    """Update CLAUDE.md with current agent seeding status."""
    total_s, done_s, total_b, done_b = count_items(state)
    pending_stories = [t for t, v in state["stories"].items() if not v.get("done")]
    pending_bugs    = [t for t, v in state["bugs"].items()    if not v.get("done")]

    agent_section = f"""
## Agent Seeding Status
_Last updated by execplane_agent.py — {now_iso()}_

### Stories: {done_s}/{total_s} done
### Bugs: {done_b}/{total_b} done

### Pending Stories
{chr(10).join(f'- {t}' for t in pending_stories) or '- (all done)'}

### Pending Bugs
{chr(10).join(f'- {t}' for t in pending_bugs) or '- (all done)'}
"""

    content = CLAUDE_MD.read_text()
    # Replace existing agent section if present, else append
    if "## Agent Seeding Status" in content:
        content = re.sub(
            r"\n## Agent Seeding Status.*",
            agent_section,
            content,
            flags=re.DOTALL,
        )
    else:
        content = content.rstrip() + "\n" + agent_section

    CLAUDE_MD.write_text(content)
    print(f"  ✓ CLAUDE.md updated ({done_s}/{total_s} stories, {done_b}/{total_b} bugs done)")


def monitor_loop(client: ExecPlaneClient, state: dict):
    """Poll for completed items and sync CLAUDE.md."""
    print(f"\n► Monitoring loop started (interval={POLL_INTERVAL}s). Ctrl-C to stop.\n")
    while True:
        try:
            changed = False

            # Check stories
            for title, info in list(state["stories"].items()):
                if info.get("done"):
                    continue
                try:
                    s = client.get_story(info["id"])
                    if s.get("status") == "done":
                        state["stories"][title]["done"] = True
                        print(f"  [done] story: {title[:60]}")
                        changed = True
                except Exception:
                    pass

            # Check bugs
            for title, info in list(state["bugs"].items()):
                if info.get("done"):
                    continue
                try:
                    b = client.get_bug(info["id"])
                    if b.get("status") == "done":
                        state["bugs"][title]["done"] = True
                        print(f"  [done] bug: {title[:60]}")
                        changed = True
                except Exception:
                    pass

            if changed:
                save_state(state)
                sync_claude_md(state)

            total_s, done_s, total_b, done_b = count_items(state)
            print(f"[{now_iso()[:19]}] stories {done_s}/{total_s} | bugs {done_b}/{total_b}")

            time.sleep(POLL_INTERVAL)

        except KeyboardInterrupt:
            print("\n► Monitor stopped.")
            break


def show_status(state: dict):
    total_s, done_s, total_b, done_b = count_items(state)
    print(f"\nStories: {done_s}/{total_s} done")
    print(f"Bugs:    {done_b}/{total_b} done")
    print(f"\nPending stories:")
    for t, v in state["stories"].items():
        if not v.get("done"):
            print(f"  - {t[:70]}")
    print(f"\nPending bugs:")
    for t, v in state["bugs"].items():
        if not v.get("done"):
            print(f"  - {t[:70]}")


# ── main ───────────────────────────────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed-only", action="store_true", help="Seed items then exit")
    parser.add_argument("--status",    action="store_true", help="Show current status and exit")
    parser.add_argument("--reset",     action="store_true", help="Clear state and re-seed everything")
    args = parser.parse_args()

    state = load_state()

    if args.status:
        show_status(state)
        return

    if args.reset and STATE_FILE.exists():
        STATE_FILE.unlink()
        state = load_state()
        print("State reset.")

    # Login
    client = ExecPlaneClient(API_URL)
    print(f"Logging in as {EMAIL}...")
    client.login(EMAIL, PASSWORD)
    print("✓ Authenticated\n")

    # Seed
    state = seed(client, state)
    sync_claude_md(state)

    if args.seed_only:
        show_status(state)
        return

    # Monitor
    monitor_loop(client, state)


if __name__ == "__main__":
    main()
