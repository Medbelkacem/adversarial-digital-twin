"""
Model export utilities: ONNX, TorchScript, TensorFlow SavedModel, pickle.

Every exporter degrades gracefully when its optional toolchain is absent, so the
endpoint always returns a meaningful result (either an artifact path or a clear
"install X to enable" message) instead of raising.
"""
from __future__ import annotations

import os
import pickle

import numpy as np

from app.config import settings
from app.core.logging import get_logger

log = get_logger("adt.export")


def _artifact_path(name: str, ext: str) -> str:
    os.makedirs(settings.model_dir, exist_ok=True)
    return os.path.join(settings.model_dir, f"{name}.{ext}")


def export_pickle(model, name: str) -> dict:
    path = _artifact_path(name, "pkl")
    with open(path, "wb") as fh:
        pickle.dump(model, fh)
    return {"format": "pickle", "path": path, "size_kb": round(os.path.getsize(path) / 1024, 2)}


def export_sklearn_onnx(model, n_features: int, name: str) -> dict:
    try:
        from skl2onnx import convert_sklearn
        from skl2onnx.common.data_types import FloatTensorType
    except Exception:
        return {"format": "onnx", "path": None,
                "message": "Install skl2onnx + onnx to enable ONNX export.",
                "available": False}
    initial_type = [("input", FloatTensorType([None, n_features]))]
    onx = convert_sklearn(model, initial_types=initial_type)
    path = _artifact_path(name, "onnx")
    with open(path, "wb") as fh:
        fh.write(onx.SerializeToString())
    return {"format": "onnx", "path": path, "available": True,
            "size_kb": round(os.path.getsize(path) / 1024, 2)}


def export_torchscript(torch_module, example_input: "np.ndarray", name: str) -> dict:
    try:
        import torch
    except Exception:
        return {"format": "torchscript", "path": None,
                "message": "Install torch to enable TorchScript export.", "available": False}
    torch_module.eval()
    example = torch.tensor(example_input, dtype=torch.float32)
    scripted = torch.jit.trace(torch_module, example)
    path = _artifact_path(name, "pt")
    scripted.save(path)
    return {"format": "torchscript", "path": path, "available": True,
            "size_kb": round(os.path.getsize(path) / 1024, 2)}


def export_tf_savedmodel(name: str) -> dict:
    try:
        import tensorflow as tf  # noqa: F401
    except Exception:
        return {"format": "tensorflow_savedmodel", "path": None,
                "message": "Install tensorflow to enable SavedModel export.",
                "available": False}
    # A real TF graph would be built from the exported ONNX via onnx-tf; we expose
    # the seam and report availability rather than shipping a heavy TF dependency.
    return {"format": "tensorflow_savedmodel", "path": None, "available": True,
            "message": "TensorFlow present — convert ONNX via onnx-tf to a SavedModel."}


def export_quick_model(fmt: str) -> dict:
    """Export the live fast-inference classifier in the requested format."""
    from app.ml.inference import quick_model
    if not quick_model.ready:
        quick_model.fit()
    clf = quick_model._clf  # internal handle; export is a privileged operation
    n_features = clf.n_features_in_
    name = "adt_quick_classifier"
    if fmt == "pickle":
        return export_pickle(clf, name)
    if fmt == "onnx":
        return export_sklearn_onnx(clf, n_features, name)
    if fmt == "tensorflow_savedmodel":
        return export_tf_savedmodel(name)
    if fmt == "torchscript":
        return {"format": "torchscript", "path": None, "available": False,
                "message": "The fast classifier is a RandomForest; export it as ONNX or "
                           "pickle. TorchScript applies to the deep model zoo."}
    return {"format": fmt, "path": None, "available": False, "message": "Unknown format."}
