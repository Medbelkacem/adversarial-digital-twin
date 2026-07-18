"""Shared helpers bridging API schemas and the domain engines."""
from __future__ import annotations

import numpy as np

from app.datagen.randomization import DomainRandomization
from app.ml.inference import quick_model, Diagnosis
from app.ml.rul import estimate_rul, estimate_risk
from app.services.assistant import build_explanation
from app.schemas.api import SimulateRequest, InferRequest
from app.twin.simulator import SimConfig, simulate, SimulationResult


def sim_config_from_request(req: SimulateRequest) -> SimConfig:
    dr = DomainRandomization.full() if req.domain_randomize else None
    return SimConfig(
        machine_type=req.machine_type, failure_mode=req.failure_mode,
        severity=req.severity, rpm=req.rpm, load=req.load, noise_level=req.noise_level,
        temperature_ambient=req.temperature_ambient, sampling_rate=req.sampling_rate,
        duration=req.duration, sensor_placement=req.sensor_placement,
        operating_mode=req.operating_mode, seed=req.seed, randomize=dr,
    )


def diagnosis_bundle(res: SimulationResult) -> dict:
    """Run the full diagnostic + prognostic + assistant chain on a signal."""
    diag: Diagnosis = quick_model.diagnose(
        np.asarray(res.signal, dtype=np.float64), res.fs, res.shaft_hz,
        res.meta["resonance"], res.meta["bearing_frequencies"],
    )
    rul = estimate_rul(diag.prediction, diag.severity_estimate, diag.confidence)
    risk = estimate_risk(diag.prediction, diag.severity_estimate, diag.confidence,
                         temperature=res.temperature)
    assistant = build_explanation(diag, rul, risk, res.machine.id)
    return {
        "prediction": diag.prediction,
        "confidence": round(diag.confidence, 4),
        "probabilities": diag.probabilities,
        "severity_estimate": diag.severity_estimate,
        "physics": {
            "dominant_frequencies": diag.dominant_frequencies,
            "matched_signatures": diag.matched_signatures,
            "interpretation": diag.physics_interpretation,
        },
        "rul": rul.as_dict(),
        "risk": risk.as_dict(),
        "recommendation": assistant["maintenance"],
        "assistant": assistant,
        "latency_ms": diag.latency_ms,
    }


def infer_to_simulation(req: InferRequest) -> SimulationResult:
    """
    Produce a SimulationResult from an InferRequest — either by simulating the
    requested fault, or by wrapping a raw user-supplied signal.
    """
    if req.signal is not None and len(req.signal) > 8:
        signal = np.asarray(req.signal, dtype=np.float32)
        fs = float(req.sampling_rate)
        shaft_hz = req.shaft_hz or (req.rpm / 60.0 if req.rpm else fs / 1024.0)
        from app.core.constants import MACHINE_SPECS
        from app.twin.bearing import bearing_frequencies
        machine = MACHINE_SPECS.get(req.machine_type, MACHINE_SPECS["motor"])
        resonance = req.resonance or machine.resonances[0]
        bf = req.bearing_frequencies or bearing_frequencies(machine.bearing, shaft_hz).as_dict()
        meta = {
            "machine_type": machine.id, "failure_mode": "unknown", "severity": None,
            "rpm": round(shaft_hz * 60, 1), "shaft_freq": round(shaft_hz, 3),
            "sampling_rate": int(fs), "duration": round(len(signal) / fs, 3),
            "n_samples": int(len(signal)), "temperature": None, "resonance": resonance,
            "bearing_frequencies": bf, "gmf": round((machine.gear_teeth or 0) * shaft_hz, 3),
            "units": "g",
        }
        return SimulationResult(
            t=np.arange(len(signal)) / fs, signal=signal, fs=fs, machine=machine,
            failure_mode="unknown", severity=0.0, shaft_hz=shaft_hz,
            temperature=45.0, markers={}, meta=meta,
        )

    # Simulation path.
    cfg = SimConfig(
        machine_type=req.machine_type, failure_mode=req.failure_mode or "bearing_defect",
        severity=req.severity, rpm=req.rpm, load=req.load, sampling_rate=req.sampling_rate,
        duration=req.duration, sensor_placement=req.sensor_placement,
        randomize=DomainRandomization.full(),
    )
    return simulate(cfg)
