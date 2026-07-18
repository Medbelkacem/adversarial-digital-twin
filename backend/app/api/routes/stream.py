"""
WebSocket live streaming.

Streams a continuously-evolving vibration sample plus a rolling AI prediction —
the "live machine" feel for the dashboard. Every ~1 second the twin synthesises a
fresh window for the requested machine/fault, the model re-diagnoses it, and the
samples are streamed out at ~20 Hz tagged with the current verdict.
"""
from __future__ import annotations

import asyncio

import numpy as np
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.datagen.randomization import DomainRandomization
from app.ml.inference import quick_model
from app.twin.simulator import SimConfig, simulate

router = APIRouter()


@router.websocket("/ws/stream")
async def stream(ws: WebSocket) -> None:
    await ws.accept()
    params = ws.query_params
    machine = params.get("machine_type", "motor")
    failure = params.get("failure_mode", "bearing_defect")
    severity = float(params.get("severity", 0.6))
    rpm = float(params["rpm"]) if params.get("rpm") else None

    frames_per_window = 20
    try:
        while True:
            cfg = SimConfig(
                machine_type=machine, failure_mode=failure, severity=severity, rpm=rpm,
                sampling_rate=25_600, duration=0.25,
                randomize=DomainRandomization(gaussian_noise=True, gaussian_noise_std=0.05),
            )
            res = simulate(cfg)
            sig = np.asarray(res.signal, dtype=np.float64)

            diag = quick_model.diagnose(
                sig, res.fs, res.shaft_hz, res.meta["resonance"],
                res.meta["bearing_frequencies"],
            )

            # Decimate the window to `frames_per_window` display points.
            idx = np.linspace(0, sig.size - 1, frames_per_window).astype(int)
            for j, i in enumerate(idx):
                await ws.send_json({
                    "t": round(float(res.t[i]), 5),
                    "value": round(float(sig[i]), 5),
                    "prediction": diag.prediction,
                    "confidence": round(diag.confidence, 3),
                    "severity": diag.severity_estimate,
                    "temperature": res.temperature,
                })
                await asyncio.sleep(1.0 / frames_per_window)
    except WebSocketDisconnect:
        return
    except Exception:
        # Any runtime error: close gracefully rather than leak the socket.
        try:
            await ws.close()
        except Exception:
            pass
