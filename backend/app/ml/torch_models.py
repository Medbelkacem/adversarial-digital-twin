"""
Deep-learning model zoo (PyTorch).

Real implementations of the sequence models expected of a modern vibration
diagnostics stack — 1D-CNN, LSTM, Transformer encoder, Temporal Convolutional
Network (TCN), and a reconstruction AutoEncoder for unsupervised anomaly
detection. They train on the fixed-length normalised raw windows produced by
`ml.dataset`.

The entire module degrades gracefully: if PyTorch is not installed, `TORCH_OK`
is False and the trainer simply skips these models (reporting them as
unavailable) rather than crashing.
"""
from __future__ import annotations

import time
from typing import Optional

import numpy as np

try:
    import torch
    import torch.nn as nn
    from torch.utils.data import DataLoader, TensorDataset
    TORCH_OK = True
except Exception:  # pragma: no cover
    TORCH_OK = False


if TORCH_OK:

    class CNN1D(nn.Module):
        """Compact 1-D convolutional classifier over the raw vibration window."""

        def __init__(self, n_classes: int, length: int = 1024):
            super().__init__()
            self.features = nn.Sequential(
                nn.Conv1d(1, 16, 9, padding=4), nn.BatchNorm1d(16), nn.ReLU(), nn.MaxPool1d(4),
                nn.Conv1d(16, 32, 7, padding=3), nn.BatchNorm1d(32), nn.ReLU(), nn.MaxPool1d(4),
                nn.Conv1d(32, 64, 5, padding=2), nn.BatchNorm1d(64), nn.ReLU(),
                nn.AdaptiveAvgPool1d(1),
            )
            self.head = nn.Sequential(nn.Flatten(), nn.Dropout(0.3), nn.Linear(64, n_classes))

        def forward(self, x):
            return self.head(self.features(x.unsqueeze(1)))

    class LSTMClassifier(nn.Module):
        """Bidirectional LSTM over sub-sequenced windows."""

        def __init__(self, n_classes: int, chunk: int = 32):
            super().__init__()
            self.chunk = chunk
            self.lstm = nn.LSTM(chunk, 64, num_layers=1, batch_first=True, bidirectional=True)
            self.head = nn.Sequential(nn.Dropout(0.3), nn.Linear(128, n_classes))

        def forward(self, x):
            b, L = x.shape
            steps = L // self.chunk
            x = x[:, : steps * self.chunk].reshape(b, steps, self.chunk)
            out, _ = self.lstm(x)
            return self.head(out[:, -1, :])

    class TransformerClassifier(nn.Module):
        """Transformer encoder over tokenised signal chunks."""

        def __init__(self, n_classes: int, chunk: int = 32, d_model: int = 64):
            super().__init__()
            self.chunk = chunk
            self.proj = nn.Linear(chunk, d_model)
            enc = nn.TransformerEncoderLayer(
                d_model=d_model, nhead=4, dim_feedforward=128, dropout=0.2, batch_first=True,
            )
            self.encoder = nn.TransformerEncoder(enc, num_layers=2)
            self.cls = nn.Parameter(torch.zeros(1, 1, d_model))
            self.head = nn.Linear(d_model, n_classes)

        def forward(self, x):
            b, L = x.shape
            steps = L // self.chunk
            x = x[:, : steps * self.chunk].reshape(b, steps, self.chunk)
            tok = self.proj(x)
            cls = self.cls.expand(b, -1, -1)
            tok = torch.cat([cls, tok], dim=1)
            enc = self.encoder(tok)
            return self.head(enc[:, 0])

    class _TCNBlock(nn.Module):
        def __init__(self, cin, cout, k, dilation):
            super().__init__()
            pad = (k - 1) * dilation
            self.conv = nn.Conv1d(cin, cout, k, padding=pad, dilation=dilation)
            self.pad = pad
            self.bn = nn.BatchNorm1d(cout)
            self.relu = nn.ReLU()
            self.down = nn.Conv1d(cin, cout, 1) if cin != cout else None

        def forward(self, x):
            out = self.conv(x)[:, :, : -self.pad] if self.pad else self.conv(x)
            out = self.relu(self.bn(out))
            res = x if self.down is None else self.down(x)
            return out + res

    class TCN(nn.Module):
        """Temporal Convolutional Network with exponentially dilated causal convs."""

        def __init__(self, n_classes: int):
            super().__init__()
            self.blocks = nn.Sequential(
                _TCNBlock(1, 16, 7, 1),
                _TCNBlock(16, 32, 7, 2),
                _TCNBlock(32, 32, 7, 4),
                _TCNBlock(32, 64, 7, 8),
            )
            self.head = nn.Sequential(
                nn.AdaptiveAvgPool1d(1), nn.Flatten(), nn.Dropout(0.3), nn.Linear(64, n_classes)
            )

        def forward(self, x):
            return self.head(self.blocks(x.unsqueeze(1)))

    class AutoEncoder(nn.Module):
        """Dense reconstruction AE for unsupervised anomaly detection."""

        def __init__(self, length: int = 1024, latent: int = 16):
            super().__init__()
            self.encoder = nn.Sequential(
                nn.Linear(length, 256), nn.ReLU(),
                nn.Linear(256, 64), nn.ReLU(),
                nn.Linear(64, latent),
            )
            self.decoder = nn.Sequential(
                nn.Linear(latent, 64), nn.ReLU(),
                nn.Linear(64, 256), nn.ReLU(),
                nn.Linear(256, length),
            )

        def forward(self, x):
            z = self.encoder(x)
            return self.decoder(z), z


