"""
Training & model-comparison engine.

Trains a heterogeneous zoo of models on one synthetic dataset and produces a
uniform, chart-ready comparison: accuracy / precision / recall / F1, micro-
averaged ROC & PR curves, confusion matrix, latency, inference time and model
size — plus a 2-D latent embedding of the feature space for the UI scatter.

Every model is wrapped defensively so a single unavailable dependency (XGBoost,
LightGBM, PyTorch) degrades to "skipped" instead of failing the whole run.
"""
from __future__ import annotations

import pickle
import time
from dataclasses import dataclass, field
from typing import Callable, Optional

import numpy as np

from sklearn.ensemble import (
    RandomForestClassifier, ExtraTreesClassifier, GradientBoostingClassifier,
    IsolationForest,
)
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier
from sklearn.svm import OneClassSVM
from sklearn.preprocessing import StandardScaler, label_binarize
from sklearn.decomposition import PCA
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    confusion_matrix, roc_curve, auc, precision_recall_curve, average_precision_score,
)

from app.core.constants import FAILURE_MODES
from app.core.logging import get_logger
from app.ml.dataset import Dataset

log = get_logger("adt.trainer")

# Optional gradient-boosting libraries.
try:
    from xgboost import XGBClassifier  # type: ignore
    _HAS_XGB = True
except Exception:
    _HAS_XGB = False
try:
    from lightgbm import LGBMClassifier  # type: ignore
    _HAS_LGBM = True
except Exception:
    _HAS_LGBM = False

from app.ml import torch_models


# --------------------------------------------------------------------------- #
# Model registry (name -> factory). Classical + anomaly models.
# --------------------------------------------------------------------------- #
def _classical_factories() -> dict[str, Callable[[], object]]:
    fac: dict[str, Callable[[], object]] = {
        "random_forest": lambda: RandomForestClassifier(
            n_estimators=200, max_depth=None, n_jobs=-1, random_state=0),
        "extra_trees": lambda: ExtraTreesClassifier(
            n_estimators=200, n_jobs=-1, random_state=0),
        "gradient_boosting": lambda: GradientBoostingClassifier(random_state=0),
        # NB: `multi_class` was removed in scikit-learn 1.7+; multinomial is the
        # default for multiclass, so we simply omit it.
        "logistic_regression": lambda: LogisticRegression(max_iter=1000),
        "mlp": lambda: MLPClassifier(
            hidden_layer_sizes=(128, 64), max_iter=300, early_stopping=True, random_state=0),
    }
    if _HAS_XGB:
        fac["xgboost"] = lambda: XGBClassifier(
            n_estimators=250, max_depth=6, learning_rate=0.1, subsample=0.9,
            tree_method="hist", eval_metric="mlogloss", n_jobs=-1, random_state=0)
    if _HAS_LGBM:
        fac["lightgbm"] = lambda: LGBMClassifier(
            n_estimators=300, num_leaves=63, learning_rate=0.08, n_jobs=-1,
            random_state=0, verbose=-1)
    return fac


CLASSICAL_MODELS = list(_classical_factories().keys())
ANOMALY_MODELS = ["isolation_forest", "one_class_svm"]
DEEP_MODELS = ["cnn", "lstm", "transformer", "tcn"]
UNSUPERVISED_DEEP = ["autoencoder"]

ALL_MODELS = CLASSICAL_MODELS + ANOMALY_MODELS + DEEP_MODELS + UNSUPERVISED_DEEP


@dataclass
class ModelResult:
    model: str
    kind: str                      # classifier | anomaly | deep | autoencoder
    accuracy: float
    precision: float
    recall: float
    f1: float
    train_time_ms: float
    inference_ms: float
    model_size_kb: float
    labels: list[str]
    confusion_matrix: list[list[int]]
    roc: dict
    pr: dict
    available: bool = True
    note: str = ""
    loss_curve: list[float] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "model": self.model,
            "kind": self.kind,
            "accuracy": round(self.accuracy, 4),
            "precision": round(self.precision, 4),
            "recall": round(self.recall, 4),
            "f1": round(self.f1, 4),
            "train_time_ms": round(self.train_time_ms, 1),
            "inference_ms": round(self.inference_ms, 4),
            "model_size_kb": round(self.model_size_kb, 2),
            "labels": self.labels,
            "confusion_matrix": self.confusion_matrix,
            "roc": self.roc,
            "pr": self.pr,
            "available": self.available,
            "note": self.note,
            "loss_curve": self.loss_curve,
        }


