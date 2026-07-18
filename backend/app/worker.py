"""
Celery worker for long-running jobs (dataset generation, batch training).

Offloads heavy work off the API request path so the platform scales horizontally:
API nodes stay responsive while a pool of workers crunches datasets and trainings,
coordinated through Redis. Degrades to a synchronous in-process fallback when
Celery/Redis are unavailable, so the same call site works in every environment.
"""
from __future__ import annotations

from app.config import settings
from app.core.logging import get_logger

log = get_logger("adt.worker")

try:
    from celery import Celery
    _HAS_CELERY = True
except Exception:  # pragma: no cover
    _HAS_CELERY = False


if _HAS_CELERY:
    celery_app = Celery(
        "adt",
        broker=settings.redis_url,
        backend=settings.redis_url,
    )
    celery_app.conf.update(
        task_serializer="json", result_serializer="json", accept_content=["json"],
        task_track_started=True, worker_max_tasks_per_child=50,
    )

    @celery_app.task(name="adt.generate_dataset")
    def generate_dataset_task(samples_per_class: int = 40, duration: float = 0.3,
                              seed: int = 42) -> dict:
        from app.ml.dataset import build_dataset
        ds = build_dataset(samples_per_class=samples_per_class, duration=duration, seed=seed)
        return {"n_samples": ds.n, "n_features": int(ds.X_feat.shape[1]),
                "classes": ds.class_names}

    @celery_app.task(name="adt.train")
    def train_task(n_samples_per_class: int = 40, models: list | None = None) -> dict:
        from app.ml.dataset import build_dataset
        from app.ml.trainer import train_and_compare
        ds = build_dataset(samples_per_class=n_samples_per_class)
        out = train_and_compare(ds, model_names=models)
        return {"best_model": out.best_model, "results": out.results}

else:  # pragma: no cover - Celery not installed
    celery_app = None

    def generate_dataset_task(samples_per_class: int = 40, duration: float = 0.3,
                              seed: int = 42) -> dict:
        from app.ml.dataset import build_dataset
        ds = build_dataset(samples_per_class=samples_per_class, duration=duration, seed=seed)
        return {"n_samples": ds.n, "n_features": int(ds.X_feat.shape[1]),
                "classes": ds.class_names}

    def train_task(n_samples_per_class: int = 40, models: list | None = None) -> dict:
        from app.ml.dataset import build_dataset
        from app.ml.trainer import train_and_compare
        ds = build_dataset(samples_per_class=n_samples_per_class)
        out = train_and_compare(ds, model_names=models)
        return {"best_model": out.best_model, "results": out.results}
