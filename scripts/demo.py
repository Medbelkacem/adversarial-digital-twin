#!/usr/bin/env python3
"""
Command-line Jury Demo — runs the full physics -> features -> AI -> assistant
pipeline in-process, with no server or browser required. Ideal as a fallback if
the network is down during a live pitch.

Usage:
    python scripts/demo.py                      # random headline fault
    python scripts/demo.py bearing_defect       # a specific fault
    python scripts/demo.py rotor_imbalance 0.9  # fault + severity

Run from the `backend/` directory (so `app` is importable), e.g.:
    cd backend && ../.venv/bin/python ../scripts/demo.py bearing_defect
"""
from __future__ import annotations

import os
import sys
import time

# Make `app` importable whether run from repo root or backend/.
_HERE = os.path.dirname(os.path.abspath(__file__))
for cand in (os.path.join(_HERE, "..", "backend"), os.path.join(_HERE, "..")):
    if os.path.isdir(os.path.join(cand, "app")):
        sys.path.insert(0, os.path.abspath(cand))
        break

import numpy as np  # noqa: E402

from app.core.constants import FAILURE_MODES, MACHINE_SPECS  # noqa: E402
from app.datagen.randomization import DomainRandomization  # noqa: E402
from app.ml.inference import quick_model  # noqa: E402
from app.ml.rul import estimate_rul, estimate_risk  # noqa: E402
from app.services.assistant import build_explanation  # noqa: E402
from app.twin.simulator import SimConfig, simulate  # noqa: E402

BOLD, CYAN, GREEN, RED, YEL, DIM, RST = (
    "\033[1m", "\033[36m", "\033[32m", "\033[31m", "\033[33m", "\033[2m", "\033[0m")


def bar(value: float, width: int = 30, color: str = CYAN) -> str:
    filled = int(round(value * width))
    return f"{color}{'█' * filled}{DIM}{'░' * (width - filled)}{RST}"


def main() -> None:
    failure = sys.argv[1] if len(sys.argv) > 1 else "bearing_defect"
    severity = float(sys.argv[2]) if len(sys.argv) > 2 else 0.8
    if failure not in FAILURE_MODES:
        print(f"{RED}Unknown failure '{failure}'. Choose from:{RST}\n  " +
              "\n  ".join(FAILURE_MODES))
        sys.exit(1)

    print(f"\n{BOLD}{CYAN}╔══════════════════════════════════════════════════════════╗{RST}")
    print(f"{BOLD}{CYAN}║   ADVERSARIAL DIGITAL TWIN — Jury Demo (CLI)             ║{RST}")
    print(f"{BOLD}{CYAN}╚══════════════════════════════════════════════════════════╝{RST}\n")

    print(f"{DIM}Warming up the AI model (first run trains on synthetic data)...{RST}")
    t_warm = time.perf_counter()
    quick_model.fit()
    print(f"{DIM}Model ready in {time.perf_counter()-t_warm:.1f}s "
          f"({quick_model.n_train} synthetic samples).{RST}\n")

    # Pick a machine archetype for which this fault is physically applicable.
    headline = {"broken_gear_tooth": "gearbox", "cavitation": "pump",
                "electrical_imbalance": "motor", "rotor_imbalance": "fan",
                "shaft_misalignment": "pump"}
    machine = headline.get(failure, next(
        (m for m, s in MACHINE_SPECS.items() if failure in s.applicable_failures), "motor"))

    t0 = time.perf_counter()
    print(f"{BOLD}1) Digital twin synthesises a '{failure}' signal on a {machine} "
          f"(severity {severity:.0%})...{RST}")
    cfg = SimConfig(machine_type=machine, failure_mode=failure, severity=severity,
                    sampling_rate=25_600, duration=0.5,
                    randomize=DomainRandomization(gaussian_noise=True, gaussian_noise_std=0.05))
    res = simulate(cfg)
    sig = np.asarray(res.signal, dtype=np.float64)
    print(f"   {DIM}{sig.size} samples @ {res.fs/1000:.1f} kHz | "
          f"shaft {res.shaft_hz:.1f} Hz | temp {res.temperature:.1f} °C{RST}\n")

    print(f"{BOLD}2) AI diagnoses the signal...{RST}")
    diag = quick_model.diagnose(sig, res.fs, res.shaft_hz, res.meta["resonance"],
                                res.meta["bearing_frequencies"])
    rul = estimate_rul(diag.prediction, diag.severity_estimate, diag.confidence)
    risk = estimate_risk(diag.prediction, diag.severity_estimate, diag.confidence,
                         res.temperature)
    assistant = build_explanation(diag, rul, risk, res.machine.id)
    elapsed = time.perf_counter() - t0

    correct = diag.prediction == failure
    mark = f"{GREEN}✓ CORRECT{RST}" if correct else f"{RED}✗ (expected {failure}){RST}"
    print(f"   Prediction : {BOLD}{diag.prediction}{RST}  {mark}")
    print(f"   Confidence : {bar(diag.confidence)} {diag.confidence:.0%}")
    print(f"   Severity   : {bar(diag.severity_estimate, color=YEL)} {diag.severity_estimate:.0%}")
    rc = RED if risk.level in ("high", "critical") else GREEN
    print(f"   Risk       : {rc}{risk.level.upper()} ({risk.score:.0f}/100){RST}")
    print(f"   RUL        : ~{rul.estimated_hours/24:.0f} days "
          f"({rul.degradation_stage} stage)\n")

    print(f"{BOLD}3) AI maintenance assistant:{RST}")
    print(f"   {CYAN}What:{RST} {assistant['explanation']}")
    print(f"   {CYAN}Why :{RST} {assistant['physical_interpretation']}")
    print(f"   {CYAN}Do  :{RST} {assistant['maintenance']}")
    print(f"   {CYAN}RUL :{RST} {assistant['rul_text']}")
    print(f"   {CYAN}Risk:{RST} {assistant['risk_text']}\n")

    verdict = GREEN if elapsed < 10 else RED
    print(f"{BOLD}Total pipeline time: {verdict}{elapsed*1000:.0f} ms{RST} "
          f"{DIM}(target < 10,000 ms){RST}\n")


if __name__ == "__main__":
    main()
