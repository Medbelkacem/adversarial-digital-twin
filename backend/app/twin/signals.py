"""
Low-level physical signal primitives used to synthesise vibration waveforms.

These are the reusable "atoms" the fault models compose:
  * harmonic tones (sinusoids at multiples of running speed),
  * a single-degree-of-freedom (SDOF) impulse response (a decaying ring),
  * impulse trains at an arbitrary defect frequency (with jitter/slip),
  * broadband noise shaped to a frequency band,
  * amplitude modulation.

Everything works on a shared time base `t` (seconds) sampled at `fs` Hz.
"""
from __future__ import annotations

import numpy as np


def time_base(fs: float, duration: float) -> np.ndarray:
    """Return the sample time vector [0, duration) at sampling rate `fs`."""
    n = int(round(fs * duration))
    return np.arange(n, dtype=np.float64) / fs


def harmonic(t: np.ndarray, freq: float, amp: float, phase: float = 0.0) -> np.ndarray:
    """A single sinusoidal component: amp * sin(2π f t + phase)."""
    return amp * np.sin(2.0 * np.pi * freq * t + phase)


def harmonic_series(
    t: np.ndarray,
    fundamental: float,
    amps: list[float],
    phases: list[float] | None = None,
) -> np.ndarray:
    """Sum of harmonics k=1..N with per-harmonic amplitudes `amps`."""
    if phases is None:
        phases = [0.0] * len(amps)
    out = np.zeros_like(t)
    for k, (a, p) in enumerate(zip(amps, phases), start=1):
        if a:
            out += harmonic(t, fundamental * k, a, p)
    return out


def sdof_impulse_response(fs: float, fn: float, zeta: float, length_s: float) -> np.ndarray:
    """
    Impulse response of a single-degree-of-freedom resonator (a damped ring).

    h(t) = exp(-zeta * wn * t) * sin(wd * t)

    with natural frequency wn = 2π fn and damped frequency wd = wn*sqrt(1-zeta^2).
    This models how a bearing/structure "rings" when struck by a defect impact.
    """
    n = max(1, int(round(fs * length_s)))
    tt = np.arange(n, dtype=np.float64) / fs
    wn = 2.0 * np.pi * fn
    wd = wn * np.sqrt(max(1e-9, 1.0 - zeta ** 2))
    h = np.exp(-zeta * wn * tt) * np.sin(wd * tt)
    # Normalise peak to 1 for predictable scaling.
    peak = np.max(np.abs(h)) or 1.0
    return h / peak


def impulse_train(
    t: np.ndarray,
    fs: float,
    defect_hz: float,
    jitter: float = 0.01,
    slip: float = 0.0,
    rng: np.random.Generator | None = None,
) -> np.ndarray:
    """
    A train of unit impulses at `defect_hz`, with small random spacing jitter and
    an optional deterministic `slip` (rolling elements slip a few %, which smears
    bearing defect frequencies — a real, diagnostic phenomenon).

    Returns an array the same length as `t`, mostly zeros with spikes at impact
    instants (amplitude ~1, slightly randomised).
    """
    if rng is None:
        rng = np.random.default_rng()
    out = np.zeros_like(t)
    if defect_hz <= 0:
        return out
    duration = t[-1] + (t[1] - t[0]) if len(t) > 1 else 0.0
    period = 1.0 / defect_hz
    # Effective period shifted by slip (slip reduces effective defect rate slightly).
    eff_period = period * (1.0 + slip)
    n_imp = int(duration / eff_period) + 1
    for k in range(n_imp):
        # random spacing jitter around the nominal impact instant
        ti = k * eff_period * (1.0 + jitter * rng.standard_normal())
        idx = int(round(ti * fs))
        if 0 <= idx < out.size:
            out[idx] += 1.0 + 0.15 * rng.standard_normal()
    return out


def convolve_same(signal: np.ndarray, kernel: np.ndarray) -> np.ndarray:
    """Convolution returning an array the same length as `signal`."""
    if kernel.size == 0:
        return signal
    return np.convolve(signal, kernel, mode="full")[: signal.size]


def band_limited_noise(
    t: np.ndarray,
    fs: float,
    low_hz: float,
    high_hz: float,
    amp: float,
    rng: np.random.Generator | None = None,
) -> np.ndarray:
    """
    Broadband noise confined to [low_hz, high_hz] via an FFT brick-wall mask.
    Used for cavitation / friction / lubrication broadband energy.
    """
    if rng is None:
        rng = np.random.default_rng()
    n = t.size
    white = rng.standard_normal(n)
    spec = np.fft.rfft(white)
    freqs = np.fft.rfftfreq(n, d=1.0 / fs)
    mask = (freqs >= low_hz) & (freqs <= high_hz)
    spec = spec * mask
    filtered = np.fft.irfft(spec, n=n)
    std = np.std(filtered) or 1.0
    return amp * filtered / std


def white_noise(t: np.ndarray, amp: float, rng: np.random.Generator | None = None) -> np.ndarray:
    if rng is None:
        rng = np.random.default_rng()
    return amp * rng.standard_normal(t.size)


def amplitude_modulate(carrier: np.ndarray, mod: np.ndarray, depth: float = 1.0) -> np.ndarray:
    """AM: carrier * (1 + depth * mod_normalised)."""
    m = mod / (np.max(np.abs(mod)) or 1.0)
    return carrier * (1.0 + depth * m)


def soft_clip(x: np.ndarray, threshold: float) -> np.ndarray:
    """
    Smooth (tanh) clipping — models the truncated waveform of looseness/rub
    non-linearity without introducing hard discontinuities.
    """
    if threshold <= 0:
        return x
    return threshold * np.tanh(x / threshold)
