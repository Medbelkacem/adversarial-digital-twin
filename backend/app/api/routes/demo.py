"""
Jury Demo endpoint.

One call: the jury picks a failure, the twin instantly synthesises a realistic
signal, and the platform returns the signal, its key spectra, the AI diagnosis,
severity, probabilities, RUL, risk and a plain-language maintenance explanation —
all wrapped with an elapsed-time measurement to prove the <10s promise.
"""
from __future__ import annotations

import time

import numpy as np
from fastapi import APIRouter

from app.api.helpers import diagnosis_bundle
from app.datagen.randomization import DomainRandomization
from app.features.frequency_domain import fft_spectrum
from app.features.envelope import envelope_features
from app.schemas.api import DemoRequest
from app.twin.simulator import SimConfig, simulate

router = APIRouter(tags=["demo"])

# Machine best suited to showcase each headline fault.
_HEADLINE = {
    "bearing_defect": "motor",
    "rotor_imbalance": "fan",
    "shaft_misalignment": "pump",
    "broken_gear_tooth": "gearbox",
    "cavitation": "pump",
    "electrical_imbalance": "motor",
}


@router.post("/demo")
def jury_demo(req: DemoRequest) -> dict:
    t0 = time.perf_counter()

    failure = req.failure_mode or "bearing_defect"
    machine = req.machine_type or _HEADLINE.get(failure, "motor")
    severity = req.severity if req.severity is not None else 0.75

    cfg = SimConfig(
        machine_type=machine, failure_mode=failure, severity=severity,
        sampling_rate=25_600, duration=0.5, randomize=DomainRandomization(
            gaussian_noise=True, gaussian_noise_std=0.05, speed_variation=True,
            sensor_offset=True,
        ),
    )
    res = simulate(cfg)
    sig = np.asarray(res.signal, dtype=np.float64)

    # Compact spectra for the animated reveal.
    freqs, mag = fft_spectrum(sig, res.fs)
    if freqs.size > 1200:
        fi = np.linspace(0, freqs.size - 1, 1200).astype(int)
        freqs, mag = freqs[fi], mag[fi]
    _, env_view = envelope_features(sig, res.fs, res.meta["resonance"],
                                    res.meta["bearing_frequencies"])

    # Decimated time series.
    n = sig.size
    step = max(1, n // 1500)
    t = (np.arange(0, n, step) / res.fs)

    bundle = diagnosis_bundle(res)

    elapsed = (time.perf_counter() - t0) * 1000
    return {
        "meta": res.meta,
        "time": [round(float(v), 6) for v in t],
        "signal": [round(float(v), 5) for v in sig[::step]],
        "fft": {"freq": [round(float(v), 2) for v in freqs],
                "magnitude": [round(float(v), 6) for v in mag]},
        "envelope": env_view,
        **bundle,
        "elapsed_ms": round(elapsed, 1),
    }
