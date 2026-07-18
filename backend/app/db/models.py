"""
Relational model for the multi-tenant SaaS layer.

Kept intentionally compact but complete enough to demonstrate the startup
features: multi-factory tenancy, users & roles, projects, dataset & model
versioning, experiment tracking and an immutable audit log.
"""
from __future__ import annotations

import datetime as dt

from sqlalchemy import (
    Column, Integer, String, Float, DateTime, ForeignKey, Text, JSON, Boolean,
)
from sqlalchemy.orm import relationship

from app.db.session import Base


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


class Factory(Base):
    """A tenant — a physical plant / site."""
    __tablename__ = "factories"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False, unique=True)
    location = Column(String(200), default="")
    created_at = Column(DateTime, default=_utcnow)

    users = relationship("User", back_populates="factory", cascade="all, delete-orphan")
    projects = relationship("Project", back_populates="factory", cascade="all, delete-orphan")


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String(200), nullable=False, unique=True)
    full_name = Column(String(200), default="")
    hashed_password = Column(String(256), nullable=False)
    role = Column(String(40), default="engineer")  # admin|engineer|viewer
    is_active = Column(Boolean, default=True)
    factory_id = Column(Integer, ForeignKey("factories.id"))
    created_at = Column(DateTime, default=_utcnow)

    factory = relationship("Factory", back_populates="users")


class Project(Base):
    __tablename__ = "projects"
    id = Column(Integer, primary_key=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    machine_type = Column(String(40), default="motor")
    factory_id = Column(Integer, ForeignKey("factories.id"))
    created_at = Column(DateTime, default=_utcnow)

    factory = relationship("Factory", back_populates="projects")
    datasets = relationship("DatasetVersion", back_populates="project", cascade="all, delete-orphan")


class DatasetVersion(Base):
    __tablename__ = "dataset_versions"
    id = Column(Integer, primary_key=True)
    project_id = Column(Integer, ForeignKey("projects.id"))
    version = Column(Integer, default=1)
    n_samples = Column(Integer, default=0)
    config = Column(JSON, default=dict)
    signature = Column(String(64), default="")
    created_at = Column(DateTime, default=_utcnow)

    project = relationship("Project", back_populates="datasets")


class ModelVersion(Base):
    __tablename__ = "model_versions"
    id = Column(Integer, primary_key=True)
    name = Column(String(80), nullable=False)
    kind = Column(String(40), default="classifier")
    version = Column(Integer, default=1)
    accuracy = Column(Float, default=0.0)
    f1 = Column(Float, default=0.0)
    size_kb = Column(Float, default=0.0)
    run_id = Column(String(64), default="")
    exported_formats = Column(JSON, default=list)
    created_at = Column(DateTime, default=_utcnow)


class Experiment(Base):
    __tablename__ = "experiments"
    id = Column(Integer, primary_key=True)
    run_id = Column(String(64), unique=True, nullable=False)
    n_samples = Column(Integer, default=0)
    models = Column(JSON, default=list)
    best_model = Column(String(80), default="")
    metrics = Column(JSON, default=dict)
    created_at = Column(DateTime, default=_utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True)
    actor = Column(String(200), default="system")
    action = Column(String(120), nullable=False)
    target = Column(String(200), default="")
    detail = Column(JSON, default=dict)
    created_at = Column(DateTime, default=_utcnow)
