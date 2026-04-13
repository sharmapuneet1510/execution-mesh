# Project-Level Access Control Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gate every project resource (stories, tasks, bugs) behind project membership so only members can see or be assigned to items in that project.

**Architecture:** A `project_members` join table drives all access. A `get_accessible_project_ids(db, user)` helper (admin bypass built in) is called at the router layer to filter lists and guard item-level fetches. The agent `get_next_work_item` endpoint gains a required `project_id` param scoped to the agent's membership.

**Tech Stack:** FastAPI, SQLAlchemy 2, Alembic, PostgreSQL, React/TypeScript, TanStack Query

---

## File Map

**Created:**
- `backend/app/projects/membership.py` — `ProjectMember` model, `get_accessible_project_ids`, `require_project_member`
- `backend/alembic/versions/0004_project_members.py` — migration
- `backend/tests/test_membership.py` — unit tests
- `frontend/src/pages/projects/ProjectMembersTab.tsx` — members management UI

**Modified:**
- `backend/app/main.py` — import `ProjectMember` model
- `backend/app/projects/schemas.py` — add `ProjectMemberOut`, `ProjectMemberAdd`
- `backend/app/projects/service.py` — filter `list_projects`, add `list_members`, `add_member`, `remove_member`
- `backend/app/projects/router.py` — access control on existing endpoints + 3 new member endpoints
- `backend/app/stories/service.py` — accept `accessible_project_ids`, validate assignee
- `backend/app/stories/router.py` — pass accessible IDs, item-level guard
- `backend/app/tasks/service.py` — same pattern as stories
- `backend/app/tasks/router.py` — same pattern as stories
- `backend/app/bugs/service.py` — same pattern as stories
- `backend/app/bugs/router.py` — same pattern as stories
- `backend/app/agent/service.py` — accept `project_id`, filter work items to that project
- `backend/app/agent/router.py` — require `project_id` query param, check membership
- `frontend/src/api/projects.ts` — add member CRUD methods
- `frontend/src/api/agent.ts` — add `project_id` param to `getNext`
- `frontend/src/pages/projects/ProjectDetailPage.tsx` — add Members tab
- `frontend/src/pages/intake/IntakeFormStep.tsx` — filter assignees by project members
- `frontend/src/pages/agentConsole/AgentConsolePage.tsx` — add project selector

---

### Task 1: Database migration — create project_members table

**Files:**
- Create: `backend/alembic/versions/0004_project_members.py`

- [ ] **Step 1: Write the migration file**

```python
# backend/alembic/versions/0004_project_members.py
"""add project_members table

Revision ID: 0004
Revises: 0003
Create Date: 2026-04-13

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "project_members",
        sa.Column("project_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("added_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "added_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["added_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("project_id", "user_id"),
    )
    op.create_index("ix_project_members_user_id", "project_members", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_project_members_user_id", table_name="project_members")
    op.drop_table("project_members")
```

- [ ] **Step 2: Run the migration inside the backend container**

```bash
docker exec execplane-backend alembic upgrade head
```

Expected output ends with:
```
INFO  [alembic.runtime.migration] Running upgrade 0003 -> 0004, add project_members table
```

- [ ] **Step 3: Verify the table exists**

```bash
docker exec infra-postgres psql -U postgres -d execplane -c "\d project_members"
```

Expected: table listed with columns `project_id`, `user_id`, `added_by`, `added_at`.

- [ ] **Step 4: Commit**

```bash
git add backend/alembic/versions/0004_project_members.py
git commit -m "feat: add project_members migration"
```

---

### Task 2: ProjectMember model + membership helpers

**Files:**
- Create: `backend/app/projects/membership.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_membership.py`

- [ ] **Step 1: Write the failing tests**

```python
# backend/tests/test_membership.py
import pytest
import uuid
from unittest.mock import MagicMock, patch


def _make_user(role_name="developer"):
    u = MagicMock()
    u.id = uuid.uuid4()
    u.role = MagicMock()
    u.role.name = role_name
    return u


def test_admin_gets_all_project_ids():
    from app.projects.membership import get_accessible_project_ids

    db = MagicMock()
    user = _make_user("admin")

    pid1, pid2 = uuid.uuid4(), uuid.uuid4()

    row1 = MagicMock(); row1.id = pid1
    row2 = MagicMock(); row2.id = pid2
    db.query.return_value.all.return_value = [row1, row2]

    result = get_accessible_project_ids(db, user)
    assert pid1 in result
    assert pid2 in result


def test_member_gets_own_project_ids():
    from app.projects.membership import get_accessible_project_ids, ProjectMember

    db = MagicMock()
    user = _make_user("developer")

    pid = uuid.uuid4()
    row = MagicMock(); row.project_id = pid
    db.query.return_value.filter.return_value.all.return_value = [row]

    result = get_accessible_project_ids(db, user)
    assert pid in result


def test_non_member_gets_empty_set():
    from app.projects.membership import get_accessible_project_ids

    db = MagicMock()
    user = _make_user("developer")
    db.query.return_value.filter.return_value.all.return_value = []

    result = get_accessible_project_ids(db, user)
    assert result == set()


def test_user_with_no_role_gets_empty_set():
    from app.projects.membership import get_accessible_project_ids

    db = MagicMock()
    user = MagicMock()
    user.role = None
    db.query.return_value.filter.return_value.all.return_value = []

    result = get_accessible_project_ids(db, user)
    assert result == set()
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
docker exec execplane-backend python -m pytest tests/test_membership.py -v 2>&1 | tail -20
```

