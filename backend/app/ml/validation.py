"""
Sim-to-real validation: synthetic-only vs real-only vs hybrid training.

This is the experiment that proves the thesis. In the real world a factory has an
abundance of *synthetic* failure data (from the twin) but only a scarce trickle
of *real* labelled failures. We emulate that regime:

  * a large SYNTHETIC training set (clean-ish domain randomization),
  * a small "REAL" set carrying an extra domain-shift ("reality gap": stronger
    noise, sensor offset, aging, speed wander), split into a tiny real-train and
    a real-test hold-out,

then compare three strategies on the SAME real-test hold-out:
  1. train on synthetic only,
  2. train on the scarce real-train only,
  3. train on synthetic + real-train (hybrid / domain adaptation).

Hybrid typically wins when real data is scarce — the headline result.
"""
from __future__ import annotations

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split

from app.core.constants import FAILURE_MODES, MACHINE_SPECS
from app.datagen.randomization import DomainRandomization
from app.features.extractor import feature_vector, feature_names
from app.twin.simulator import SimConfig, simulate


def _make_set(samples_per_class: int, reality_gap: float, seed: int,
              duration: float = 0.3) -> tuple[np.ndarray, np.ndarray]:
    """Generate (X, y). `reality_gap`>0 injects extra domain shift to emulate real sensors."""
    rng = np.random.default_rng(seed)
    _ = feature_names()
    X, y = [], []
    machines = list(MACHINE_SPECS.keys())
    for cls_idx, cls in enumerate(FAILURE_MODES):
        valid = [m for m in machines if cls in MACHINE_SPECS[m].applicable_failures]
        if not valid:
            continue
        for _k in range(samples_per_class):
            machine = str(rng.choice(valid))
            spec = MACHINE_SPECS[machine]
            severity = 0.0 if cls == "healthy" else float(rng.uniform(0.3, 1.0))
            dr = DomainRandomization(
                gaussian_noise=True,
                gaussian_noise_std=float(rng.uniform(0.03, 0.06) + reality_gap),
                sensor_offset=True, sensor_dc_offset=float(reality_gap * rng.random()),
                sensor_gain_error=0.03 + reality_gap,
                aging=reality_gap > 0.05, aging_factor=reality_gap,
                speed_variation=True, speed_variation_pct=0.01 + reality_gap * 0.3,
                temperature_drift=True,
            )
            cfg = SimConfig(
                machine_type=machine, failure_mode=cls, severity=severity,
                rpm=spec.default_rpm * float(rng.uniform(0.85, 1.12)),
                load=float(rng.uniform(0.2, 1.0)), sampling_rate=25_600,
                duration=duration, seed=int(rng.integers(0, 2 ** 31)), randomize=dr,
            )
            res = simulate(cfg)
            X.append(feature_vector(res.signal, res.fs, res.shaft_hz,
                                    res.meta["resonance"], res.meta["bearing_frequencies"]))
            y.append(cls_idx)
    return np.vstack(X), np.array(y, dtype=np.int64)


def _fit_eval(Xtr, ytr, Xte, yte, model_ctor) -> dict:
    scaler = StandardScaler().fit(Xtr)
    clf = model_ctor().fit(scaler.transform(Xtr), ytr)
    pred = clf.predict(scaler.transform(Xte))
    return {
        "accuracy": round(float(accuracy_score(yte, pred)), 4),
        "f1": round(float(f1_score(yte, pred, average="macro", zero_division=0)), 4),
        "n_train": int(len(ytr)),
    }


def compare_training_regimes(
    samples_per_class: int = 40, real_noise: float = 0.12, seed: int = 0,
) -> dict:
    """Run the three-way comparison and declare the winner."""
    ctor = lambda: RandomForestClassifier(n_estimators=200, n_jobs=-1, random_state=0,
                                           class_weight="balanced")

    # Large synthetic set (clean-ish).
    Xs, ys = _make_set(samples_per_class, reality_gap=0.0, seed=seed)
    # Scarce, domain-shifted "real" set.
    real_spc = max(4, samples_per_class // 5)
    Xr, yr = _make_set(real_spc, reality_gap=real_noise, seed=seed + 999)

    # Split real into a tiny train + a hold-out test (the common evaluation set).
    Xr_tr, Xr_te, yr_tr, yr_te = train_test_split(
        Xr, yr, test_size=0.5, random_state=seed, stratify=yr)

    synthetic_only = _fit_eval(Xs, ys, Xr_te, yr_te, ctor)
    real_only = _fit_eval(Xr_tr, yr_tr, Xr_te, yr_te, ctor)
    hybrid = _fit_eval(np.vstack([Xs, Xr_tr]), np.concatenate([ys, yr_tr]),
                       Xr_te, yr_te, ctor)

    regimes = {
        "synthetic_only": synthetic_only,
        "real_only": real_only,
        "hybrid": hybrid,
    }
    winner = max(regimes.items(), key=lambda kv: kv[1]["f1"])[0]

    return {
        "regimes": regimes,
        "winner": winner,
        "reality_gap_noise": real_noise,
        "real_samples_available": int(len(yr)),
        "synthetic_samples": int(len(ys)),
        "insight": (
            "With real failure data scarce, the hybrid regime (physics-based synthetic "
            "pre-training + a small amount of real data) typically delivers the best "
            "generalisation to the real hold-out — the core value proposition of the "
            "Adversarial Digital Twin."
        ),
    }
