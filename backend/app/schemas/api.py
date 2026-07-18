"""Pydantic request/response schemas for the public API (pydantic v2)."""
from __future__ import annotations

from typing import Any, Optional

from pydantic import BaseModel, Field


# --------------------------------------------------------------------------- #
# Simulation
# --------------------------------------------------------------------------- #
class SimulateRequest(BaseModel):
    machine_type: str = Field("motor", description="motor|pump|fan|gearbox|compressor")
    failure_mode: str = Field("healthy", description="one of the 11 taxonomy ids")
    severity: float = Field(0.5, ge=0.0, le=1.5)
    rpm: Optional[float] = Field(None, gt=0)
    load: float = Field(0.55, ge=0.0, le=1.5)
    noise_level: float = Field(0.04, ge=0.0, le=1.0)
    temperature_ambient: float = Field(25.0, ge=-40, le=80)
    sampling_rate: int = Field(25_600, ge=1_000, le=200_000)
    duration: float = Field(1.0, gt=0.0, le=10.0)
    sensor_placement: str = "drive_end_radial"
    operating_mode: str = "nominal"
    seed: Optional[int] = None
    # Domain-randomization toggle (bulk).
    domain_randomize: bool = False

    model_config = {"json_schema_extra": {"example": {
        "machine_type": "motor", "failure_mode": "bearing_defect", "severity": 0.7,
        "rpm": 1490, "sampling_rate": 25600, "duration": 1.0,
    }}}


class DatasetGenerateRequest(BaseModel):
    samples_per_class: int = Field(40, ge=2, le=1000)
    machines: Optional[list[str]] = None
    classes: Optional[list[str]] = None
    domain_randomize: bool = True
    duration: float = Field(0.3, gt=0.05, le=2.0)
    sampling_rate: int = Field(25_600, ge=1_000, le=100_000)
    seed: int = 42


class TrainRequest(BaseModel):
    n_samples_per_class: int = Field(40, ge=4, le=400)
    models: Optional[list[str]] = Field(
        None, description="Subset of the model zoo; null => classical + anomaly defaults")
    duration: float = Field(0.3, gt=0.05, le=2.0)
    domain_randomize: bool = True
    embedding_method: str = Field("pca", description="pca|tsne|umap")
    register_best: bool = True
    seed: int = 0


class InferRequest(BaseModel):
    # Either supply a simulation config, or raw samples.
    machine_type: str = "motor"
    failure_mode: Optional[str] = Field(
        None, description="If given, the twin generates this signal to infer on (demo/eval).")
    severity: float = 0.6
    rpm: Optional[float] = None
    load: float = 0.55
    sampling_rate: int = 25_600
    duration: float = 0.5
    sensor_placement: str = "drive_end_radial"
    # Raw-signal path (overrides simulation if provided).
    signal: Optional[list[float]] = None
    shaft_hz: Optional[float] = None
    resonance: Optional[float] = None
    bearing_frequencies: Optional[dict[str, float]] = None


class DemoRequest(BaseModel):
    failure_mode: Optional[str] = Field(None, description="If null, a random headline fault is chosen.")
    machine_type: Optional[str] = None
    severity: Optional[float] = Field(None, ge=0.0, le=1.0)


class ExplainRequest(BaseModel):
    prediction: str
    confidence: float = 0.9
    severity: float = 0.6
    machine_type: str = "motor"
    temperature: Optional[float] = None


class ValidationCompareRequest(BaseModel):
    """Synthetic-only vs real-only vs hybrid training comparison."""
    n_samples_per_class: int = Field(40, ge=4, le=200)
    real_noise: float = Field(0.12, ge=0.0, le=0.5,
                              description="Simulated 'reality gap' noise on the pseudo-real set.")
    model: str = "random_forest"


# --------------------------------------------------------------------------- #
# Generic response envelope helpers (documented shapes; endpoints return dicts)
# --------------------------------------------------------------------------- #
class HealthResponse(BaseModel):
    status: str
    version: str
    model_ready: bool
    torch: bool
    extras: dict[str, Any] = {}
