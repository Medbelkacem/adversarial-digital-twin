"""
Time-domain statistical features.

These scalar descriptors are the classic first line of vibration diagnostics.
Crest/impulse/clearance factors and kurtosis are especially sensitive to the
impulsive signatures of bearing and gear defects.
"""
from __future__ import annotations

import numpy as np


def time_domain_features(x: np.ndarray) -> dict[str, float]:
    x = np.asarray(x, dtype=np.float64)
    n = x.size
    if n == 0:
        return {}

    mean = float(np.mean(x))
    std = float(np.std(x))
    rms = float(np.sqrt(np.mean(x ** 2)))
    abs_mean = float(np.mean(np.abs(x)))
    peak = float(np.max(np.abs(x)))
    p2p = float(np.max(x) - np.min(x))

    eps = 1e-12
    # Higher-order moments.
    var = np.var(x) + eps
    skew = float(np.mean((x - mean) ** 3) / (var ** 1.5))
    kurt = float(np.mean((x - mean) ** 4) / (var ** 2))  # 3.0 for Gaussian

    # Non-dimensional shape descriptors.
    crest = peak / (rms + eps)                                   # peakiness
    shape = rms / (abs_mean + eps)
    impulse = peak / (abs_mean + eps)
    clearance = peak / ((np.mean(np.sqrt(np.abs(x))) ** 2) + eps)

    # Zero-crossing rate — rough frequency content proxy.
    zcr = float(np.mean(np.abs(np.diff(np.sign(x))) > 0))

    # Signal energy & entropy of the amplitude distribution.
    energy = float(np.sum(x ** 2))
    hist, _ = np.histogram(x, bins=32, density=True)
    hist = hist[hist > 0]
    entropy = float(-np.sum(hist * np.log(hist)) / (len(hist) + eps)) if hist.size else 0.0

    return {
        "mean": mean,
        "std": std,
        "rms": rms,
        "abs_mean": abs_mean,
        "peak": peak,
        "peak_to_peak": p2p,
        "skewness": skew,
        "kurtosis": kurt,
        "crest_factor": float(crest),
        "shape_factor": float(shape),
        "impulse_factor": float(impulse),
        "clearance_factor": float(clearance),
        "zero_crossing_rate": zcr,
        "energy": energy,
        "amplitude_entropy": entropy,
    }
