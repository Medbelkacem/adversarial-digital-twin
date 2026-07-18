"""Authentication & multi-tenant endpoints (register / login / me / factories)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from app.api.deps import require_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.models import AuditLog, Factory, User
from app.db.session import get_db

router = APIRouter(tags=["auth"])


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str = ""
    role: str = "engineer"
    factory_name: str = "Demo Plant"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


@router.post("/auth/register")
def register(req: RegisterRequest, db: Session = Depends(get_db)) -> dict:
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(status_code=409, detail="Email already registered")
    factory = db.query(Factory).filter(Factory.name == req.factory_name).first()
    if not factory:
        factory = Factory(name=req.factory_name)
        db.add(factory)
        db.flush()
    user = User(
        email=req.email, full_name=req.full_name, role=req.role,
        hashed_password=hash_password(req.password), factory_id=factory.id,
    )
    db.add(user)
    db.add(AuditLog(actor=req.email, action="user.register", target=req.email))
    db.commit()
    token = create_access_token(req.email, req.role, factory.id)
    return {"access_token": token, "token_type": "bearer",
            "user": {"email": user.email, "role": user.role, "factory": factory.name}}


@router.post("/auth/login")
def login(req: LoginRequest, db: Session = Depends(get_db)) -> dict:
    user = db.query(User).filter(User.email == req.email).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    db.add(AuditLog(actor=user.email, action="user.login", target=user.email))
    db.commit()
    token = create_access_token(user.email, user.role, user.factory_id)
    return {"access_token": token, "token_type": "bearer",
            "user": {"email": user.email, "role": user.role, "factory_id": user.factory_id}}


@router.get("/auth/me")
def me(user: dict = Depends(require_user)) -> dict:
    return user


@router.get("/factories")
def factories(db: Session = Depends(get_db)) -> dict:
    rows = db.query(Factory).all()
    return {"factories": [{"id": f.id, "name": f.name, "location": f.location} for f in rows]}


@router.get("/audit")
def audit(db: Session = Depends(get_db), limit: int = 100) -> dict:
    rows = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return {"logs": [{"actor": r.actor, "action": r.action, "target": r.target,
                      "created_at": r.created_at.isoformat() if r.created_at else None}
                     for r in rows]}
