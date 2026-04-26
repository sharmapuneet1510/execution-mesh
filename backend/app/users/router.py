from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user, require_roles
from app.users import service, schemas
from app.users.model import User
from app.core.permissions import ADMIN_ROLES
from app.projects.membership import ProjectMember
from app.projects.model import Project
import uuid

router = APIRouter()


@router.get("/", response_model=List[schemas.UserOut])
def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return service.list_users(db, skip=skip, limit=limit)


@router.post("/", response_model=schemas.UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    data: schemas.UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    return service.create_user(db, data)


@router.get("/{user_id}", response_model=schemas.UserOut)
def get_user(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user = service.get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.patch("/{user_id}", response_model=schemas.UserOut)
def update_user(
    user_id: uuid.UUID,
    data: schemas.UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    return service.update_user(db, user_id, data)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    service.delete_user(db, user_id)


@router.get("/{user_id}/projects")
def get_user_projects(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return all projects the user is a member of."""
    memberships = (
        db.query(ProjectMember)
        .filter(ProjectMember.user_id == user_id)
        .all()
    )
    result = []
    for m in memberships:
        project = db.query(Project).filter(Project.id == m.project_id).first()
        if project:
            result.append({"project_id": str(project.id), "name": project.name})
    return result
