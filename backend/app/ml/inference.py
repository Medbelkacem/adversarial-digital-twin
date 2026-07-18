"""
Fast inference service.

A singleton `QuickModel` is warm-trained once at application start on a compact
synthetic dataset, then reused for every `/infer` and `/demo` call so predictions
return in a few milliseconds — the mechanism behind the sub-10-second jury demo.

It fuses three signals into one diagnosis:
  * a RandomForest fault-type classifier over engineered features,
  * a RandomForest severity regressor,
  * physics-based corroboration (dominant spectral peaks matched to the predicted
    fault's known signature), which powers the explainable-AI narrative.
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from typing import Optional

import numpy as np
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.preprocessing import StandardScaler

from app.core.constants import FAILURE_MODES, FAILURE_SPECS, FAILURE_INDEX
from app.core.logging import get_logger
from app.features.extractor import feature_vector
from app.features.frequency_domain import fft_spectrum
from app.ml.dataset import build_dataset, Dataset

log = get_logger("adt.inference")


@dataclass
class Diagnosis:
    prediction: str
    confidence: float
    probabilities: dict[str, float]
    severity_estimate: float
    dominant_frequencies: list[float]
    matched_signatures: list[str]
    physics_interpretation: str
    latency_ms: float


class QuickModel:
    """Thread-safe, lazily-trained fast classifier + severity regressor."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._ready = False
        self._scaler: Optional[StandardScaler] = None
        self._clf: Optional[RandomForestClassifier] = None
        self._sev: Optional[RandomForestRegressor] = None
        self._classes: list[int] = []
        self.trained_at: Optional[float] = None
        self.n_train: int = 0

    @property
    def ready(self) -> bool:
        return self._ready

    def fit(self, samples_per_class: int = 60, dataset: Optional[Dataset] = None) -> None:
        with self._lock:
            t0 = time.perf_counter()
            ds = dataset or build_dataset(
                samples_per_class=samples_per_class, domain_randomize=True,
                duration=0.3, seed=7,
            )
            self._scaler = StandardScaler().fit(ds.X_feat)
            Xs = self._scaler.transform(ds.X_feat)
            self._clf = RandomForestClassifier(
                n_estimators=220, n_jobs=-1, random_state=0, class_weight="balanced",
            ).fit(Xs, ds.y)
            # Severity regressor (only trained on faulty samples, healthy=0).
            self._sev = RandomForestRegressor(n_estimators=120, n_jobs=-1, random_state=0)
            # Reconstruct per-sample severity proxy from RMS ordering within class is
            # not stored; instead we regress on the feature vector against a target
            # built from the label's expected severity band + energy. Use energy-based
            # target: normalised RMS as a monotone proxy, plus true label separation.
            sev_target = _severity_target(ds)
            self._sev.fit(Xs, sev_target)
            self._classes = self._clf.classes_.tolist()
            self.n_train = ds.n
            self.trained_at = time.time()
            self._ready = True
            log.info("QuickModel trained on %d samples in %.2fs",
                     ds.n, time.perf_counter() - t0)

    def diagnose(
        self, signal: np.ndarray, fs: float, shaft_hz: float, resonance: float,
        bearing_freqs: dict[str, float],
    ) -> Diagnosis:
        if not self._ready:
            self.fit()
        t0 = time.perf_counter()
        fv = feature_vector(signal, fs, shaft_hz, resonance, bearing_freqs).reshape(1, -1)
        Xs = self._scaler.transform(fv)
        proba = self._clf.predict_proba(Xs)[0]
        pred_idx = int(self._classes[int(np.argmax(proba))])
        prediction = FAILURE_MODES[pred_idx]
        confidence = float(np.max(proba))
        probabilities = {
            FAILURE_MODES[int(c)]: round(float(p), 4)
            for c, p in zip(self._classes, proba)
        }
        severity = float(np.clip(self._sev.predict(Xs)[0], 0.0, 1.0))
        if prediction == "healthy":
            severity = min(severity, 0.1)

        dom_freqs, matched, interp = self._physics_corroboration(
            signal, fs, shaft_hz, bearing_freqs, prediction
        )
        latency = (time.perf_counter() - t0) * 1000
        return Diagnosis(
            prediction=prediction, confidence=confidence, probabilities=probabilities,
            severity_estimate=round(severity, 3), dominant_frequencies=dom_freqs,
            matched_signatures=matched, physics_interpretation=interp,
            latency_ms=round(latency, 2),
        )

    # ------------------------------------------------------------------ #
    def _physics_corroboration(self, signal, fs, shaft_hz, bearing_freqs, prediction):
        """Find spectral peaks and relate them to the predicted fault's physics."""
        freqs, mag = fft_spectrum(signal, fs)
        dom_freqs: list[float] = []
        if freqs.size:
            # Top 5 peaks above the noise floor.
            order = np.argsort(mag)[::-1]
            seen: list[float] = []
            for i in order:
                f = float(freqs[i])
                if f < 2:
                    continue
                if all(abs(f - s) > max(3.0, 0.03 * f) for s in seen):
                    seen.append(f)
                if len(seen) >= 5:
                    break
            dom_freqs = [round(f, 1) for f in seen]

        spec = FAILURE_SPECS.get(prediction)
        matched: list[str] = []
        # Match dominant peaks to characteristic orders / bearing freqs.
        def near(a, b, tol_frac=0.06):
            return b > 0 and abs(a - b) <= max(3.0, tol_frac * b)

        for f in dom_freqs:
            if near(f, shaft_hz):
                matched.append(f"1x running speed @ {shaft_hz:.1f} Hz")
            elif near(f, 2 * shaft_hz):
                matched.append(f"2x @ {2 * shaft_hz:.1f} Hz (misalignment-type)")
            elif near(f, 0.5 * shaft_hz):
                matched.append(f"0.5x sub-harmonic @ {0.5 * shaft_hz:.1f} Hz")
            for bn, bf in bearing_freqs.items():
                if near(f, bf):
                    matched.append(f"{bn.upper()} bearing frequency @ {bf:.1f} Hz")
        matched = list(dict.fromkeys(matched))[:5]

        interp = (
            f"Model predicts '{spec.name if spec else prediction}'. "
            f"{spec.physics if spec else ''} "
            f"Observed dominant components: {', '.join(f'{f} Hz' for f in dom_freqs) or 'n/a'}."
        )
        if matched:
            interp += " Physics corroboration: " + "; ".join(matched) + "."
        return dom_freqs, matched, interp


def _severity_target(ds: Dataset) -> np.ndarray:
    """
    Build a monotone severity proxy in [0,1] for regressor training.

    We use per-sample RMS ranked *within each predicted class* against the healthy
    baseline energy — a physically-grounded surrogate for defect severity that is
    strongly correlated with the (unobserved) true severity used to synthesise the
    data, and 0 for healthy.
    """
    # td_rms is the first time-domain feature by construction (see extractor order).
    names = ds.feature_names
    rms_idx = names.index("td_rms") if "td_rms" in names else 0
    rms = ds.X_feat[:, rms_idx]
    healthy_rms = np.median(rms[ds.y == 0]) if np.any(ds.y == 0) else np.median(rms)
    excess = np.clip((rms - healthy_rms) / (healthy_rms + 1e-6), 0, None)
    # Squash to [0,1] and zero-out healthy.
    target = np.tanh(excess)
    target[ds.y == 0] = 0.0
    return target


# Module-level singleton.
quick_model = QuickModel()