Expected: `ModuleNotFoundError` or `ImportError` — membership.py doesn't exist yet.

- [ ] **Step 3: Create membership.py**

```python
# backend/app/projects/membership.py
import uuid
from datetime import datetime, timezone
from typing import Set

from fastapi import Depends, HTTPException
from sqlalchemy import Column, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Session, relationship

from app.database import Base, get_db
from app.dependencies import get_current_user
from app.users.model import User


class ProjectMember(Base):
    __tablename__ = "project_members"

    project_id = Column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        primary_key=True,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    added_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    added_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    user = relationship("User", foreign_keys=[user_id])
    adder = relationship("User", foreign_keys=[added_by])


def get_accessible_project_ids(db: Session, user: User) -> Set[uuid.UUID]:
    """Return all project IDs accessible to the user. Admins get all projects."""
    if user.role and user.role.name == "admin":
        from app.projects.model import Project
        return {row.id for row in db.query(Project.id).all()}
    rows = (
        db.query(ProjectMember.project_id)
        .filter(ProjectMember.user_id == user.id)
        .all()
    )
    return {row.project_id for row in rows}


def require_project_member():
    """
    FastAPI dependency factory. Raises 403 if the current user is not a member
    of the project identified by the `project_id` path/query parameter.
    Admin users always pass.
    """
    def dep(
        project_id: uuid.UUID,
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user),
    ) -> User:
        accessible = get_accessible_project_ids(db, current_user)
        if project_id not in accessible:
            raise HTTPException(status_code=403, detail="Access denied")
        return current_user

    return dep
```

- [ ] **Step 4: Register the model in main.py**

Add this import line with the other model imports in `backend/app/main.py`:

```python
import app.projects.membership  # noqa  # registers ProjectMember with Base
```

