"""
Continuous Wavelet Transform (CWT) features & scalogram.

Wavelets give joint time-frequency localisation that is well-suited to the
transient impacts of bearing/gear faults. Uses PyWavelets when available and
falls back to a Morlet filter-bank implemented directly on NumPy so the feature
is always available.
"""
from __future__ import annotations

import numpy as np

try:
    import pywt  # type: ignore
    _HAS_PYWT = True
except Exception:  # pragma: no cover
    _HAS_PYWT = False


def _morlet_cwt(x: np.ndarray, scales: np.ndarray, w0: float = 6.0) -> np.ndarray:
    """Minimal complex-Morlet CWT via FFT convolution (fallback path)."""
    n = x.size
    Xf = np.fft.fft(x)
    freqs = np.fft.fftfreq(n) * 2 * np.pi
    out = np.empty((scales.size, n))
    for i, s in enumerate(scales):
        # Fourier-domain Morlet wavelet.
        wav = (np.pi ** -0.25) * np.exp(-0.5 * (s * freqs - w0) ** 2) * (s * freqs > 0)
        conv = np.fft.ifft(Xf * wav * np.sqrt(s))
        out[i] = np.abs(conv)
    return out


def cwt_scalogram(
    x: np.ndarray, fs: float, n_scales: int = 48,
    max_time_bins: int = 120, max_scale_bins: int = 48,
) -> dict:
    """Return a decimated scalogram for the UI + the scale/frequency axes."""
    x = np.asarray(x, dtype=np.float64)
    # Decimate long signals for tractable CWT cost.
    if x.size > 4096:
        step = x.size // 4096
        x = x[::step]
        fs = fs / step

    scales = np.geomspace(2, 128, n_scales)
    if _HAS_PYWT:
        coef, freqs = pywt.cwt(x, scales, "morl", sampling_period=1.0 / fs)
        power = np.abs(coef)
    else:  # pragma: no cover
        power = _morlet_cwt(x, scales)
        freqs = fs / (2 * scales)

    tt = np.arange(x.size) / fs
    fi = np.linspace(0, power.shape[0] - 1, min(max_scale_bins, power.shape[0])).astype(int)
    ti = np.linspace(0, power.shape[1] - 1, min(max_time_bins, power.shape[1])).astype(int)
    P = power[np.ix_(fi, ti)]

    return {
        "freq": [round(float(v), 2) for v in np.asarray(freqs)[fi]],
        "time": [round(float(v), 4) for v in tt[ti]],
        "power": [[round(float(v), 5) for v in row] for row in P],
    }


def wavelet_features(x: np.ndarray, fs: float, n_scales: int = 24) -> dict[str, float]:
    """Per-scale energy summary — compact wavelet descriptors for ML."""
    x = np.asarray(x, dtype=np.float64)
    if x.size > 4096:
        step = x.size // 4096
        x = x[::step]

    scales = np.geomspace(2, 128, n_scales)
    if _HAS_PYWT:
        coef, _ = pywt.cwt(x, scales, "morl")
        power = np.abs(coef) ** 2
    else:  # pragma: no cover
        power = _morlet_cwt(x, scales) ** 2

    band_energy = power.mean(axis=1)
    total = float(band_energy.sum()) + 1e-12
    p = band_energy / total
    # Wavelet entropy summarises how energy spreads across scales.
    p_nz = p[p > 0]
    wentropy = float(-np.sum(p_nz * np.log(p_nz)))

    feats = {"wavelet_entropy": wentropy}
    # Report 6 coarse scale-band energies as features.
    groups = np.array_split(band_energy, 6)
    for i, g in enumerate(groups):
        feats[f"wavelet_band_{i}"] = float(np.mean(g) / total)
    return feats