def _micro_roc_pr(y_true: np.ndarray, proba: np.ndarray, classes: list[int]) -> tuple[dict, dict]:
    """Micro-averaged one-vs-rest ROC and PR curves (single plottable curve)."""
    Y = label_binarize(y_true, classes=classes)
    if Y.shape[1] == 1:  # binary edge case
        Y = np.hstack([1 - Y, Y])
    # Align proba columns to `classes`.
    fpr, tpr, _ = roc_curve(Y.ravel(), proba.ravel())
    roc_auc = auc(fpr, tpr)
    prec, rec, _ = precision_recall_curve(Y.ravel(), proba.ravel())
    ap = average_precision_score(Y, proba, average="micro")

    def _thin(a: np.ndarray, n: int = 100) -> list[float]:
        if a.size <= n:
            return [round(float(v), 4) for v in a]
        idx = np.linspace(0, a.size - 1, n).astype(int)
        return [round(float(v), 4) for v in a[idx]]

    roc = {"fpr": _thin(fpr), "tpr": _thin(tpr), "auc": round(float(roc_auc), 4)}
    pr = {"precision": _thin(prec), "recall": _thin(rec), "ap": round(float(ap), 4)}
    return roc, pr


def _size_kb(model) -> float:
    try:
        return len(pickle.dumps(model)) / 1024.0
    except Exception:
        return 0.0


def _metrics_from_pred(y_true, y_pred, labels_idx) -> tuple[float, float, float, float, list]:
    acc = accuracy_score(y_true, y_pred)
    prec = precision_score(y_true, y_pred, average="macro", zero_division=0)
    rec = recall_score(y_true, y_pred, average="macro", zero_division=0)
    f1 = f1_score(y_true, y_pred, average="macro", zero_division=0)
    cm = confusion_matrix(y_true, y_pred, labels=labels_idx).tolist()
    return acc, prec, rec, f1, cm


# --------------------------------------------------------------------------- #
# Per-family training routines
# --------------------------------------------------------------------------- #
def _train_classical(name, factory, Xtr, ytr, Xte, yte, labels_idx, label_names):
    t0 = time.perf_counter()
    model = factory()
    model.fit(Xtr, ytr)
    train_ms = (time.perf_counter() - t0) * 1000

    t1 = time.perf_counter()
    y_pred = model.predict(Xte)
    infer_ms = (time.perf_counter() - t1) * 1000 / max(1, len(Xte))

    acc, prec, rec, f1, cm = _metrics_from_pred(yte, y_pred, labels_idx)
    # Probabilities for ROC/PR (fall back to one-hot of prediction if unavailable).
    if hasattr(model, "predict_proba"):
        proba = model.predict_proba(Xte)
        # Ensure columns cover all labels_idx.
        proba = _align_proba(proba, model.classes_, labels_idx)
    else:
        proba = label_binarize(y_pred, classes=labels_idx).astype(float)
    roc, pr = _micro_roc_pr(yte, proba, labels_idx)

    return ModelResult(
        model=name, kind="classifier", accuracy=acc, precision=prec, recall=rec, f1=f1,
        train_time_ms=train_ms, inference_ms=infer_ms, model_size_kb=_size_kb(model),
        labels=label_names, confusion_matrix=cm, roc=roc, pr=pr,
    ), model


def _align_proba(proba, model_classes, labels_idx):
    """Reindex a probability matrix so its columns line up with labels_idx."""
    out = np.zeros((proba.shape[0], len(labels_idx)))
    col = {c: j for j, c in enumerate(model_classes)}
    for j, c in enumerate(labels_idx):
        if c in col:
            out[:, j] = proba[:, col[c]]
    return out


def _train_anomaly(name, Xtr, ytr, Xte, yte, label_names):
    """
    Unsupervised anomaly detectors trained on HEALTHY samples only, then scored as
    a binary healthy(0)/faulty(1) problem — the realistic "no failure data" setup.
    """
    healthy_mask = ytr == 0
    Xh = Xtr[healthy_mask]
    if Xh.shape[0] < 5:
        Xh = Xtr  # fallback

    t0 = time.perf_counter()
    if name == "isolation_forest":
        model = IsolationForest(n_estimators=200, contamination="auto", random_state=0)
    else:
        model = OneClassSVM(kernel="rbf", nu=0.1, gamma="scale")
    model.fit(Xh)
    train_ms = (time.perf_counter() - t0) * 1000

    y_true_bin = (yte != 0).astype(int)
    t1 = time.perf_counter()
    raw = model.predict(Xte)  # +1 inlier, -1 outlier
    infer_ms = (time.perf_counter() - t1) * 1000 / max(1, len(Xte))
    y_pred_bin = (raw == -1).astype(int)

    # Anomaly score for ROC/PR (higher = more anomalous).
    score = -model.decision_function(Xte)
    score_norm = (score - score.min()) / (np.ptp(score) + 1e-12)
    proba = np.column_stack([1 - score_norm, score_norm])

    acc = accuracy_score(y_true_bin, y_pred_bin)
    prec = precision_score(y_true_bin, y_pred_bin, zero_division=0)
    rec = recall_score(y_true_bin, y_pred_bin, zero_division=0)
    f1 = f1_score(y_true_bin, y_pred_bin, zero_division=0)
    cm = confusion_matrix(y_true_bin, y_pred_bin, labels=[0, 1]).tolist()
    roc, pr = _micro_roc_pr(y_true_bin, proba, [0, 1])

    return ModelResult(
        model=name, kind="anomaly", accuracy=acc, precision=prec, recall=rec, f1=f1,
        train_time_ms=train_ms, inference_ms=infer_ms, model_size_kb=_size_kb(model),
        labels=["healthy", "faulty"], confusion_matrix=cm, roc=roc, pr=pr,
        note="Trained on healthy data only (unsupervised).",
    )