Place it after the existing `import app.projects.model  # noqa` line (add that line too if it doesn't exist — the projects model is currently imported indirectly).

- [ ] **Step 5: Run the tests to verify they pass**

```bash
docker exec execplane-backend python -m pytest tests/test_membership.py -v 2>&1 | tail -20
```

Expected:
```
tests/test_membership.py::test_admin_gets_all_project_ids PASSED
tests/test_membership.py::test_member_gets_own_project_ids PASSED
tests/test_membership.py::test_non_member_gets_empty_set PASSED
tests/test_membership.py::test_user_with_no_role_gets_empty_set PASSED
4 passed
```

- [ ] **Step 6: Commit**

```bash
git add backend/app/projects/membership.py backend/app/main.py backend/tests/test_membership.py
git commit -m "feat: add ProjectMember model and membership helpers"
```

---

### Task 3: Project member schemas + service functions

**Files:**
- Modify: `backend/app/projects/schemas.py`
- Modify: `backend/app/projects/service.py`

- [ ] **Step 1: Add member schemas to projects/schemas.py**

Append to the bottom of `backend/app/projects/schemas.py`:

```python
class ProjectMemberAdd(BaseModel):
    user_id: uuid.UUID


class ProjectMemberUserOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: Optional[str] = None
    role: Optional[str] = None  # role name string

    class Config:
        from_attributes = True


class ProjectMemberOut(BaseModel):
    project_id: uuid.UUID
    user_id: uuid.UUID
    added_at: datetime
    user: ProjectMemberUserOut

    class Config:
        from_attributes = True
```

- [ ] **Step 2: Add member service functions to projects/service.py**

Append to the bottom of `backend/app/projects/service.py`:

```python
def list_members(db: Session, project_id: uuid.UUID):
    from app.projects.membership import ProjectMember
    members = (
        db.query(ProjectMember)
        .filter(ProjectMember.project_id == project_id)
        .all()
    )
    result = []
    for m in members:
        user = m.user
        result.append({
            "project_id": m.project_id,
            "user_id": m.user_id,
            "added_at": m.added_at,
            "user": {
                "id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "role": user.role.name if user.role else None,
            },
        })
    return result


def add_member(db: Session, project_id: uuid.UUID, user_id: uuid.UUID, added_by: uuid.UUID):
    from app.projects.membership import ProjectMember
    from app.users.model import User as UserModel

    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    user = db.query(UserModel).filter(UserModel.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    existing = (
        db.query(ProjectMember)
        .filter(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="User is already a member")

    member = ProjectMember(project_id=project_id, user_id=user_id, added_by=added_by)
    db.add(member)
    db.commit()
    db.refresh(member)
    return {
        "project_id": member.project_id,
        "user_id": member.user_id,
        "added_at": member.added_at,
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role.name if user.role else None,
        },
    }


def remove_member(db: Session, project_id: uuid.UUID, user_id: uuid.UUID):
    from app.projects.membership import ProjectMember

    member = (
        db.query(ProjectMember)
        .filter(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
        .first()
    )
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    db.delete(member)
    db.commit()
```

- [ ] **Step 3: Commit**

```bash
git add backend/app/projects/schemas.py backend/app/projects/service.py
git commit -m "feat: add project member schemas and service functions"
```

---

### Task 4: Project router — member endpoints + access control on existing endpoints

**Files:**
- Modify: `backend/app/projects/router.py`
- Modify: `backend/app/projects/service.py` (update `list_projects`)

- [ ] **Step 1: Update list_projects in service.py to accept accessible IDs**

Replace the existing `list_projects` function in `backend/app/projects/service.py`:

```python
def list_projects(db: Session, accessible_ids: set = None, skip: int = 0, limit: int = 50):
    q = db.query(Project)
    if accessible_ids is not None:
        q = q.filter(Project.id.in_(accessible_ids))
    return q.offset(skip).limit(limit).all()
```

- [ ] **Step 2: Replace the full content of projects/router.py**

```python
# backend/app/projects/router.py
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user, require_roles
from app.projects import service, schemas
from app.projects.membership import get_accessible_project_ids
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
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    if project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    project = service.get_project(db, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.patch("/{project_id}", response_model=schemas.ProjectOut)
def update_project(
    project_id: uuid.UUID,
    data: schemas.ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    if project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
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
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    if project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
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
```

- [ ] **Step 3: Verify the backend starts without errors**

```bash
docker restart execplane-backend && docker logs execplane-backend --tail 10 2>&1
```

Expected: ends with `Application startup complete.`

- [ ] **Step 4: Commit**

```bash
git add backend/app/projects/router.py backend/app/projects/service.py
git commit -m "feat: add project member endpoints and access control on project routes"
```

---

### Task 5: Stories access control

**Files:**
- Modify: `backend/app/stories/service.py`
- Modify: `backend/app/stories/router.py`

- [ ] **Step 1: Update list_stories to accept accessible_project_ids**

Replace `list_stories` in `backend/app/stories/service.py`:

```python
def list_stories(
    db: Session,
    accessible_project_ids: set = None,
    project_id: Optional[uuid.UUID] = None,
    epic_id: Optional[uuid.UUID] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    q = db.query(Story)
    if accessible_project_ids is not None:
        q = q.filter(Story.project_id.in_(accessible_project_ids))
    if project_id:
        q = q.filter(Story.project_id == project_id)
    if epic_id:
        q = q.filter(Story.epic_id == epic_id)
    if status:
        q = q.filter(Story.status == status)
    return q.order_by(Story.created_at.desc()).offset(skip).limit(limit).all()
```

- [ ] **Step 2: Add assignee validation helper to stories/service.py**

Add this function before `create_story` in `backend/app/stories/service.py`:

```python
def _validate_assignee(db, project_id, assignee_id):
    """Raise 422 if assignee_id is not a member of the project (admin bypass)."""
    if assignee_id is None:
        return
    from app.users.model import User as UserModel
    from app.projects.membership import ProjectMember
    assignee = db.query(UserModel).filter(UserModel.id == assignee_id).first()
    if not assignee:
        raise HTTPException(status_code=422, detail="Assignee not found")
    if assignee.role and assignee.role.name == "admin":
        return
    member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == assignee_id,
    ).first()
    if not member:
        raise HTTPException(status_code=422, detail="Assignee is not a member of this project")
```

- [ ] **Step 3: Call _validate_assignee in create_story and update_story**

In `create_story`, add before the `Story(...)` constructor call:
```python
    _validate_assignee(db, data.project_id, data.assignee_id)
```

In `update_story`, after fetching the story, add:
```python
    if "assignee_id" in update_data and update_data["assignee_id"] is not None:
        _validate_assignee(db, story.project_id, update_data["assignee_id"])
```

- [ ] **Step 4: Update the stories router**

Replace the import block and `list_stories`, `get_story`, `update_story` handlers in `backend/app/stories/router.py`. Add this import at the top:

```python
from app.projects.membership import get_accessible_project_ids
```

Replace `list_stories` handler:
```python
@router.get("/", response_model=List[schemas.StoryOut])
def list_stories(
    project_id: Optional[uuid.UUID] = Query(None),
    epic_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    return service.list_stories(
        db,
        accessible_project_ids=accessible,
        project_id=project_id,
        epic_id=epic_id,
        status=status,
        skip=skip,
        limit=limit,
    )
```

Replace `get_story` handler:
```python
@router.get("/{story_id}", response_model=schemas.StoryOut)
def get_story(
    story_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    story = service.get_story(db, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    accessible = get_accessible_project_ids(db, current_user)
    if story.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return story
```

Replace `update_story` handler:
```python
@router.patch("/{story_id}", response_model=schemas.StoryOut)
def update_story(
    story_id: uuid.UUID,
    data: schemas.StoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    story = service.get_story(db, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    accessible = get_accessible_project_ids(db, current_user)
    if story.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return service.update_story(db, story_id, data, current_user.id)
```

Apply the same access guard to `transition_status` and `delete_story` handlers — fetch the story, check project_id in accessible, then proceed.

- [ ] **Step 5: Restart and verify**

```bash
docker restart execplane-backend && docker logs execplane-backend --tail 5 2>&1
```

Expected: `Application startup complete.`

- [ ] **Step 6: Commit**

```bash
git add backend/app/stories/service.py backend/app/stories/router.py
git commit -m "feat: apply project membership access control to stories"
```

---

### Task 6: Tasks access control

**Files:**
- Modify: `backend/app/tasks/service.py`
- Modify: `backend/app/tasks/router.py`

- [ ] **Step 1: Update list_tasks to accept accessible_project_ids**

Replace `list_tasks` in `backend/app/tasks/service.py`:

```python
def list_tasks(
    db: Session,
    accessible_project_ids: set = None,
    project_id: Optional[uuid.UUID] = None,
    story_id: Optional[uuid.UUID] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    q = db.query(Task)
    if accessible_project_ids is not None:
        q = q.filter(Task.project_id.in_(accessible_project_ids))
    if project_id:
        q = q.filter(Task.project_id == project_id)
    if story_id:
        q = q.filter(Task.story_id == story_id)
    if status:
        q = q.filter(Task.status == status)
    return q.order_by(Task.created_at.desc()).offset(skip).limit(limit).all()
```

- [ ] **Step 2: Add _validate_assignee to tasks/service.py**

Add before `create_task`:

```python
def _validate_assignee(db, project_id, assignee_id):
    if assignee_id is None:
        return
    from app.users.model import User as UserModel
    from app.projects.membership import ProjectMember
    assignee = db.query(UserModel).filter(UserModel.id == assignee_id).first()
    if not assignee:
        raise HTTPException(status_code=422, detail="Assignee not found")
    if assignee.role and assignee.role.name == "admin":
        return
    member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == assignee_id,
    ).first()
    if not member:
        raise HTTPException(status_code=422, detail="Assignee is not a member of this project")
```

Call `_validate_assignee(db, data.project_id, data.assignee_id)` in `create_task` before creating the Task object. In `update_task`, after fetching the task, add:

```python
    if "assignee_id" in update_data and update_data["assignee_id"] is not None:
        _validate_assignee(db, task.project_id, update_data["assignee_id"])
```

- [ ] **Step 3: Update tasks router**

Add this import to `backend/app/tasks/router.py`:
```python
from app.projects.membership import get_accessible_project_ids
```

Replace `list_tasks` handler:
```python
@router.get("/", response_model=List[schemas.TaskOut])
def list_tasks(
    project_id: Optional[uuid.UUID] = Query(None),
    story_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    return service.list_tasks(
        db,
        accessible_project_ids=accessible,
        project_id=project_id,
        story_id=story_id,
        status=status,
        skip=skip,
        limit=limit,
    )
```

Replace `get_task` handler:
```python
@router.get("/{task_id}", response_model=schemas.TaskOut)
def get_task(
    task_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = service.get_task(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    accessible = get_accessible_project_ids(db, current_user)
    if task.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return task
```

Apply the same access guard (fetch task → check project_id in accessible → proceed) to `update_task`, `transition_task_status`, and `delete_task` handlers.

- [ ] **Step 4: Commit**

```bash
git add backend/app/tasks/service.py backend/app/tasks/router.py
git commit -m "feat: apply project membership access control to tasks"
```

---

### Task 7: Bugs access control

**Files:**
- Modify: `backend/app/bugs/service.py`
- Modify: `backend/app/bugs/router.py`

- [ ] **Step 1: Update list_bugs to accept accessible_project_ids**

Replace `list_bugs` in `backend/app/bugs/service.py`:

```python
def list_bugs(
    db: Session,
    accessible_project_ids: set = None,
    project_id: Optional[uuid.UUID] = None,
    story_id: Optional[uuid.UUID] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    q = db.query(Bug)
    if accessible_project_ids is not None:
        q = q.filter(Bug.project_id.in_(accessible_project_ids))
    if project_id:
        q = q.filter(Bug.project_id == project_id)
    if story_id:
        q = q.filter(Bug.story_id == story_id)
    if status:
        q = q.filter(Bug.status == status)
    return q.order_by(Bug.created_at.desc()).offset(skip).limit(limit).all()
```

- [ ] **Step 2: Add _validate_assignee to bugs/service.py**

Same implementation as tasks (copy verbatim):

```python
def _validate_assignee(db, project_id, assignee_id):
    if assignee_id is None:
        return
    from app.users.model import User as UserModel
    from app.projects.membership import ProjectMember
    assignee = db.query(UserModel).filter(UserModel.id == assignee_id).first()
    if not assignee:
        raise HTTPException(status_code=422, detail="Assignee not found")
    if assignee.role and assignee.role.name == "admin":
        return
    member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == assignee_id,
    ).first()
    if not member:
        raise HTTPException(status_code=422, detail="Assignee is not a member of this project")
```

Call `_validate_assignee(db, data.project_id, data.assignee_id)` in `create_bug`. In `update_bug`, apply the same guard on `assignee_id` change.

- [ ] **Step 3: Update bugs router**

Add this import to `backend/app/bugs/router.py`:
```python
from app.projects.membership import get_accessible_project_ids
```

Replace `list_bugs` handler:
```python
@router.get("/", response_model=List[schemas.BugOut])
def list_bugs(
    project_id: Optional[uuid.UUID] = Query(None),
    story_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    return service.list_bugs(
        db,
        accessible_project_ids=accessible,
        project_id=project_id,
        story_id=story_id,
        status=status,
        skip=skip,
        limit=limit,
    )
```

Replace `get_bug` handler:
```python
@router.get("/{bug_id}", response_model=schemas.BugOut)
def get_bug(
    bug_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = service.get_bug(db, bug_id)
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found")
    accessible = get_accessible_project_ids(db, current_user)
    if bug.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Access denied")
    return bug
```

Apply the same access guard to `update_bug`, `transition_bug_status`, and `delete_bug`.

- [ ] **Step 4: Commit**

```bash
git add backend/app/bugs/service.py backend/app/bugs/router.py
git commit -m "feat: apply project membership access control to bugs"
```

---

### Task 8: Agent — require project_id on next work item

**Files:**
- Modify: `backend/app/agent/service.py`
- Modify: `backend/app/agent/router.py`

- [ ] **Step 1: Update get_next_work_item in agent/service.py to accept project_id**

Replace the existing `get_next_work_item` function in `backend/app/agent/service.py`:

```python
def get_next_work_item(db: Session, project_id: uuid.UUID):
    """Return the highest-priority unclaimed item ready for execution in the given project."""
    candidates = []

    active_claim_subq_story = select(Claim.work_item_id).where(
        and_(Claim.work_item_type == WorkItemType.STORY.value, Claim.is_active == True)
    )
    stories = (
        db.query(Story)
        .filter(
            Story.project_id == project_id,
            Story.status == StoryStatus.READY_FOR_EXECUTION.value,
            Story.id.notin_(active_claim_subq_story),
        )
        .all()
    )
    candidates.extend(("story", s) for s in stories)

    active_claim_subq_task = select(Claim.work_item_id).where(
        and_(Claim.work_item_type == WorkItemType.TASK.value, Claim.is_active == True)
    )
    tasks = (
        db.query(Task)
        .filter(
            Task.project_id == project_id,
            Task.status == TaskStatus.READY_FOR_EXECUTION.value,
            Task.id.notin_(active_claim_subq_task),
        )
        .all()
    )
    candidates.extend(("task", t) for t in tasks)

    active_claim_subq_bug = select(Claim.work_item_id).where(
        and_(Claim.work_item_type == WorkItemType.BUG.value, Claim.is_active == True)
    )
    bugs = (
        db.query(Bug)
        .filter(
            Bug.project_id == project_id,
            Bug.status == BugStatus.READY_FOR_EXECUTION.value,
            Bug.id.notin_(active_claim_subq_bug),
        )
        .all()
    )
    candidates.extend(("bug", b) for b in bugs)

    if not candidates:
        return None

    def sort_key(item):
        _, obj = item
        priority = getattr(obj, "priority", "") or ""
        return (
            PRIORITY_ORDER.get(priority, 4),
            getattr(obj, "created_at", datetime.min),
        )

    candidates.sort(key=sort_key)
    item_type, item = candidates[0]
    return {"type": item_type, "item": item}
```

- [ ] **Step 2: Update the router endpoint**

Replace the `get_next_work_item` handler in `backend/app/agent/router.py`:

```python
from app.projects.membership import get_accessible_project_ids

@router.get("/work-items/next", response_model=schemas.WorkItemNextResponse)
def get_next_work_item(
    project_id: uuid.UUID = Query(..., description="Project to fetch work from"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible = get_accessible_project_ids(db, current_user)
    if project_id not in accessible:
        raise HTTPException(status_code=403, detail="Agent is not a member of this project")

    result = service.get_next_work_item(db, project_id)
    if not result:
        return schemas.WorkItemNextResponse()

    item_type = result["type"]
    item = result["item"]
    title = (
        getattr(item, "business_title", None)
        or getattr(item, "title", None)
        or "Untitled"
    )
    return schemas.WorkItemNextResponse(
        type=item_type,
        id=item.id,
        title=title,
        priority=getattr(item, "priority", None),
        status=item.status,
        project_id=getattr(item, "project_id", None),
    )
```

- [ ] **Step 3: Restart and verify**

```bash
docker restart execplane-backend && docker logs execplane-backend --tail 5 2>&1
```

Expected: `Application startup complete.`

- [ ] **Step 4: Commit**

```bash
git add backend/app/agent/service.py backend/app/agent/router.py
git commit -m "feat: require project_id on agent next work item with membership check"
```

---

### Task 9: Frontend API layer

**Files:**
- Modify: `frontend/src/api/projects.ts`
- Modify: `frontend/src/api/agent.ts`

- [ ] **Step 1: Add member API methods to projects.ts**

Replace the full content of `frontend/src/api/projects.ts`:

```typescript
import apiClient from './client'
import type { Project, CreateProjectRequest } from '../types/project.types'

export interface ProjectMemberUser {
  id: string
  email: string
  full_name: string | null
  role: string | null
}

export interface ProjectMember {
  project_id: string
  user_id: string
  added_at: string
  user: ProjectMemberUser
}

export const projectsApi = {
  list: (params?: { skip?: number; limit?: number; status?: string }) =>
    apiClient.get<Project[]>('/api/projects', { params }).then(r => r.data),
  get: (id: string) =>
    apiClient.get<Project>(`/api/projects/${id}`).then(r => r.data),
  create: (data: CreateProjectRequest) =>
    apiClient.post<Project>('/api/projects', data).then(r => r.data),
  update: (id: string, data: Partial<CreateProjectRequest>) =>
    apiClient.patch<Project>(`/api/projects/${id}`, data).then(r => r.data),
  delete: (id: string) =>
    apiClient.delete(`/api/projects/${id}`).then(r => r.data),

  // Member management
  listMembers: (projectId: string) =>
    apiClient.get<ProjectMember[]>(`/api/projects/${projectId}/members`).then(r => r.data),
  addMember: (projectId: string, userId: string) =>
    apiClient.post<ProjectMember>(`/api/projects/${projectId}/members`, { user_id: userId }).then(r => r.data),
  removeMember: (projectId: string, userId: string) =>
    apiClient.delete(`/api/projects/${projectId}/members/${userId}`).then(r => r.data),
}
```

- [ ] **Step 2: Update agentApi.getNext to accept project_id**

Replace `getNext` in `frontend/src/api/agent.ts`:

```typescript
  getNext: (projectId: string) =>
    apiClient.get('/api/agent/work-items/next', { params: { project_id: projectId } }).then(r => r.data),
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/api/projects.ts frontend/src/api/agent.ts
git commit -m "feat: add project member API methods and project_id param to agent getNext"
```

---

### Task 10: Project Members UI

**Files:**
- Create: `frontend/src/pages/projects/ProjectMembersTab.tsx`
- Modify: `frontend/src/pages/projects/ProjectDetailPage.tsx`

- [ ] **Step 1: Create ProjectMembersTab.tsx**

```tsx
// frontend/src/pages/projects/ProjectMembersTab.tsx
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { projectsApi, type ProjectMember } from '../../api/projects'
import { usersApi } from '../../api/users'
import { useAuth } from '../../auth/AuthContext'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import Badge from '../../components/ui/Badge'
import { useToast } from '../../hooks/useToast'

interface Props {
  projectId: string
}

export default function ProjectMembersTab({ projectId }: Props) {
  const { isRole } = useAuth()
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [showAdd, setShowAdd] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState('')
  const isAdmin = isRole('admin')

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['project-members', projectId],
    queryFn: () => projectsApi.listMembers(projectId),
  })

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list(),
    enabled: showAdd,
  })

  const memberIds = new Set((members as ProjectMember[]).map(m => m.user_id))

  const eligibleUsers = (allUsers as any[]).filter(
    u => u.is_active && !memberIds.has(u.id)
  )

  const addMutation = useMutation({
    mutationFn: (userId: string) => projectsApi.addMember(projectId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-members', projectId] })
      showToast('Member added', 'success')
      setShowAdd(false)
      setSelectedUserId('')
    },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed', 'error'),
  })

  const removeMutation = useMutation({
    mutationFn: (userId: string) => projectsApi.removeMember(projectId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-members', projectId] })
      showToast('Member removed', 'success')
    },
    onError: () => showToast('Failed to remove member', 'error'),
  })

  if (isLoading) return <div className="flex justify-center h-32"><Spinner /></div>

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">{(members as ProjectMember[]).length} member{(members as ProjectMember[]).length !== 1 ? 's' : ''}</p>
        {isAdmin && (
          <Button onClick={() => setShowAdd(true)} icon={<Plus className="h-4 w-4" />}>
            Add Member
          </Button>
        )}
      </div>

      {(members as ProjectMember[]).length === 0 ? (
        <div className="flex items-center justify-center h-32 border border-dashed border-gray-200 rounded-xl text-gray-400 text-sm">
          No members yet. Add members to grant project access.
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">User</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Role</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Added</th>
                {isAdmin && <th className="px-4 py-3" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(members as ProjectMember[]).map(m => (
                <tr key={m.user_id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 font-semibold text-sm">
                        {m.user.full_name?.charAt(0)?.toUpperCase() || m.user.email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{m.user.full_name || '—'}</p>
                        <p className="text-xs text-gray-400">{m.user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {m.user.role ? <Badge variant="default">{m.user.role.replace(/_/g, ' ')}</Badge> : '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">
                    {new Date(m.added_at).toLocaleDateString()}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => removeMutation.mutate(m.user_id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                        title="Remove member"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showAdd} onClose={() => { setShowAdd(false); setSelectedUserId('') }} title="Add Member">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select User</label>
            <select
              value={selectedUserId}
              onChange={e => setSelectedUserId(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Choose a user…</option>
              {eligibleUsers.map((u: any) => (
                <option key={u.id} value={u.id}>
                  {u.full_name || u.email} — {u.role?.name || 'no role'}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              loading={addMutation.isPending}
              disabled={!selectedUserId}
              onClick={() => addMutation.mutate(selectedUserId)}
            >
              Add Member
            </Button>
            <Button variant="secondary" type="button" onClick={() => { setShowAdd(false); setSelectedUserId('') }}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
```

- [ ] **Step 2: Add Members tab to ProjectDetailPage.tsx**

Add these imports at the top of `frontend/src/pages/projects/ProjectDetailPage.tsx`:
```tsx
import { useState } from 'react'
import { Users } from 'lucide-react'
import Tabs from '../../components/ui/Tabs'
import ProjectMembersTab from './ProjectMembersTab'
import { useAuth } from '../../auth/AuthContext'
```

Inside the component, add:
```tsx
const { isRole } = useAuth()
const [activeTab, setActiveTab] = useState('overview')

const tabs = [
  { id: 'overview', label: 'Overview' },
  ...(isRole('admin') ? [{ id: 'members', label: 'Members' }] : []),
]
```

Wrap the existing page content (everything after the header/stats row) in a conditional based on `activeTab === 'overview'`. Add the tab bar after the stats row:

```tsx
<Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

<div className="mt-4">
  {activeTab === 'overview' && (
    /* existing epics + recent stories sections */
  )}
  {activeTab === 'members' && isRole('admin') && (
    <ProjectMembersTab projectId={projectId!} />
  )}
</div>
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/projects/ProjectMembersTab.tsx frontend/src/pages/projects/ProjectDetailPage.tsx
git commit -m "feat: add project members tab with admin-only member management UI"
```

---

### Task 11: Intake form — filter assignees by project members

**Files:**
- Modify: `frontend/src/pages/intake/IntakeFormStep.tsx`

- [ ] **Step 1: Update IntakeFormStep.tsx to load project members instead of all users**

Replace the users query and `humanUsers` filter. The full updated section:

```tsx
// Replace this:
const { data: users = [] } = useQuery({
  queryKey: ['users'],
  queryFn: () => usersApi.list(),
})
const humanUsers = (users as any[]).filter(
  (u: any) => u.role?.name !== 'claude_agent'
)

// With this:
const { data: members = [] } = useQuery({
  queryKey: ['project-members', projectId],
  queryFn: () => projectsApi.listMembers(projectId),
  enabled: Boolean(projectId),
})
```

Remove the `usersApi` import and add the `projectsApi` import:
```tsx
import { projectsApi } from '../../api/projects'
```

Update the assignee list rendering — replace `humanUsers.map(...)` with:
```tsx
{!projectId && (
  <p className="text-xs text-gray-400">Select a project first</p>
)}
{projectId && (members as any[]).length === 0 && (
  <p className="text-xs text-gray-400">No members in this project yet</p>
)}
{(members as any[]).map((m: any) => (
  <label key={m.user_id} className="flex items-center gap-2 cursor-pointer">
    <input
      type="checkbox"
      checked={selectedAssignees.includes(m.user_id)}
      onChange={() => toggleAssignee(m.user_id)}
      className="rounded border-gray-300"
    />
    <span className="text-sm text-gray-700">
      {m.user.full_name || m.user.email}
      <span className="text-xs text-gray-400 ml-1">({m.user.role || 'no role'})</span>
    </span>
  </label>
))}
```

Also reset `selectedAssignees` when `projectId` changes — add this effect:
```tsx
import { useEffect } from 'react'

useEffect(() => {
  setSelectedAssignees([])
}, [projectId])
```

Update `toggleAssignee` to use `m.user_id` — the function itself is unchanged, but the `assigneeIds` submitted will now be `user_id` values from the member records.

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/intake/IntakeFormStep.tsx
git commit -m "feat: filter intake assignees to project members only"
```

---

### Task 12: Agent Console — project selector for next work item

**Files:**
- Modify: `frontend/src/pages/agentConsole/AgentConsolePage.tsx`

- [ ] **Step 1: Add project selector and pass project_id to getNext**

Add these imports to `AgentConsolePage.tsx`:
```tsx
import { useState } from 'react'
import { projectsApi } from '../../api/projects'
```

Add state inside the component:
```tsx
const [selectedProjectId, setSelectedProjectId] = useState<string>('')

const { data: projects = [] } = useQuery({
  queryKey: ['projects'],
  queryFn: () => projectsApi.list(),
})
```

Update the `next` query to pass `selectedProjectId`:
```tsx
const { data: next } = useQuery({
  queryKey: ['agent', 'next', selectedProjectId],
  queryFn: () => agentApi.getNext(selectedProjectId),
  enabled: Boolean(selectedProjectId),
  refetchInterval: selectedProjectId ? 30_000 : false,
})
```

Add a project selector above the two cards. Insert this block before the `<div className="grid ...">` grid:

```tsx
<div className="mb-6 flex items-center gap-3">
  <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Project scope:</label>
  <select
    value={selectedProjectId}
    onChange={e => setSelectedProjectId(e.target.value)}
    className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-[220px]"
  >
    <option value="">Select a project…</option>
    {(projects as any[]).map((p: any) => (
      <option key={p.id} value={p.id}>{p.name}</option>
    ))}
  </select>
  {!selectedProjectId && (
    <span className="text-xs text-amber-600">Select a project to see the next work item</span>
  )}
</div>
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/agentConsole/AgentConsolePage.tsx
git commit -m "feat: add project selector to agent console for scoped work item queue"
```

---

### Task 13: Rebuild and smoke test

- [ ] **Step 1: Rebuild both containers**

```bash
docker compose up --build -d 2>&1 | tail -20
```

Expected: both `execplane-backend` and `execplane-frontend` show `Started`.

- [ ] **Step 2: Verify backend health**

```bash
docker logs execplane-backend --tail 5 2>&1
```

Expected: `Application startup complete.`

- [ ] **Step 3: Run all backend unit tests**

```bash
docker exec execplane-backend python -m pytest tests/ -v 2>&1 | tail -20
```

Expected: all tests pass, including the 4 new membership tests.

- [ ] **Step 4: Smoke test — admin sees all projects before any membership rows**

Open http://localhost:3000, log in as `admin@execplane.local` / `Admin@123`. Navigate to Projects — all existing projects should be visible.

- [ ] **Step 5: Smoke test — add a member to a project**

Go to a project → Members tab → Add Member → pick a developer user → confirm they appear in the list.

- [ ] **Step 6: Smoke test — non-member sees empty project list**

Log in as a developer user who has no memberships. Project list should be empty.

- [ ] **Step 7: Smoke test — agent console project selector**

Navigate to Agent Console. A project dropdown appears. Selecting a project should trigger the next work item query.

- [ ] **Step 8: Final commit**

```bash
git add -A
git commit -m "feat: project-level access control — smoke tests pass"
```
