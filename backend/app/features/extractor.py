"""
Feature-extraction orchestrator.

Two products from one signal:

  1. `feature_vector(...)` -> a fixed-length, deterministically-ordered numeric
     vector for the ML models (time + frequency + envelope + wavelet + MFCC).
  2. `viewer_payload(...)` -> the arrays the frontend charts consume (FFT,
     spectrogram, envelope spectrum, wavelet scalogram, MFCC, stats).

Keeping a single canonical feature order guarantees train/infer parity — a
common and painful source of production ML bugs, avoided here by construction.
"""
from __future__ import annotations

from collections import OrderedDict
from typing import Iterable

import numpy as np

from app.core.constants import DEFAULT_SAMPLING_RATE
from app.features.time_domain import time_domain_features
from app.features.frequency_domain import (
    frequency_features, fft_spectrum, spectrogram,
)
from app.features.envelope import envelope_features
from app.features.wavelet import wavelet_features, cwt_scalogram
from app.features.mfcc import mfcc_features


# Cache the canonical feature-name ordering after the first extraction.
_FEATURE_NAMES: list[str] | None = None


def extract_scalar_features(
    signal: np.ndarray, fs: float, shaft_hz: float, resonance: float,
    bearing_freqs: dict[str, float], include_mfcc: bool = True,
) -> "OrderedDict[str, float]":
    """Compute the full scalar feature dictionary in a stable order."""
    feats: "OrderedDict[str, float]" = OrderedDict()

    for k, v in time_domain_features(signal).items():
        feats[f"td_{k}"] = v
    for k, v in frequency_features(signal, fs, shaft_hz).items():
        feats[f"fd_{k}"] = v

    env_feats, _ = envelope_features(signal, fs, resonance, bearing_freqs)
    for k, v in env_feats.items():
        feats[k] = v

    for k, v in wavelet_features(signal, fs).items():
        feats[k] = v

    if include_mfcc:
        mf_feats, _ = mfcc_features(signal, fs)
        for k, v in mf_feats.items():
            feats[k] = v

    # Sanitise non-finite values so downstream ML never sees NaN/inf.
    for k in feats:
        if not np.isfinite(feats[k]):
            feats[k] = 0.0
    return feats


def feature_names(sample_signal: np.ndarray | None = None) -> list[str]:
    """Return (and memoise) the canonical ordered feature-name list."""
    global _FEATURE_NAMES
    if _FEATURE_NAMES is None:
        sig = sample_signal if sample_signal is not None else _reference_signal()
        feats = extract_scalar_features(
            sig, DEFAULT_SAMPLING_RATE, 24.83, 2200.0,
            {"bpfo": 89.0, "bpfi": 134.0, "bsf": 58.0, "ftf": 9.9},
        )
        _FEATURE_NAMES = list(feats.keys())
    return _FEATURE_NAMES


def _reference_signal() -> np.ndarray:
    t = np.arange(DEFAULT_SAMPLING_RATE) / DEFAULT_SAMPLING_RATE
    return (np.sin(2 * np.pi * 24.83 * t) + 0.1 * np.random.default_rng(0).standard_normal(t.size))


def feature_vector(
    signal: np.ndarray, fs: float, shaft_hz: float, resonance: float,
    bearing_freqs: dict[str, float], include_mfcc: bool = True,
) -> np.ndarray:
    """Extract features and pack them into the canonical fixed-length vector."""
    feats = extract_scalar_features(signal, fs, shaft_hz, resonance, bearing_freqs, include_mfcc)
    names = feature_names(signal)
    return np.array([feats.get(n, 0.0) for n in names], dtype=np.float64)


def stack_feature_vectors(rows: Iterable[np.ndarray]) -> np.ndarray:
    return np.vstack(list(rows))


def viewer_payload(
    signal: np.ndarray, fs: float, shaft_hz: float, resonance: float,
    bearing_freqs: dict[str, float], plot_max_points: int = 2000,
    include_heavy: bool = True,
) -> dict:
    """Assemble the arrays the dashboard needs. `include_heavy` toggles wavelet/MFCC."""
    # Time series (decimated).
    n = signal.size
    step = max(1, n // plot_max_points)
    t = (np.arange(0, n, step) / fs)
    sig_ds = signal[::step]

    # FFT (decimated for transport).
    freqs, mag = fft_spectrum(signal, fs)
    if freqs.size > 1500:
        fi = np.linspace(0, freqs.size - 1, 1500).astype(int)
        freqs, mag = freqs[fi], mag[fi]

    # Envelope spectrum.
    _, env_view = envelope_features(signal, fs, resonance, bearing_freqs)

    # Stats.
    stats = time_domain_features(signal)

    payload = {
        "time": {
            "t": [round(float(v), 6) for v in t],
            "signal": [round(float(v), 5) for v in sig_ds],
        },
        "fft": {
            "freq": [round(float(v), 2) for v in freqs],
            "magnitude": [round(float(v), 6) for v in mag],
        },
        "envelope": env_view,
        "spectrogram": spectrogram(signal, fs, max_freq=min(fs / 2, 12000)),
        "stats": {k: round(float(v), 5) for k, v in stats.items()},
    }

    if include_heavy:
        payload["wavelet"] = cwt_scalogram(signal, fs)
        _, mfcc_view = mfcc_features(signal, fs)
        payload["mfcc"] = mfcc_view

    return payload
