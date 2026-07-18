"""Real-machine validation & sim-to-real training-regime comparison."""
from __future__ import annotations

import numpy as np
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.api.helpers import diagnosis_bundle
from app.core.constants import MACHINE_SPECS
from app.ml.validation import compare_training_regimes
from app.schemas.api import ValidationCompareRequest
from app.services.importers import load_signal
from app.twin.bearing import bearing_frequencies
from app.twin.simulator import SimulationResult

router = APIRouter(tags=["validation"])


@router.post("/validation/compare")
def compare(req: ValidationCompareRequest) -> dict:
    """Compare synthetic-only vs real-only vs hybrid training on a real hold-out."""
    return compare_training_regimes(
        samples_per_class=req.n_samples_per_class, real_noise=req.real_noise,
    )


@router.get("/validation/datasets")
def known_datasets() -> dict:
    """Public benchmark datasets the platform is designed to validate against."""
    return {
        "datasets": [
            {"id": "cwru", "name": "CWRU Bearing Dataset",
             "org": "Case Western Reserve University",
             "modality": "vibration", "faults": ["inner_race", "outer_race", "ball"],
             "url": "https://engineering.case.edu/bearingdatacenter"},
            {"id": "paderborn", "name": "Paderborn Bearing Dataset",
             "org": "Paderborn University KAt", "modality": "vibration + current",
             "faults": ["inner_race", "outer_race"], "url": "https://mb.uni-paderborn.de"},
            {"id": "ims", "name": "IMS Bearing Run-to-Failure",
             "org": "NASA PCoE / University of Cincinnati", "modality": "vibration",
             "faults": ["run_to_failure"], "url": "https://data.nasa.gov"},
            {"id": "mimii", "name": "MIMII Acoustic Dataset",
             "org": "Hitachi", "modality": "acoustic",
             "faults": ["pump", "fan", "valve", "slider"],
             "url": "https://zenodo.org/record/3384388"},
        ],
        "supported_import_formats": ["csv", "wav", "txt", "mat", "parquet"],
        "note": ("Upload real recordings via /validation/import (CSV/WAV/TXT/MAT) to "
                 "evaluate models trained on synthetic data against real signals."),
    }


@router.post("/validation/import")
async def import_and_infer(
    file: UploadFile = File(...),
    machine_type: str = Form("motor"),
    rpm: float = Form(1490.0),
    sampling_rate: float = Form(25_600.0),
) -> dict:
    """
    Import a real recording (CSV/WAV/TXT/MAT), run the synthetic-trained model on
    it, and return the full diagnosis — the Layer-4 real-machine validation path.
    """
    data = await file.read()
    try:
        signal, fs_detected = load_signal(file.filename or "upload.csv", data)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not parse file: {exc}")
    if signal.size < 16:
        raise HTTPException(status_code=422, detail="Signal too short (need >= 16 samples).")

    fs = float(fs_detected or sampling_rate)
    machine = MACHINE_SPECS.get(machine_type, MACHINE_SPECS["motor"])
    shaft_hz = rpm / 60.0
    resonance = machine.resonances[0]
    bf = bearing_frequencies(machine.bearing, shaft_hz).as_dict()

    meta = {
        "machine_type": machine.id, "failure_mode": "unknown",
        "source": file.filename, "rpm": round(rpm, 1), "shaft_freq": round(shaft_hz, 3),
        "sampling_rate": int(fs), "n_samples": int(signal.size),
        "duration": round(signal.size / fs, 3), "temperature": None,
        "resonance": resonance, "bearing_frequencies": bf,
        "gmf": round((machine.gear_teeth or 0) * shaft_hz, 3), "units": "raw",
    }
    res = SimulationResult(
        t=np.arange(signal.size) / fs, signal=signal.astype(np.float32), fs=fs,
        machine=machine, failure_mode="unknown", severity=0.0, shaft_hz=shaft_hz,
        temperature=45.0, markers={}, meta=meta,
    )
    bundle = diagnosis_bundle(res)
    bundle["meta"] = meta
    bundle["imported_from"] = file.filename
    return bundle
