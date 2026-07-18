"""
Domain randomization & sensor-realism augmentations.

The central challenge of synthetic-to-real transfer is the "reality gap": a model
trained on clean simulated signals fails on messy real sensors. Domain
randomization deliberately perturbs the simulation across a wide range of
nuisance factors so the model learns the *invariant* fault physics rather than
the simulator's fingerprint.

Each augmentation is physically motivated and independently toggleable.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass
class DomainRandomization:
    """Toggle + intensity for each augmentation (all default OFF for determinism)."""

    gaussian_noise: bool = False
    gaussian_noise_std: float = 0.05        # g

    temperature_drift: bool = False
    temperature_drift_c: float = 3.0        # peak drift °C

    aging: bool = False
    aging_factor: float = 0.15              # extra harmonic distortion / noise floor

    speed_variation: bool = False
    speed_variation_pct: float = 0.02       # +/- fractional RPM wander

    sampling_jitter: bool = False
    sampling_jitter_pct: float = 0.005      # timing jitter as fraction of sample period

    missing_samples: bool = False
    missing_fraction: float = 0.01          # fraction of samples dropped (held)

    sensor_offset: bool = False
    sensor_dc_offset: float = 0.02          # g
    sensor_gain_error: float = 0.03         # fractional gain error

    @classmethod
    def full(cls) -> "DomainRandomization":
        """Everything on — maximum realism for hybrid/robust training."""
        return cls(
            gaussian_noise=True, temperature_drift=True, aging=True,
            speed_variation=True, sampling_jitter=True, missing_samples=True,
            sensor_offset=True,
        )


def _time_warp(signal: np.ndarray, warp: np.ndarray) -> np.ndarray:
    """Resample `signal` onto a warped time index (models speed/timing changes)."""
    n = signal.size
    src = np.arange(n, dtype=np.float64)
    warped_idx = np.clip(src + warp, 0, n - 1)
    return np.interp(warped_idx, src, signal)


def apply(
    signal: np.ndarray,
    fs: float,
    dr: DomainRandomization,
    rng: np.random.Generator,
) -> tuple[np.ndarray, dict]:
    """
    Apply the enabled augmentations to `signal`. Returns the augmented signal and
    a dict of side-effects (e.g. extra temperature contribution).
    """
    out = signal.astype(np.float64).copy()
    n = out.size
    side: dict = {"temp_extra": 0.0}

    # --- Speed variation: slow sinusoidal wander of the running speed --------
    if dr.speed_variation and n > 4:
        wobble_hz = 0.5 + 1.5 * rng.random()
        tt = np.arange(n) / fs
        # cumulative phase drift -> index warp
        drift = dr.speed_variation_pct * np.sin(2 * np.pi * wobble_hz * tt)
        warp = np.cumsum(drift) * 0.5
        out = _time_warp(out, warp)

    # --- Sampling jitter: per-sample timing noise ----------------------------
    if dr.sampling_jitter and n > 4:
        jitter = dr.sampling_jitter_pct * rng.standard_normal(n)
        out = _time_warp(out, jitter)

    # --- Aging: raised noise floor + mild harmonic distortion ----------------
    if dr.aging:
        out = out + dr.aging_factor * 0.3 * np.tanh(2.0 * out)  # soft distortion
        out = out + dr.aging_factor * rng.standard_normal(n) * (np.std(out) or 1.0) * 0.1

    # --- Temperature drift: slow amplitude modulation + reported drift --------
    if dr.temperature_drift:
        tt = np.arange(n) / fs
        drift_env = 1.0 + 0.05 * np.sin(2 * np.pi * 0.2 * tt)
        out = out * drift_env
        side["temp_extra"] += dr.temperature_drift_c * rng.random()

    # --- Sensor offset & gain error ------------------------------------------
    if dr.sensor_offset:
        gain = 1.0 + dr.sensor_gain_error * (2 * rng.random() - 1)
        out = out * gain + dr.sensor_dc_offset

    # --- Additive Gaussian measurement noise ---------------------------------
    if dr.gaussian_noise:
        out = out + dr.gaussian_noise_std * rng.standard_normal(n)

    # --- Missing samples: random dropouts held at previous value -------------
    if dr.missing_samples and n > 4:
        k = int(dr.missing_fraction * n)
        if k > 0:
            idx = rng.choice(n, size=k, replace=False)
            for i in np.sort(idx):
                out[i] = out[i - 1] if i > 0 else 0.0

    return out, side
