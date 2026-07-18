"""
Synthetic dataset construction.

Turns the digital twin into a labelled machine-learning dataset:

  * X_feat : (N, D) engineered feature matrix  -> classical models
  * X_raw  : (N, L) normalised raw windows     -> deep models (CNN/LSTM/…)
  * y      : (N,)   integer class labels
  * groups : (N,)   machine id per sample (for group-aware splits)

Each sample randomises severity, speed, load, sensor placement, operating mode
and (optionally) the full domain-randomization stack, so the dataset spans a
realistic operating envelope rather than a single clean point.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import numpy as np

from app.core.constants import (
    FAILURE_MODES, FAILURE_INDEX, MACHINE_SPECS,
)
from app.datagen.randomization import DomainRandomization
from app.features.extractor import feature_vector, feature_names
from app.twin.simulator import SimConfig, simulate


RAW_WINDOW = 1024  # fixed length for deep models


@dataclass
class Dataset:
    X_feat: np.ndarray
    X_raw: np.ndarray
    y: np.ndarray
    groups: np.ndarray
    feature_names: list[str]
    class_names: list[str]

    @property
    def n(self) -> int:
        return self.y.shape[0]


def _raw_window(signal: np.ndarray) -> np.ndarray:
    """Decimate to a fixed length and z-normalise for deep models."""
    n = signal.size
    if n >= RAW_WINDOW:
        idx = np.linspace(0, n - 1, RAW_WINDOW).astype(int)
        w = signal[idx].astype(np.float64)
    else:
        w = np.pad(signal.astype(np.float64), (0, RAW_WINDOW - n))
    mu, sd = w.mean(), (w.std() or 1.0)
    return (w - mu) / sd


def build_dataset(
    samples_per_class: int = 60,
    machines: Optional[list[str]] = None,
    classes: Optional[list[str]] = None,
    domain_randomize: bool = True,
    duration: float = 0.4,
    sampling_rate: int = 25_600,
    seed: int = 42,
    include_mfcc: bool = True,
    progress=None,
) -> Dataset:
    """
    Generate a labelled dataset. Only failure modes that are physically
    applicable to a given machine archetype are simulated for it.
    """
    rng = np.random.default_rng(seed)
    machines = machines or list(MACHINE_SPECS.keys())
    classes = classes or FAILURE_MODES

    X_feat_rows: list[np.ndarray] = []
    X_raw_rows: list[np.ndarray] = []
    y_rows: list[int] = []
    grp_rows: list[str] = []

    # Ensure the canonical feature order is initialised.
    _ = feature_names()

    total_classes = len(classes)
    for ci, cls in enumerate(classes):
        # Machines for which this failure is physically meaningful.
        valid_machines = [
            m for m in machines if cls in MACHINE_SPECS[m].applicable_failures
        ]
        if not valid_machines:
            continue
        for k in range(samples_per_class):
            machine = str(rng.choice(valid_machines))
            spec = MACHINE_SPECS[machine]

            severity = 0.0 if cls == "healthy" else float(rng.uniform(0.25, 1.0))
            rpm = spec.default_rpm * float(rng.uniform(0.85, 1.12))
            load = float(rng.uniform(0.15, 1.05))
            placement = str(rng.choice(
                ["drive_end_radial", "non_drive_end_radial", "axial", "casing", "base"]
            ))
            mode = str(rng.choice(["idle", "nominal", "full_load", "startup"]))

            dr = None
            if domain_randomize:
                dr = DomainRandomization(
                    gaussian_noise=True, gaussian_noise_std=float(rng.uniform(0.02, 0.08)),
                    temperature_drift=bool(rng.random() < 0.5),
                    aging=bool(rng.random() < 0.4), aging_factor=float(rng.uniform(0.05, 0.2)),
                    speed_variation=bool(rng.random() < 0.6),
                    speed_variation_pct=float(rng.uniform(0.005, 0.03)),
                    sampling_jitter=bool(rng.random() < 0.4),
                    sensor_offset=bool(rng.random() < 0.5),
                )

            cfg = SimConfig(
                machine_type=machine, failure_mode=cls, severity=severity, rpm=rpm,
                load=load, noise_level=float(rng.uniform(0.03, 0.07)),
                temperature_ambient=float(rng.uniform(18, 30)),
                sampling_rate=sampling_rate, duration=duration,
                sensor_placement=placement, operating_mode=mode,
                seed=int(rng.integers(0, 2 ** 31)), randomize=dr,
            )
            res = simulate(cfg)

            fv = feature_vector(
                res.signal, res.fs, res.shaft_hz, res.meta["resonance"],
                res.meta["bearing_frequencies"], include_mfcc=include_mfcc,
            )
            X_feat_rows.append(fv)
            X_raw_rows.append(_raw_window(res.signal))
            y_rows.append(FAILURE_INDEX[cls])
            grp_rows.append(machine)

        if progress:
            progress((ci + 1) / total_classes, cls)

    return Dataset(
        X_feat=np.vstack(X_feat_rows),
        X_raw=np.vstack(X_raw_rows),
        y=np.array(y_rows, dtype=np.int64),
        groups=np.array(grp_rows),
        feature_names=feature_names(),
        class_names=[FAILURE_MODES[i] for i in sorted(set(y_rows))],
    )