def _train_deep(name, Xtr_raw, ytr, Xte_raw, yte, labels_idx, label_names):
    if not torch_models.TORCH_OK:
        return ModelResult(
            model=name, kind="deep", accuracy=0, precision=0, recall=0, f1=0,
            train_time_ms=0, inference_ms=0, model_size_kb=0, labels=label_names,
            confusion_matrix=[], roc={}, pr={}, available=False,
            note="PyTorch not installed — deep model skipped.",
        )
    out = torch_models.train_torch_classifier(
        name, Xtr_raw, ytr, Xte_raw, yte, n_classes=len(labels_idx), epochs=12,
    )
    proba = out["proba"]
    y_pred = labels_idx[np.argmax(proba, axis=1)] if False else np.argmax(proba, axis=1)
    # Map argmax positions (0..k-1) back to true label indices order.
    idx_to_label = {i: c for i, c in enumerate(sorted(set(ytr) | set(yte)))}
    y_pred = np.array([idx_to_label[i] for i in np.argmax(proba, axis=1)])
    acc, prec, rec, f1, cm = _metrics_from_pred(yte, y_pred, labels_idx)
    # Reorder proba columns to labels_idx order for ROC.
    proba_aligned = _align_proba(proba, sorted(set(ytr) | set(yte)), labels_idx)
    roc, pr = _micro_roc_pr(yte, proba_aligned, labels_idx)
    return ModelResult(
        model=name, kind="deep", accuracy=acc, precision=prec, recall=rec, f1=f1,
        train_time_ms=out["train_ms"], inference_ms=out["infer_ms"],
        model_size_kb=out["model_size_kb"], labels=label_names,
        confusion_matrix=cm, roc=roc, pr=pr, loss_curve=out["loss_curve"],
    )


def _train_autoencoder(Xtr_raw, ytr, Xte_raw, yte, label_names):
    if not torch_models.TORCH_OK:
        return ModelResult(
            model="autoencoder", kind="autoencoder", accuracy=0, precision=0, recall=0,
            f1=0, train_time_ms=0, inference_ms=0, model_size_kb=0,
            labels=["healthy", "faulty"], confusion_matrix=[], roc={}, pr={},
            available=False, note="PyTorch not installed — autoencoder skipped.",
        )
    healthy = ytr == 0
    Xh = Xtr_raw[healthy] if healthy.sum() > 5 else Xtr_raw
    out = torch_models.train_autoencoder(Xh, Xte_raw, epochs=15)
    err = out["recon_error"]
    thr = out["threshold"]
    y_true_bin = (yte != 0).astype(int)
    y_pred_bin = (err > thr).astype(int)
    score_norm = (err - err.min()) / (np.ptp(err) + 1e-12)
    proba = np.column_stack([1 - score_norm, score_norm])
    acc = accuracy_score(y_true_bin, y_pred_bin)
    prec = precision_score(y_true_bin, y_pred_bin, zero_division=0)
    rec = recall_score(y_true_bin, y_pred_bin, zero_division=0)
    f1 = f1_score(y_true_bin, y_pred_bin, zero_division=0)
    cm = confusion_matrix(y_true_bin, y_pred_bin, labels=[0, 1]).tolist()
    roc, pr = _micro_roc_pr(y_true_bin, proba, [0, 1])
    return ModelResult(
        model="autoencoder", kind="autoencoder", accuracy=acc, precision=prec,
        recall=rec, f1=f1, train_time_ms=out["train_ms"], inference_ms=0.0,
        model_size_kb=out["model_size_kb"], labels=["healthy", "faulty"],
        confusion_matrix=cm, roc=roc, pr=pr, loss_curve=out["loss_curve"],
        note="Reconstruction-error anomaly detector (trained on healthy).",
    )


