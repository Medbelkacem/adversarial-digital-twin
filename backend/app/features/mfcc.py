"""
Mel-Frequency Cepstral Coefficients (MFCC) for the acoustic modality.

MFCCs summarise the spectral envelope on a perceptual (mel) scale and are highly
effective for machine-listening fault detection (the approach behind the MIMII
acoustic anomaly dataset). Uses librosa when installed, otherwise a compact
from-scratch implementation on NumPy/SciPy.
"""
from __future__ import annotations

import numpy as np

try:
    import librosa  # type: ignore
    _HAS_LIBROSA = True
except Exception:  # pragma: no cover
    _HAS_LIBROSA = False

try:
    from scipy.fftpack import dct as _dct
    _HAS_SCIPY = True
except Exception:  # pragma: no cover
    _HAS_SCIPY = False


def _hz_to_mel(f: np.ndarray) -> np.ndarray:
    return 2595.0 * np.log10(1.0 + f / 700.0)


def _mel_to_hz(m: np.ndarray) -> np.ndarray:
    return 700.0 * (10.0 ** (m / 2595.0) - 1.0)


def _mel_filterbank(n_filters: int, n_fft: int, fs: float) -> np.ndarray:
    low_mel = _hz_to_mel(np.array([0.0]))[0]
    high_mel = _hz_to_mel(np.array([fs / 2.0]))[0]
    mel_pts = np.linspace(low_mel, high_mel, n_filters + 2)
    hz_pts = _mel_to_hz(mel_pts)
    bins = np.floor((n_fft + 1) * hz_pts / fs).astype(int)
    bins = np.clip(bins, 0, n_fft // 2)
    fb = np.zeros((n_filters, n_fft // 2 + 1))
    for m in range(1, n_filters + 1):
        left, center, right = bins[m - 1], bins[m], bins[m + 1]
        if center == left:
            center += 1
        if right == center:
            right += 1
        for k in range(left, center):
            fb[m - 1, k] = (k - left) / max(1, (center - left))
        for k in range(center, right):
            fb[m - 1, k] = (right - k) / max(1, (right - center))
    return fb


def _mfcc_manual(x: np.ndarray, fs: float, n_mfcc: int, n_fft: int, hop: int,
                 n_filters: int) -> np.ndarray:  # pragma: no cover - exercised in fallback
    win = np.hanning(n_fft)
    frames = []
    for start in range(0, max(1, x.size - n_fft + 1), hop):
        seg = x[start:start + n_fft]
        if seg.size < n_fft:
            seg = np.pad(seg, (0, n_fft - seg.size))
        frames.append(np.abs(np.fft.rfft(seg * win)) ** 2)
    if not frames:
        frames = [np.abs(np.fft.rfft(np.zeros(n_fft))) ** 2]
    power = np.array(frames).T  # (freq, time)
    fb = _mel_filterbank(n_filters, n_fft, fs)
    mel_energy = fb @ power
    log_mel = np.log(mel_energy + 1e-10)
    if _HAS_SCIPY:
        cep = _dct(log_mel, type=2, axis=0, norm="ortho")[:n_mfcc]
    else:
        cep = log_mel[:n_mfcc]
    return cep


def mfcc(x: np.ndarray, fs: float, n_mfcc: int = 13) -> np.ndarray:
    """Return MFCC matrix of shape (n_mfcc, n_frames)."""
    x = np.asarray(x, dtype=np.float64)
    # Downsample very high sampling rates for a manageable acoustic analysis.
    target_fs = 16000.0
    if fs > target_fs * 1.5:
        step = int(round(fs / target_fs))
        x = x[::step]
        fs = fs / step
    n_fft = 512
    hop = 256
    if _HAS_LIBROSA:
        return librosa.feature.mfcc(y=x.astype(np.float32), sr=int(fs), n_mfcc=n_mfcc,
                                    n_fft=n_fft, hop_length=hop)
    return _mfcc_manual(x, fs, n_mfcc, n_fft, hop, n_filters=26)


def mfcc_features(x: np.ndarray, fs: float, n_mfcc: int = 13) -> tuple[dict[str, float], dict]:
    """Mean + std of each MFCC coefficient (features) and a viewer payload."""
    m = mfcc(x, fs, n_mfcc)
    feats: dict[str, float] = {}
    for i in range(m.shape[0]):
        feats[f"mfcc_{i}_mean"] = float(np.mean(m[i]))
        feats[f"mfcc_{i}_std"] = float(np.std(m[i]))
    # Decimate frames for the viewer.
    ti = np.linspace(0, m.shape[1] - 1, min(80, m.shape[1])).astype(int) if m.shape[1] else []
    viewer = {
        "coeffs": [[round(float(v), 4) for v in m[i][ti]] for i in range(m.shape[0])] if len(ti) else [],
        "n_mfcc": int(m.shape[0]),
    }
    return feats, viewer
