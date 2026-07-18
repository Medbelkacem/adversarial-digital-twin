"""Health, version and domain-catalogue endpoints."""
from __future__ import annotations

from fastapi import APIRouter

from app.config import settings
from app.core.constants import machine_catalog, failure_catalog
from app.ml.inference import quick_model
from app.ml import torch_models

router = APIRouter(tags=["meta"])


@router.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "version": settings.version,
        "model_ready": quick_model.ready,
        "torch": torch_models.TORCH_OK,
        "extras": {
            "trained_at": quick_model.trained_at,
            "n_train": quick_model.n_train,
        },
    }


@router.get("/machines")
def machines() -> dict:
    return {"machines": machine_catalog()}


@router.get("/failures")
def failures() -> dict:
    return {"failures": failure_catalog()}
