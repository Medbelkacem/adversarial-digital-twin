"""
Real-signal importers.

Parse uploaded recordings from real sensors / public datasets into a plain 1-D
NumPy signal + sampling rate, so models trained on synthetic data can be
validated against real machines. Supports CSV, TXT, WAV (stdlib) and MAT
(SciPy). All parsers are defensive and never raise on malformed rows.
"""
from __future__ import annotations

import csv
import io
import wave

import numpy as np


def from_csv(data: bytes, column: int | None = None) -> tuple[np.ndarray, float | None]:
    """
    Parse CSV/TXT. If a header names a 'time' column, the sampling rate is inferred
    from it; otherwise the first mostly-numeric column is used as the signal.
    """
    text = data.decode("utf-8", errors="ignore")
    # Sniff delimiter.
    delim = ","
    for cand in [",", "\t", ";", " "]:
        if cand in text.splitlines()[0] if text.splitlines() else "":
            delim = cand
            break
    reader = csv.reader(io.StringIO(text), delimiter=delim)
    rows = [r for r in reader if r]
    if not rows:
        return np.array([]), None

    # Detect a header.
    header = rows[0]
    has_header = any(not _is_number(c) for c in header)
    start = 1 if has_header else 0

    cols = list(zip(*[[_to_float(c) for c in r] for r in rows[start:] if len(r) >= 1]))
    if not cols:
        return np.array([]), None

    time_idx = None
    if has_header:
        for i, name in enumerate(header):
            if name.strip().lower() in ("time", "t", "timestamp", "sec", "seconds"):
                time_idx = i
                break

    fs = None
    if time_idx is not None and time_idx < len(cols):
        tvec = np.array(cols[time_idx], dtype=float)
        tvec = tvec[np.isfinite(tvec)]
        if tvec.size > 2:
            dt = np.median(np.diff(tvec))
            if dt > 0:
                fs = float(1.0 / dt)

    sig_idx = column
    if sig_idx is None:
        # First numeric column that isn't the time column.
        for i in range(len(cols)):
            if i == time_idx:
                continue
            arr = np.array(cols[i], dtype=float)
            if np.isfinite(arr).mean() > 0.8:
                sig_idx = i
                break
    sig_idx = sig_idx if sig_idx is not None else (1 if len(cols) > 1 else 0)
    signal = np.array(cols[sig_idx], dtype=float)
    signal = signal[np.isfinite(signal)]
    return signal, fs


def from_wav(data: bytes) -> tuple[np.ndarray, float | None]:
    with wave.open(io.BytesIO(data), "rb") as wf:
        fs = wf.getframerate()
        n = wf.getnframes()
        sw = wf.getsampwidth()
        ch = wf.getnchannels()
        raw = wf.readframes(n)
    dtype = {1: np.int8, 2: np.int16, 4: np.int32}.get(sw, np.int16)
    arr = np.frombuffer(raw, dtype=dtype).astype(np.float64)
    if ch > 1:
        arr = arr.reshape(-1, ch).mean(axis=1)  # mix to mono
    maxv = float(np.iinfo(dtype).max) if dtype != np.float64 else 1.0
    return arr / maxv, float(fs)


def from_mat(data: bytes) -> tuple[np.ndarray, float | None]:
    try:
        from scipy.io import loadmat
    except Exception:
        raise ValueError("SciPy is required to read .mat files")
    mat = loadmat(io.BytesIO(data))
    # Heuristic: pick the longest 1-D numeric array (CWRU-style DE/FE channels).
    best = None
    best_len = 0
    for k, v in mat.items():
        if k.startswith("__"):
            continue
        arr = np.asarray(v).squeeze()
        if arr.ndim == 1 and np.issubdtype(arr.dtype, np.number) and arr.size > best_len:
            best, best_len = arr.astype(np.float64), arr.size
    if best is None:
        raise ValueError("No 1-D numeric signal found in .mat file")
    return best, None


def load_signal(filename: str, data: bytes) -> tuple[np.ndarray, float | None]:
    name = filename.lower()
    if name.endswith(".wav"):
        return from_wav(data)
    if name.endswith(".mat"):
        return from_mat(data)
    # csv / txt / anything else -> tabular parse.
    return from_csv(data)


def _is_number(s: str) -> bool:
    try:
        float(s)
        return True
    except Exception:
        return False


def _to_float(s: str) -> float:
    try:
        return float(s)
    except Exception:
        return float("nan")
