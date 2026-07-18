"""
Envelope (demodulation) analysis — the gold standard for bearing diagnostics.

A bearing defect produces impacts that ring a high-frequency structural
resonance. The *carrier* is the resonance; the *modulation* is the defect
repetition rate. Band-pass filtering around the resonance and taking the Hilbert
envelope demodulates the signal so the defect frequency (BPFO/BPFI/BSF/FTF)
appears as a clean peak in the envelope spectrum — even when it is invisible in
the raw FFT.
"""
from __future__ import annotations

import numpy as np

try:
    from scipy.signal import butter, filtfilt, hilbert
    _HAS_SCIPY = True
except Exception:  # pragma: no cover
    _HAS_SCIPY = False


def _bandpass(x: np.ndarray, fs: float, low: float, high: float) -> np.ndarray:
    nyq = fs / 2.0
    low = max(1.0, min(low, nyq * 0.98))
    high = max(low + 1.0, min(high, nyq * 0.99))
    if _HAS_SCIPY:
        b, a = butter(4, [low / nyq, high / nyq], btype="band")
        return filtfilt(b, a, x)
    # FFT brick-wall fallback.
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(x.size, d=1.0 / fs)
    spec[(freqs < low) | (freqs > high)] = 0
    return np.fft.irfft(spec, n=x.size)


def _envelope(x: np.ndarray) -> np.ndarray:
    if _HAS_SCIPY:
        return np.abs(hilbert(x))
    # Analytic-signal fallback via FFT.
    n = x.size
    Xf = np.fft.fft(x)
    h = np.zeros(n)
    h[0] = 1
    if n % 2 == 0:
        h[n // 2] = 1
        h[1:n // 2] = 2
    else:
        h[1:(n + 1) // 2] = 2
    return np.abs(np.fft.ifft(Xf * h))


def envelope_spectrum(
    x: np.ndarray, fs: float, resonance: float, band: float = 1500.0,
    max_freq: float = 1000.0, max_points: int = 800,
) -> tuple[np.ndarray, np.ndarray]:
    """Return (freqs, magnitude) of the envelope spectrum up to `max_freq`."""
    x = np.asarray(x, dtype=np.float64)
    low = resonance - band
    high = resonance + band
    filtered = _bandpass(x, fs, low, high)
    env = _envelope(filtered)
    env = env - np.mean(env)  # remove DC so the defect peaks stand out
    n = env.size
    win = np.hanning(n)
    spec = np.abs(np.fft.rfft(env * win)) / (n + 1e-12) * 2.0
    freqs = np.fft.rfftfreq(n, d=1.0 / fs)
    keep = freqs <= max_freq
    freqs, spec = freqs[keep], spec[keep]
    if freqs.size > max_points:
        idx = np.linspace(0, freqs.size - 1, max_points).astype(int)
        freqs, spec = freqs[idx], spec[idx]
    return freqs, spec


def envelope_features(
    x: np.ndarray, fs: float, resonance: float, bearing_freqs: dict[str, float],
) -> tuple[dict[str, float], dict]:
    """
    Scalar features = envelope-spectrum amplitude at each characteristic bearing
    frequency and its first two harmonics. Also returns a viewer payload with the
    envelope spectrum and defect markers.
    """
    freqs, spec = envelope_spectrum(x, fs, resonance)
    if freqs.size == 0:
        return {}, {"freq": [], "magnitude": [], "defect_markers": {}}

    def amp_at(target: float) -> float:
        if target <= 0:
            return 0.0
        tol = max(2.0, 0.03 * target)
        band = (freqs >= target - tol) & (freqs <= target + tol)
        return float(np.max(spec[band])) if np.any(band) else 0.0

    feats: dict[str, float] = {}
    for name in ("bpfo", "bpfi", "bsf", "ftf"):
        f0 = bearing_freqs.get(name, 0.0)
        feats[f"env_{name}"] = amp_at(f0)
        feats[f"env_{name}_h2"] = amp_at(2 * f0)

    env_peak = float(np.max(spec)) if spec.size else 0.0
    env_peak_freq = float(freqs[int(np.argmax(spec))]) if spec.size else 0.0
    feats["env_peak"] = env_peak
    feats["env_peak_freq"] = env_peak_freq

    viewer = {
        "freq": [round(float(v), 2) for v in freqs],
        "magnitude": [round(float(v), 6) for v in spec],
        "defect_markers": {k: round(float(v), 2) for k, v in bearing_freqs.items()},
    }
    return feats, viewer
