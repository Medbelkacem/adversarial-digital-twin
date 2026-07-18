"""Digital-twin simulation endpoints: raw signal + full feature payload."""
from __future__ import annotations

import numpy as np
from fastapi import APIRouter, HTTPException

from app.api.helpers import sim_config_from_request
from app.config import settings
from app.features.extractor import viewer_payload
from app.schemas.api import SimulateRequest
from app.twin.simulator import simulate

router = APIRouter(tags=["simulation"])


@router.post("/simulate")
def simulate_signal(req: SimulateRequest) -> dict:
    """Generate a synthetic vibration signal (decimated for plotting)."""
    try:
        res = simulate(sim_config_from_request(req))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    n = res.signal.size
    step = max(1, n // settings.plot_max_points)
    t = (np.arange(0, n, step) / res.fs)
    sig = res.signal[::step]
    return {
        "meta": res.meta,
        "time": [round(float(v), 6) for v in t],
        "signal": [round(float(v), 5) for v in sig],
        "units": "g",
    }


@router.post("/simulate/features")
def simulate_features(req: SimulateRequest, heavy: bool = True) -> dict:
    """Generate a signal and return every derived representation for the viewers."""
    try:
        res = simulate(sim_config_from_request(req))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    payload = viewer_payload(
        np.asarray(res.signal, dtype=np.float64), res.fs, res.shaft_hz,
        res.meta["resonance"], res.meta["bearing_frequencies"],
        plot_max_points=settings.plot_max_points, include_heavy=heavy,
    )
    payload["meta"] = res.meta
    return payload
