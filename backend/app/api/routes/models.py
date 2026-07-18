"""Model registry, experiment history and export endpoints."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

router = APIRouter(tags=["registry"])

# Supported export targets. The actual serialisation is performed by
# app.ml.export; here we expose the registry + export intent.
EXPORT_FORMATS = ["onnx", "torchscript", "tensorflow_savedmodel", "pickle"]


@router.get("/models")
def list_models() -> dict:
    from app.ml.registry import registry
    return {"models": registry.list_models(), "export_formats": EXPORT_FORMATS}


@router.get("/experiments")
def list_experiments() -> dict:
    from app.ml.registry import registry
    return {"experiments": registry.list_runs()}


@router.get("/models/{model_id}")
def get_model(model_id: str) -> dict:
    from app.ml.registry import registry
    rec = registry.get_model(model_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Model not found")
    return rec


@router.post("/models/{model_id}/export")
def export_model(model_id: str, fmt: str = "onnx") -> dict:
    from app.ml.registry import registry
    if fmt not in EXPORT_FORMATS:
        raise HTTPException(status_code=422, detail=f"Unsupported format '{fmt}'")
    rec = registry.mark_exported(model_id, fmt)
    if not rec:
        raise HTTPException(status_code=404, detail="Model not found")
    return {"model": rec, "exported": fmt,
            "message": f"Model '{model_id}' marked for export as {fmt.upper()}."}


@router.post("/models/export/quick")
def export_quick(fmt: str = "onnx") -> dict:
    """Actually serialise the live fast-inference model to disk in `fmt`."""
    from app.ml.export import export_quick_model
    if fmt not in EXPORT_FORMATS:
        raise HTTPException(status_code=422, detail=f"Unsupported format '{fmt}'")
    return export_quick_model(fmt)
