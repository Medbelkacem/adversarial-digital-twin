"""Aggregate every route module under the versioned API prefix."""
from __future__ import annotations

from fastapi import APIRouter

from app.api.routes import (
    assistant, auth, dataset, demo, health, infer, models, simulate, stream, train,
    validation,
)

api_router = APIRouter()

# REST endpoints.
api_router.include_router(health.router)
api_router.include_router(simulate.router)
api_router.include_router(dataset.router)
api_router.include_router(train.router)
api_router.include_router(infer.router)
api_router.include_router(demo.router)
api_router.include_router(assistant.router)
api_router.include_router(models.router)
api_router.include_router(validation.router)
api_router.include_router(auth.router)

# WebSocket.
api_router.include_router(stream.router)
