"""Inference endpoint: full diagnose -> prognose -> explain chain."""
from __future__ import annotations

from fastapi import APIRouter

from app.api.helpers import diagnosis_bundle, infer_to_simulation
from app.schemas.api import InferRequest

router = APIRouter(tags=["inference"])


@router.post("/infer")
def infer(req: InferRequest) -> dict:
    res = infer_to_simulation(req)
    bundle = diagnosis_bundle(res)
    bundle["meta"] = res.meta
    return bundle
