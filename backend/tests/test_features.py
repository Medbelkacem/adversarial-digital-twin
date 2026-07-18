"""Feature-extraction tests."""
import numpy as np

from app.features.extractor import feature_vector, feature_names, viewer_payload
from app.features.time_domain import time_domain_features
from app.twin.simulator import SimConfig, simulate


def test_feature_vector_is_fixed_length_and_finite():
    names = feature_names()
    res = simulate(SimConfig(machine_type="motor", failure_mode="bearing_defect",
                             severity=0.8, sampling_rate=20000, duration=0.4, seed=2))
    fv = feature_vector(np.asarray(res.signal, float), res.fs, res.shaft_hz,
                        res.meta["resonance"], res.meta["bearing_frequencies"])
    assert fv.shape[0] == len(names)
    assert np.isfinite(fv).all()


def test_kurtosis_higher_for_impulsive_bearing_fault():
    common = dict(machine_type="motor", sampling_rate=20000, duration=0.5, seed=9)
    healthy = simulate(SimConfig(failure_mode="healthy", **common))
    bearing = simulate(SimConfig(failure_mode="bearing_defect", severity=1.0, **common))
    k_healthy = time_domain_features(np.asarray(healthy.signal, float))["kurtosis"]
    k_bearing = time_domain_features(np.asarray(bearing.signal, float))["kurtosis"]
    # Impulsive bearing impacts increase kurtosis above the Gaussian value (~3).
    assert k_bearing > k_healthy


def test_viewer_payload_shapes():
    res = simulate(SimConfig(machine_type="gearbox", failure_mode="broken_gear_tooth",
                             severity=0.7, sampling_rate=20000, duration=0.4, seed=4))
    payload = viewer_payload(np.asarray(res.signal, float), res.fs, res.shaft_hz,
                             res.meta["resonance"], res.meta["bearing_frequencies"],
                             include_heavy=False)
    assert len(payload["time"]["t"]) == len(payload["time"]["signal"])
    assert len(payload["fft"]["freq"]) == len(payload["fft"]["magnitude"])
    assert "spectrogram" in payload and "envelope" in payload
    assert "stats" in payload and payload["stats"]["rms"] >= 0
