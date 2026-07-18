"""Synthetic dataset generation & preview endpoints."""
from __future__ import annotations

import hashlib
import json

import numpy as np
from fastapi import APIRouter

from app.core.constants import FAILURE_MODES
from app.ml.dataset import build_dataset
from app.schemas.api import DatasetGenerateRequest

router = APIRouter(tags=["dataset"])


@router.post("/dataset/generate")
def generate_dataset(req: DatasetGenerateRequest) -> dict:
    """
    Build a labelled synthetic dataset and return summary statistics + a small
    per-class preview (sparkline windows) for the dataset explorer.
    """
    ds = build_dataset(
        samples_per_class=req.samples_per_class, machines=req.machines,
        classes=req.classes, domain_randomize=req.domain_randomize,
        duration=req.duration, sampling_rate=req.sampling_rate, seed=req.seed,
    )

    # Class distribution.
    labels, counts = np.unique(ds.y, return_counts=True)
    distribution = [
        {"label": FAILURE_MODES[int(l)], "count": int(c)}
        for l, c in zip(labels, counts)
    ]

    # One representative raw window per class for the gallery.
    preview = []
    for l in labels:
        idx = int(np.where(ds.y == l)[0][0])
        w = ds.X_raw[idx]
        step = max(1, w.size // 160)
        preview.append({
            "label": FAILURE_MODES[int(l)],
            "window": [round(float(v), 4) for v in w[::step]],
        })

    signature = hashlib.sha256(json.dumps({
        "spc": req.samples_per_class, "dr": req.domain_randomize,
        "dur": req.duration, "fs": req.sampling_rate, "seed": req.seed,
    }, sort_keys=True).encode()).hexdigest()[:16]

    return {
        "n_samples": ds.n,
        "n_features": ds.X_feat.shape[1],
        "feature_names": ds.feature_names,
        "class_names": ds.class_names,
        "distribution": distribution,
        "preview": preview,
        "signature": signature,
        "raw_window_length": ds.X_raw.shape[1],
    }
