from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.projects.model import Project
from app.projects.schemas import ProjectCreate, ProjectUpdate
import uuid


def list_projects(db: Session, accessible_ids: set = None, skip: int = 0, limit: int = 50):
    q = db.query(Project)
    if accessible_ids is not None:
        q = q.filter(Project.id.in_(accessible_ids))
    return q.offset(skip).limit(limit).all()


def get_project(db: Session, project_id: uuid.UUID):
    return db.query(Project).filter(Project.id == project_id).first()


def get_project_by_key(db: Session, key: str):
    return db.query(Project).filter(Project.key == key.upper()).first()


def create_project(db: Session, data: ProjectCreate, created_by: uuid.UUID):
    existing = db.query(Project).filter(Project.key == data.key.upper()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Project key already exists")
    project = Project(
        name=data.name,
        key=data.key.upper(),
        description=data.description,
        created_by=created_by,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def update_project(
    db: Session, project_id: uuid.UUID, data: ProjectUpdate, updated_by: uuid.UUID
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    update_data = data.model_dump(exclude_unset=True)
    if "key" in update_data:
        update_data["key"] = update_data["key"].upper()
    for field, value in update_data.items():
        setattr(project, field, value)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def delete_project(db: Session, project_id: uuid.UUID):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    db.delete(project)
    db.commit()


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
