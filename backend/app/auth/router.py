from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.auth import service, schemas
from app.dependencies import get_current_user
from app.users.model import User

router = APIRouter()


@router.post("/login", response_model=schemas.TokenResponse)
def login(data: schemas.LoginRequest, db: Session = Depends(get_db)):
    return service.login(db, data)


@router.post("/register", status_code=201)
def register(data: schemas.RegisterRequest, db: Session = Depends(get_db)):
    user = service.register(db, data)
    return {"id": str(user.id), "email": user.email, "full_name": user.full_name}


@router.post("/change-password", status_code=200)
def change_password(
    data: schemas.ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service.change_password(
        db, current_user, data.current_password, data.new_password
    )
    return {"detail": "Password changed successfully"}


@router.get("/me", response_model=None)
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": str(current_user.id),
        "email": current_user.email,
        "full_name": current_user.full_name,
        "is_active": current_user.is_active,
        "role": current_user.role.name if current_user.role else None,
        "role_id": current_user.role_id,
    }