_ARCH = {
    "cnn": "CNN1D", "cnn1d": "CNN1D", "lstm": "LSTMClassifier",
    "transformer": "TransformerClassifier", "tcn": "TCN", "temporal_cnn": "TCN",
}


def train_torch_classifier(
    name: str, X_train: np.ndarray, y_train: np.ndarray,
    X_test: np.ndarray, y_test: np.ndarray, n_classes: int,
    epochs: int = 12, lr: float = 1e-3, batch: int = 64,
    device: Optional[str] = None,
) -> dict:
    """Train a supervised deep classifier and return probabilities + timings."""
    if not TORCH_OK:
        raise RuntimeError("PyTorch is not installed")
    device = device or ("cuda" if torch.cuda.is_available() else "cpu")
    arch = _ARCH.get(name.lower())
    if arch is None:
        raise ValueError(f"Unknown torch arch '{name}'")
    model = globals()[arch](n_classes=n_classes).to(device)

    Xtr = torch.tensor(X_train, dtype=torch.float32)
    ytr = torch.tensor(y_train, dtype=torch.long)
    dl = DataLoader(TensorDataset(Xtr, ytr), batch_size=batch, shuffle=True)

    opt = torch.optim.Adam(model.parameters(), lr=lr)
    lossf = nn.CrossEntropyLoss()

    t0 = time.perf_counter()
    curve = []
    model.train()
    for _ in range(epochs):
        ep_loss = 0.0
        for xb, yb in dl:
            xb, yb = xb.to(device), yb.to(device)
            opt.zero_grad()
            out = model(xb)
            loss = lossf(out, yb)
            loss.backward()
            opt.step()
            ep_loss += float(loss.item()) * xb.size(0)
        curve.append(ep_loss / len(dl.dataset))
    train_ms = (time.perf_counter() - t0) * 1000

    model.eval()
    with torch.no_grad():
        t1 = time.perf_counter()
        logits = model(torch.tensor(X_test, dtype=torch.float32).to(device))
        infer_ms = (time.perf_counter() - t1) * 1000 / max(1, len(X_test))
        proba = torch.softmax(logits, dim=1).cpu().numpy()

    n_params = sum(p.numel() for p in model.parameters())
    return {
        "proba": proba,
        "train_ms": train_ms,
        "infer_ms": infer_ms,
        "model_size_kb": n_params * 4 / 1024.0,
        "loss_curve": [round(float(c), 5) for c in curve],
        "n_params": n_params,
    }


def train_autoencoder(
    X_train: np.ndarray, X_test: np.ndarray, epochs: int = 15,
    lr: float = 1e-3, batch: int = 64, device: Optional[str] = None,
) -> dict:
    """
    Train the AE on *healthy* windows and score anomalies by reconstruction error.
    Returns the per-sample reconstruction error on the test set + a threshold.
    """
    if not TORCH_OK:
        raise RuntimeError("PyTorch is not installed")
    device = device or ("cuda" if torch.cuda.is_available() else "cpu")
    model = AutoEncoder(length=X_train.shape[1]).to(device)
    Xtr = torch.tensor(X_train, dtype=torch.float32)
    dl = DataLoader(TensorDataset(Xtr), batch_size=batch, shuffle=True)
    opt = torch.optim.Adam(model.parameters(), lr=lr)
    lossf = torch.nn.MSELoss()

    t0 = time.perf_counter()
    curve = []
    model.train()
    for _ in range(epochs):
        ep = 0.0
        for (xb,) in dl:
            xb = xb.to(device)
            opt.zero_grad()
            recon, _ = model(xb)
            loss = lossf(recon, xb)
            loss.backward()
            opt.step()
            ep += float(loss.item()) * xb.size(0)
        curve.append(ep / len(dl.dataset))
    train_ms = (time.perf_counter() - t0) * 1000

    model.eval()
    with torch.no_grad():
        recon_tr, _ = model(Xtr.to(device))
        err_tr = ((recon_tr - Xtr.to(device)) ** 2).mean(dim=1).cpu().numpy()
        threshold = float(np.quantile(err_tr, 0.95))
        Xte = torch.tensor(X_test, dtype=torch.float32).to(device)
        recon_te, _ = model(Xte)
        err_te = ((recon_te - Xte) ** 2).mean(dim=1).cpu().numpy()

    return {
        "recon_error": err_te,
        "threshold": threshold,
        "train_ms": train_ms,
        "loss_curve": [round(float(c), 6) for c in curve],
        "model_size_kb": sum(p.numel() for p in model.parameters()) * 4 / 1024.0,
    }
