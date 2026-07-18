"""Training endpoint: generate a dataset, train the zoo, compare, register."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import uuid

from fastapi import APIRouter

from app.ml.dataset import build_dataset
from app.ml.registry import registry, ExperimentRun
from app.ml.trainer import train_and_compare, ALL_MODELS
from app.schemas.api import TrainRequest

router = APIRouter(tags=["training"])


@router.get("/train/models")
def available_models() -> dict:
    """List the model zoo the training engine can compare."""
    from app.ml.trainer import (
        CLASSICAL_MODELS, ANOMALY_MODELS, DEEP_MODELS, UNSUPERVISED_DEEP,
    )
    return {
        "classical": CLASSICAL_MODELS,
        "anomaly": ANOMALY_MODELS,
        "deep": DEEP_MODELS,
        "unsupervised_deep": UNSUPERVISED_DEEP,
        "all": ALL_MODELS,
    }


@router.post("/train")
def train(req: TrainRequest) -> dict:
    run_id = f"run-{uuid.uuid4().hex[:10]}"
    created_at = dt.datetime.now(dt.timezone.utc).isoformat()

    ds = build_dataset(
        samples_per_class=req.n_samples_per_class, domain_randomize=req.domain_randomize,
        duration=req.duration, seed=req.seed,
    )
    out = train_and_compare(
        ds, model_names=req.models, embedding_method=req.embedding_method, seed=req.seed,
    )

    signature = hashlib.sha256(json.dumps({
        "spc": req.n_samples_per_class, "dur": req.duration,
        "dr": req.domain_randomize, "seed": req.seed,
    }, sort_keys=True).encode()).hexdigest()[:16]

    # Register the best model + record the experiment (audit trail).
    if req.register_best and out.best_model != "none":
        best = next((r for r in out.results if r["model"] == out.best_model), None)
        if best:
            registry.register_model(
                name=best["model"], kind=best["kind"], accuracy=best["accuracy"],
                f1=best["f1"], size_kb=best["model_size_kb"], run_id=run_id,
                created_at=created_at, dataset_signature=signature,
            )

    registry.record_run(ExperimentRun(
        run_id=run_id, created_at=created_at, n_samples=ds.n,
        models=[r["model"] for r in out.results], best_model=out.best_model,
        summary={r["model"]: {"f1": r["f1"], "accuracy": r["accuracy"]} for r in out.results},
    ))

    return {
        "run_id": run_id,
        "created_at": created_at,
        "n_samples": ds.n,
        "n_features": ds.X_feat.shape[1],
        "dataset_signature": signature,
        "results": out.results,
        "best_model": out.best_model,
        "embeddings": out.embeddings,
    }
