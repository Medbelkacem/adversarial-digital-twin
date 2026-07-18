"""
Integrated maintenance AI assistant.

Turns a raw diagnosis into a plain-language explanation a technician or plant
manager can act on: what was detected, how confident, the physical reason, the
recommended maintenance action, the estimated remaining useful life and the
business risk. Fully deterministic and offline — no external LLM dependency — so
it is reliable during a live jury demo, while the design leaves a clean seam to
swap in a hosted LLM (e.g. via an AI gateway) for richer narratives.
"""
from __future__ import annotations

from app.core.constants import FAILURE_SPECS
from app.ml.inference import Diagnosis
from app.ml.rul import RUL, Risk


# Concrete, standards-aware maintenance playbook per failure mode.
_MAINTENANCE = {
    "healthy": "No action required. Continue routine condition monitoring at the normal interval.",
    "bearing_defect": (
        "Schedule bearing replacement. Confirm the defect location via envelope analysis "
        "(outer/inner race or rolling element), verify lubrication, and inspect the shaft "
        "seat and housing fit. Trend the envelope amplitude to plan the outage."
    ),
    "rotor_imbalance": (
        "Perform single- or two-plane field balancing. Inspect the rotor/impeller for "
        "fouling, erosion, deposits or lost balance weights before re-balancing."
    ),
    "shaft_misalignment": (
        "Perform precision laser shaft alignment. Check coupling condition, soft foot, "
        "and thermal growth compensation. Re-check alignment at operating temperature."
    ),
    "broken_gear_tooth": (
        "Stop the machine at the earliest safe opportunity and inspect the gear mesh. "
        "A cracked/broken tooth can fail catastrophically; plan gear replacement and "
        "inspect bearings and lubrication for secondary damage."
    ),
    "cavitation": (
        "Restore adequate NPSH: check suction pressure, strainer/filter blockage, valve "
        "position and fluid temperature. Reduce flow demand or trim the impeller if the "
        "duty point is off-curve. Inspect the impeller for erosion pitting."
    ),
    "looseness": (
        "Inspect and re-torque mounting bolts, baseplate and bearing housings. Check for "
        "worn fits, cracked welds and structural resonance. Re-grout the baseplate if soft."
    ),
    "bent_shaft": (
        "Verify runout with a dial indicator; straighten or replace the shaft. Inspect the "
        "coupling and re-balance/re-align after correction."
    ),
    "lubrication_degradation": (
        "Re-lubricate with the correct grade and quantity; sample and analyse the oil/grease "
        "for contamination and wear metals. Verify the relubrication interval and seals — "
        "acting now typically prevents a bearing failure."
    ),
    "rotor_rub": (
        "Investigate clearances immediately. Check seal/bearing clearances, thermal bow, and "
        "alignment. Rub causes rapid contact damage — reduce load and inspect at the earliest "
        "safe stop."
    ),
    "electrical_imbalance": (
        "Check supply-voltage balance and connections; test for broken rotor bars, air-gap "
        "eccentricity and stator faults via MCSA. Correct the electrical fault before it "
        "overheats the winding."
    ),
}

_LEVEL_URGENCY = {
    "low": "Routine — address at the next scheduled maintenance window.",
    "medium": "Plan — schedule intervention within the coming weeks; keep trending.",
    "high": "Priority — schedule intervention within days and increase monitoring frequency.",
    "critical": "Urgent — plan a controlled shutdown as soon as safely possible.",
}


def _confidence_word(c: float) -> str:
    return ("very high" if c >= 0.9 else "high" if c >= 0.75
            else "moderate" if c >= 0.55 else "low")


def build_explanation(
    diagnosis: Diagnosis, rul: RUL, risk: Risk, machine_type: str,
) -> dict:
    """Compose the assistant's structured, human-readable report."""
    spec = FAILURE_SPECS.get(diagnosis.prediction)
    name = spec.name if spec else diagnosis.prediction
    conf_word = _confidence_word(diagnosis.confidence)

    if diagnosis.prediction == "healthy":
        explanation = (
            f"The {machine_type} appears healthy. The vibration signature is dominated by a "
            f"small synchronous (1x) component with a low, stable noise floor and no "
            f"characteristic defect frequencies standing out ({conf_word} confidence, "
            f"{diagnosis.confidence:.0%})."
        )
    else:
        explanation = (
            f"A **{name}** fault was detected on the {machine_type} with {conf_word} "
            f"confidence ({diagnosis.confidence:.0%}) and an estimated severity of "
            f"{diagnosis.severity_estimate:.0%}. "
            f"{spec.description if spec else ''}"
        )

    physical = diagnosis.physics_interpretation
    maintenance = _MAINTENANCE.get(diagnosis.prediction, "Investigate and follow the OEM manual.")

    rul_text = (
        f"Estimated remaining useful life ≈ {rul.estimated_hours/24:.0f} days "
        f"({rul.estimated_hours:.0f} h), interval "
        f"{rul.confidence_interval[0]/24:.0f}–{rul.confidence_interval[1]/24:.0f} days. "
        f"Degradation stage: {rul.degradation_stage}."
    )
    risk_text = (
        f"Risk score {risk.score:.0f}/100 ({risk.level.upper()}). "
        f"{_LEVEL_URGENCY.get(risk.level, '')}"
    )

    return {
        "explanation": explanation,
        "physical_interpretation": physical,
        "maintenance": maintenance,
        "rul_text": rul_text,
        "risk_text": risk_text,
        "urgency": _LEVEL_URGENCY.get(risk.level, ""),
        "matched_signatures": diagnosis.matched_signatures,
        "dominant_frequencies": diagnosis.dominant_frequencies,
    }
