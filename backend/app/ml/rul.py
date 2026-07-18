"""
Remaining Useful Life (RUL) & risk estimation.

A transparent, physics-informed prognostic model. Rather than pretending to a
precision we cannot have from a single snapshot, we map the estimated severity
and fault type onto a degradation timeline calibrated per failure mode (how fast
each fault type typically progresses to functional failure), and express the
result as an interval with an explicit degradation stage.

This is deliberately interpretable: a maintenance engineer can see *why* the RUL
is what it is, which is what earns trust on the shop floor.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np


# Nominal time-to-failure envelope (hours) at severity≈1.0 for each fault type,
# reflecting how quickly each defect typically escalates once detectable.
_FAILURE_HORIZON_HOURS = {
    "healthy": 20000.0,
    "bearing_defect": 720.0,           # weeks
    "rotor_imbalance": 2200.0,
    "shaft_misalignment": 1500.0,
    "broken_gear_tooth": 300.0,        # escalates fast
    "cavitation": 900.0,
    "looseness": 1800.0,
    "bent_shaft": 1200.0,
    "lubrication_degradation": 1400.0,
    "rotor_rub": 240.0,                # very fast — contact damage
    "electrical_imbalance": 1600.0,
}

_STAGES = [
    (0.15, "incipient"),
    (0.35, "early"),
    (0.60, "developing"),
    (0.80, "advanced"),
    (1.01, "severe"),
]


@dataclass
class RUL:
    estimated_hours: float
    confidence_interval: tuple[float, float]
    degradation_stage: str

    def as_dict(self) -> dict:
        return {
            "estimated_hours": round(self.estimated_hours, 1),
            "estimated_days": round(self.estimated_hours / 24.0, 2),
            "confidence_interval": [round(self.confidence_interval[0], 1),
                                    round(self.confidence_interval[1], 1)],
            "degradation_stage": self.degradation_stage,
        }


@dataclass
class Risk:
    score: float          # 0..100
    level: str            # low | medium | high | critical

    def as_dict(self) -> dict:
        return {"score": round(self.score, 1), "level": self.level}


def _stage(severity: float) -> str:
    for thr, name in _STAGES:
        if severity < thr:
            return name
    return "severe"


def estimate_rul(failure_mode: str, severity: float, confidence: float) -> RUL:
    """Map (fault type, severity) onto a remaining-useful-life interval."""
    horizon = _FAILURE_HORIZON_HOURS.get(failure_mode, 1500.0)
    if failure_mode == "healthy":
        return RUL(estimated_hours=horizon,
                   confidence_interval=(horizon * 0.7, horizon * 1.3),
                   degradation_stage="nominal")

    sev = float(np.clip(severity, 0.02, 1.0))
    # Non-linear remaining life: life collapses as severity -> 1 (P-F curve shape).
    remaining_fraction = (1.0 - sev) ** 1.6
    est = max(horizon * 0.02, horizon * remaining_fraction)

    # Interval widens when model confidence is low.
    width = (1.0 - confidence) * 0.6 + 0.2
    lo = est * (1.0 - width)
    hi = est * (1.0 + width)
    return RUL(estimated_hours=est, confidence_interval=(max(0.0, lo), hi),
               degradation_stage=_stage(sev))


def estimate_risk(failure_mode: str, severity: float, confidence: float,
                  temperature: float | None = None) -> Risk:
    """
    Composite risk score (0-100) blending severity, fault criticality, model
    confidence and optional temperature.
    """
    if failure_mode == "healthy":
        base = 5.0 * severity
        return Risk(score=base, level="low")

    criticality = {
        "broken_gear_tooth": 1.0, "rotor_rub": 1.0, "bearing_defect": 0.9,
        "cavitation": 0.75, "shaft_misalignment": 0.7, "bent_shaft": 0.7,
        "electrical_imbalance": 0.65, "looseness": 0.6, "rotor_imbalance": 0.6,
        "lubrication_degradation": 0.7,
    }.get(failure_mode, 0.6)

    score = 100.0 * (0.55 * severity + 0.30 * criticality * severity + 0.15 * confidence)
    if temperature is not None and temperature > 70:
        score = min(100.0, score + (temperature - 70) * 0.5)
    score = float(np.clip(score, 0, 100))

    level = ("critical" if score >= 75 else "high" if score >= 50
             else "medium" if score >= 25 else "low")
    return Risk(score=score, level=level)
