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
