"""
Frequency-domain features and spectra.

Provides:
  * `fft_spectrum`      — single-sided amplitude spectrum for plotting.
  * `spectrogram`       — STFT power for the heatmap viewer.
  * `frequency_features`— scalar descriptors: spectral centroid/spread/entropy,
                          order amplitudes (1x/2x/3x…), band-energy ratios and
                          harmonic peak structure — the discriminative core of
                          rotating-machinery diagnostics.
"""
from __future__ import annotations

import numpy as np

try:
    from scipy.signal import get_window, spectrogram as _sp_spectrogram
    _HAS_SCIPY = True
except Exception:  # pragma: no cover
    _HAS_SCIPY = False


def fft_spectrum(x: np.ndarray, fs: float) -> tuple[np.ndarray, np.ndarray]:
    """Single-sided amplitude spectrum (Hann-windowed, amplitude-corrected)."""
    x = np.asarray(x, dtype=np.float64)
    n = x.size
    if n == 0:
        return np.array([]), np.array([])
    win = np.hanning(n)
    coherent_gain = np.mean(win)  # amplitude correction for the window
    spec = np.fft.rfft(x * win)
    mag = np.abs(spec) / (n * coherent_gain) * 2.0
    freqs = np.fft.rfftfreq(n, d=1.0 / fs)
    return freqs, mag


def _amp_at(freqs: np.ndarray, mag: np.ndarray, target: float, tol_hz: float) -> float:
    """Peak magnitude within +/- tol_hz of a target frequency (order tracking)."""
    if target <= 0 or freqs.size == 0:
        return 0.0
    lo, hi = target - tol_hz, target + tol_hz
    band = (freqs >= lo) & (freqs <= hi)
    return float(np.max(mag[band])) if np.any(band) else 0.0


def frequency_features(x: np.ndarray, fs: float, shaft_hz: float) -> dict[str, float]:
    freqs, mag = fft_spectrum(x, fs)
    if freqs.size == 0:
        return {}
    eps = 1e-12
    power = mag ** 2
    total_power = float(np.sum(power)) + eps

    # Spectral shape descriptors.
    centroid = float(np.sum(freqs * power) / total_power)
    spread = float(np.sqrt(np.sum(((freqs - centroid) ** 2) * power) / total_power))
    p_norm = power / total_power
    p_nz = p_norm[p_norm > 0]
    spectral_entropy = float(-np.sum(p_nz * np.log(p_nz)) / np.log(len(p_nz) + eps))
    # Spectral rolloff (85% energy) and flatness.
    cumpow = np.cumsum(power)
    rolloff_idx = int(np.searchsorted(cumpow, 0.85 * cumpow[-1]))
    rolloff = float(freqs[min(rolloff_idx, freqs.size - 1)])
    gmean = np.exp(np.mean(np.log(power + eps)))
    amean = np.mean(power) + eps
    flatness = float(gmean / amean)

    # Order amplitudes (running-speed harmonics) — the diagnostic backbone.
    tol = max(2.0, 0.02 * shaft_hz)
    a_half = _amp_at(freqs, mag, 0.5 * shaft_hz, tol)
    a1 = _amp_at(freqs, mag, shaft_hz, tol)
    a2 = _amp_at(freqs, mag, 2 * shaft_hz, tol)
    a3 = _amp_at(freqs, mag, 3 * shaft_hz, tol)
    a4 = _amp_at(freqs, mag, 4 * shaft_hz, tol)
    a5 = _amp_at(freqs, mag, 5 * shaft_hz, tol)

    ref = a1 + eps
    ratio_2x_1x = a2 / ref
    ratio_3x_1x = a3 / ref
    ratio_half_1x = a_half / ref
    harmonic_sum = a1 + a2 + a3 + a4 + a5

    # Band-energy distribution (low / mid / high thirds up to Nyquist).
    nyq = fs / 2.0
    low_band = (freqs <= nyq / 3)
    mid_band = (freqs > nyq / 3) & (freqs <= 2 * nyq / 3)
    high_band = (freqs > 2 * nyq / 3)
    low_e = float(np.sum(power[low_band])) / total_power
    mid_e = float(np.sum(power[mid_band])) / total_power
    high_e = float(np.sum(power[high_band])) / total_power

    peak_freq = float(freqs[int(np.argmax(mag))])

    return {
        "spectral_centroid": centroid,
        "spectral_spread": spread,
        "spectral_entropy": spectral_entropy,
        "spectral_rolloff": rolloff,
        "spectral_flatness": flatness,
        "peak_freq": peak_freq,
        "amp_0p5x": a_half,
        "amp_1x": a1,
        "amp_2x": a2,
        "amp_3x": a3,
        "amp_4x": a4,
        "amp_5x": a5,
        "ratio_2x_1x": float(ratio_2x_1x),
        "ratio_3x_1x": float(ratio_3x_1x),
        "ratio_half_1x": float(ratio_half_1x),
        "harmonic_sum": float(harmonic_sum),
        "band_energy_low": low_e,
        "band_energy_mid": mid_e,
        "band_energy_high": high_e,
    }


def spectrogram(
    x: np.ndarray, fs: float, nperseg: int = 256, max_freq: float | None = None,
    max_time_bins: int = 120, max_freq_bins: int = 128,
) -> dict:
    """STFT power spectrogram, decimated for the UI heatmap."""
    x = np.asarray(x, dtype=np.float64)
    if _HAS_SCIPY and x.size >= nperseg:
        f, tt, Sxx = _sp_spectrogram(
            x, fs=fs, window=get_window("hann", nperseg),
            nperseg=nperseg, noverlap=nperseg // 2, scaling="density",
        )
    else:  # pragma: no cover - manual STFT fallback
        f, tt, Sxx = _manual_spectrogram(x, fs, nperseg)

    if max_freq is not None:
        keep = f <= max_freq
        f, Sxx = f[keep], Sxx[keep, :]

    # dB scale for perceptual contrast.
    Sxx_db = 10.0 * np.log10(Sxx + 1e-12)

    # Decimate to keep the payload light.
    fi = np.linspace(0, f.size - 1, min(max_freq_bins, f.size)).astype(int)
    ti = np.linspace(0, tt.size - 1, min(max_time_bins, tt.size)).astype(int)
    Sxx_db = Sxx_db[np.ix_(fi, ti)]

    return {
        "freq": [round(float(v), 2) for v in f[fi]],
        "time": [round(float(v), 4) for v in tt[ti]],
        "power": [[round(float(v), 2) for v in row] for row in Sxx_db],
    }


def _manual_spectrogram(x: np.ndarray, fs: float, nperseg: int):  # pragma: no cover
    step = nperseg // 2
    win = np.hanning(nperseg)
    segs = []
    times = []
    for start in range(0, x.size - nperseg + 1, step):
        seg = x[start:start + nperseg] * win
        segs.append(np.abs(np.fft.rfft(seg)) ** 2)
        times.append((start + nperseg / 2) / fs)
    if not segs:
        segs = [np.abs(np.fft.rfft(np.zeros(nperseg))) ** 2]
        times = [0.0]
    Sxx = np.array(segs).T
    f = np.fft.rfftfreq(nperseg, d=1.0 / fs)
    return f, np.array(times), Sxx
