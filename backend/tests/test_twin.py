"""Physics correctness tests for the digital twin."""
import math

import numpy as np

from app.core.constants import MACHINE_SPECS
from app.twin.bearing import bearing_frequencies
from app.twin.simulator import SimConfig, simulate
from app.features.frequency_domain import fft_spectrum


def test_bearing_frequency_formula():
    geom = MACHINE_SPECS["motor"].bearing
    fr = 25.0
    bf = bearing_frequencies(geom, fr)
    ratio = geom.ball_dia / geom.pitch_dia
    exp_bpfo = 0.5 * geom.n_balls * fr * (1 - ratio)
    exp_bpfi = 0.5 * geom.n_balls * fr * (1 + ratio)
    assert math.isclose(bf.bpfo, exp_bpfo, rel_tol=1e-6)
    assert math.isclose(bf.bpfi, exp_bpfi, rel_tol=1e-6)
    # BPFI is always higher than BPFO for the same bearing.
    assert bf.bpfi > bf.bpfo > bf.ftf


def test_signal_length_and_units():
    cfg = SimConfig(machine_type="motor", failure_mode="healthy",
                    sampling_rate=10000, duration=0.5)
    res = simulate(cfg)
    assert res.signal.size == 5000
    assert res.meta["units"] == "g"
    assert np.isfinite(res.signal).all()


def test_imbalance_dominated_by_1x():
    """Rotor imbalance must put its dominant energy at running speed (1x)."""
    cfg = SimConfig(machine_type="fan", failure_mode="rotor_imbalance",
                    severity=1.0, rpm=1200, sampling_rate=20000, duration=1.0, seed=1)
    res = simulate(cfg)
    freqs, mag = fft_spectrum(np.asarray(res.signal, float), res.fs)
    peak_freq = freqs[np.argmax(mag)]
    assert abs(peak_freq - res.shaft_hz) < 3.0  # within a few Hz of 1x


def test_misalignment_has_strong_2x():
    """Misalignment should raise the 2x component relative to a healthy machine."""
    common = dict(machine_type="pump", rpm=1500, sampling_rate=20000, duration=1.0, seed=3)
    healthy = simulate(SimConfig(failure_mode="healthy", **common))
    mis = simulate(SimConfig(failure_mode="shaft_misalignment", severity=1.0, **common))

    def amp_2x(res):
        f, m = fft_spectrum(np.asarray(res.signal, float), res.fs)
        target = 2 * res.shaft_hz
        band = (f > target - 3) & (f < target + 3)
        return m[band].max() if band.any() else 0.0

    assert amp_2x(mis) > 3 * amp_2x(healthy)


def test_temperature_rises_with_lubrication_fault():
    common = dict(machine_type="motor", load=0.5, temperature_ambient=25,
                  sampling_rate=8000, duration=0.3, seed=5)
    healthy = simulate(SimConfig(failure_mode="healthy", **common))
    lube = simulate(SimConfig(failure_mode="lubrication_degradation", severity=1.0, **common))
    assert lube.temperature > healthy.temperature
