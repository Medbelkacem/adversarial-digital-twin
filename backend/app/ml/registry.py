"""
Model registry & experiment tracking (lightweight, file-backed).

Records every training run and every registered model with immutable, versioned
metadata — the audit trail an industrial customer expects. Persists to a JSON
sidecar so it survives restarts without requiring a database, but the same
interface would sit cleanly on top of SQLAlchemy in production.
"""
from __future__ import annotations

import json
import os
import threading
import uuid
from dataclasses import dataclass, asdict, field
from typing import Optional

from app.config import settings
from app.core.logging import get_logger

log = get_logger("adt.registry")


@dataclass
class ModelRecord:
    id: str
    name: str
    kind: str
    version: int
    accuracy: float
    f1: float
    size_kb: float
    created_at: str
    run_id: str
    dataset_signature: str = ""
    exported_formats: list[str] = field(default_factory=list)
    tags: list[str] = field(default_factory=list)


@dataclass
class ExperimentRun:
    run_id: str
    created_at: str
    n_samples: int
    models: list[str]
    best_model: str
    summary: dict = field(default_factory=dict)


class ModelRegistry:
    def __init__(self, path: str | None = None) -> None:
        self._lock = threading.Lock()
        self._path = path or os.path.join(settings.model_dir, "registry.json")
        self._models: dict[str, ModelRecord] = {}
        self._runs: dict[str, ExperimentRun] = {}
        self._version_counter: dict[str, int] = {}
        self._load()

    # --- persistence ---------------------------------------------------- #
    def _load(self) -> None:
        try:
            with open(self._path, "r") as fh:
                data = json.load(fh)
            self._models = {k: ModelRecord(**v) for k, v in data.get("models", {}).items()}
            self._runs = {k: ExperimentRun(**v) for k, v in data.get("runs", {}).items()}
            self._version_counter = data.get("versions", {})
        except FileNotFoundError:
            pass
        except Exception as exc:  # corrupt file shouldn't take down the API
            log.warning("registry load failed: %s", exc)

    def _save(self) -> None:
        os.makedirs(os.path.dirname(self._path), exist_ok=True)
        data = {
            "models": {k: asdict(v) for k, v in self._models.items()},
            "runs": {k: asdict(v) for k, v in self._runs.items()},
            "versions": self._version_counter,
        }
        tmp = self._path + ".tmp"
        with open(tmp, "w") as fh:
            json.dump(data, fh, indent=2)
        os.replace(tmp, self._path)

    # --- API ------------------------------------------------------------ #
    def register_model(self, name: str, kind: str, accuracy: float, f1: float,
                       size_kb: float, run_id: str, created_at: str,
                       dataset_signature: str = "") -> ModelRecord:
        with self._lock:
            version = self._version_counter.get(name, 0) + 1
            self._version_counter[name] = version
            rec = ModelRecord(
                id=f"{name}-v{version}-{uuid.uuid4().hex[:8]}", name=name, kind=kind,
                version=version, accuracy=accuracy, f1=f1, size_kb=size_kb,
                created_at=created_at, run_id=run_id, dataset_signature=dataset_signature,
                exported_formats=[],
            )
            self._models[rec.id] = rec
            self._save()
            return rec

    def record_run(self, run: ExperimentRun) -> None:
        with self._lock:
            self._runs[run.run_id] = run
            self._save()

    def list_models(self) -> list[dict]:
        return [asdict(m) for m in sorted(
            self._models.values(), key=lambda r: r.created_at, reverse=True)]

    def list_runs(self) -> list[dict]:
        return [asdict(r) for r in sorted(
            self._runs.values(), key=lambda r: r.created_at, reverse=True)]

    def get_model(self, model_id: str) -> Optional[dict]:
        rec = self._models.get(model_id)
        return asdict(rec) if rec else None

    def mark_exported(self, model_id: str, fmt: str) -> Optional[dict]:
        with self._lock:
            rec = self._models.get(model_id)
            if not rec:
                return None
            if fmt not in rec.exported_formats:
                rec.exported_formats.append(fmt)
            self._save()
            return asdict(rec)


registry = ModelRegistry()