# --------------------------------------------------------------------------- #
# Public entry point
# --------------------------------------------------------------------------- #
@dataclass
class TrainingOutput:
    results: list[dict]
    best_model: str
    embeddings: dict
    fitted: dict = field(default_factory=dict)  # name -> (model, scaler) for classical


def train_and_compare(
    dataset: Dataset,
    model_names: Optional[list[str]] = None,
    test_size: float = 0.25,
    seed: int = 0,
    embedding_method: str = "pca",
) -> TrainingOutput:
    model_names = model_names or (CLASSICAL_MODELS + ANOMALY_MODELS)
    factories = _classical_factories()

    labels_idx = sorted(set(dataset.y.tolist()))
    label_names = [FAILURE_MODES[i] for i in labels_idx]

    # Stratified split on both feature & raw matrices with a shared index.
    idx = np.arange(dataset.n)
    tr_idx, te_idx = train_test_split(
        idx, test_size=test_size, random_state=seed, stratify=dataset.y
    )
    scaler = StandardScaler().fit(dataset.X_feat[tr_idx])
    Xtr = scaler.transform(dataset.X_feat[tr_idx])
    Xte = scaler.transform(dataset.X_feat[te_idx])
    ytr, yte = dataset.y[tr_idx], dataset.y[te_idx]
    Xtr_raw, Xte_raw = dataset.X_raw[tr_idx], dataset.X_raw[te_idx]

    results: list[ModelResult] = []
    fitted: dict = {}

    for name in model_names:
        try:
            if name in factories:
                res, model = _train_classical(
                    name, factories[name], Xtr, ytr, Xte, yte, labels_idx, label_names)
                fitted[name] = (model, scaler)
            elif name in ANOMALY_MODELS:
                res = _train_anomaly(name, Xtr, ytr, Xte, yte, label_names)
            elif name in DEEP_MODELS:
                res = _train_deep(name, Xtr_raw, ytr, Xte_raw, yte, labels_idx, label_names)
            elif name in UNSUPERVISED_DEEP:
                res = _train_autoencoder(Xtr_raw, ytr, Xte_raw, yte, label_names)
            else:
                # Unknown or optional-lib model requested but unavailable.
                res = ModelResult(
                    model=name, kind="unknown", accuracy=0, precision=0, recall=0, f1=0,
                    train_time_ms=0, inference_ms=0, model_size_kb=0, labels=label_names,
                    confusion_matrix=[], roc={}, pr={}, available=False,
                    note="Model unavailable (missing optional dependency).",
                )
            results.append(res)
            log.info("trained %-18s acc=%.3f f1=%.3f", name, res.accuracy, res.f1)
        except Exception as exc:  # keep the comparison resilient
            log.warning("model %s failed: %s", name, exc)
            results.append(ModelResult(
                model=name, kind="error", accuracy=0, precision=0, recall=0, f1=0,
                train_time_ms=0, inference_ms=0, model_size_kb=0, labels=label_names,
                confusion_matrix=[], roc={}, pr={}, available=False, note=str(exc),
            ))

    # Best supervised classifier by F1 (anomaly/AE excluded from "best").
    supervised = [r for r in results if r.kind in ("classifier", "deep") and r.available]
    best = max(supervised, key=lambda r: r.f1).model if supervised else (
        results[0].model if results else "none")

    embeddings = _embed(dataset, scaler, method=embedding_method)

    return TrainingOutput(
        results=[r.to_dict() for r in results], best_model=best,
        embeddings=embeddings, fitted=fitted,
    )


def _embed(dataset: Dataset, scaler: StandardScaler, method: str = "pca") -> dict:
    """2-D latent embedding of the feature space, coloured by class."""
    X = scaler.transform(dataset.X_feat)
    method = method.lower()
    coords = None
    if method in ("tsne", "t-sne") and dataset.n <= 1500:
        try:
            from sklearn.manifold import TSNE
            coords = TSNE(n_components=2, init="pca", perplexity=min(30, dataset.n // 4 or 5),
                         random_state=0).fit_transform(X)
            method = "tsne"
        except Exception:
            coords = None
    if coords is None and method == "umap":
        try:
            import umap  # type: ignore
            coords = umap.UMAP(n_components=2, random_state=0).fit_transform(X)
        except Exception:
            coords = None
    if coords is None:
        coords = PCA(n_components=2, random_state=0).fit_transform(X)
        method = "pca"

    pts = [
        {"x": round(float(coords[i, 0]), 3), "y": round(float(coords[i, 1]), 3),
         "label": FAILURE_MODES[int(dataset.y[i])]}
        for i in range(dataset.n)
    ]
    return {"method": method, "points": pts}
