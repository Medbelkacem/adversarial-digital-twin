"""Standalone AI assistant explanation endpoint."""
from __future__ import annotations

from fastapi import APIRouter

from app.ml.inference import Diagnosis
from app.ml.rul import estimate_rul, estimate_risk
from app.schemas.api import ExplainRequest
from app.services.assistant import build_explanation

router = APIRouter(tags=["assistant"])


@router.post("/assistant/explain")
def explain(req: ExplainRequest) -> dict:
    """Explain an arbitrary (prediction, confidence, severity) tuple."""
    diag = Diagnosis(
        prediction=req.prediction, confidence=req.confidence, probabilities={},
        severity_estimate=req.severity, dominant_frequencies=[], matched_signatures=[],
        physics_interpretation="", latency_ms=0.0,
    )
    rul = estimate_rul(req.prediction, req.severity, req.confidence)
    risk = estimate_risk(req.prediction, req.severity, req.confidence, req.temperature)
    return build_explanation(diag, rul, risk, req.machine_type)
