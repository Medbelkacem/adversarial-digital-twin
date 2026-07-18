#!/usr/bin/env python3
"""
Generate a labelled synthetic dataset and export it to CSV + Parquet.

Produces a feature table (one row per sample, columns = engineered features +
label + machine) that can be loaded directly into pandas / a notebook / an
external AutoML tool.

Usage:
    cd backend && ../.venv/bin/python ../scripts/generate_dataset.py \
        --samples-per-class 50 --out ../artifacts/datasets/synthetic
"""
from __future__ import annotations

import argparse
import os
import sys

_HERE = os.path.dirname(os.path.abspath(__file__))
for cand in (os.path.join(_HERE, "..", "backend"), os.path.join(_HERE, "..")):
    if os.path.isdir(os.path.join(cand, "app")):
        sys.path.insert(0, os.path.abspath(cand))
        break

import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

from app.core.constants import FAILURE_MODES  # noqa: E402
from app.ml.dataset import build_dataset  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser(description="Generate a synthetic PdM dataset.")
    ap.add_argument("--samples-per-class", type=int, default=50)
    ap.add_argument("--duration", type=float, default=0.3)
    ap.add_argument("--sampling-rate", type=int, default=25_600)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--no-domain-randomize", action="store_true")
    ap.add_argument("--out", type=str, default="artifacts/datasets/synthetic")
    args = ap.parse_args()

    print(f"Generating dataset: {args.samples_per_class} samples/class, "
          f"{len(FAILURE_MODES)} classes ...")
    ds = build_dataset(
        samples_per_class=args.samples_per_class, duration=args.duration,
        sampling_rate=args.sampling_rate, seed=args.seed,
        domain_randomize=not args.no_domain_randomize,
    )

    df = pd.DataFrame(ds.X_feat, columns=ds.feature_names)
    df.insert(0, "machine", ds.groups)
    df.insert(0, "label", [FAILURE_MODES[i] for i in ds.y])

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    csv_path = f"{args.out}.csv"
    df.to_csv(csv_path, index=False)
    print(f"  wrote {csv_path}  ({df.shape[0]} rows x {df.shape[1]} cols)")

    try:
        pq_path = f"{args.out}.parquet"
        df.to_parquet(pq_path, index=False)
        print(f"  wrote {pq_path}")
    except Exception as exc:  # pyarrow optional
        print(f"  (parquet skipped: {exc} — install pyarrow to enable)")

    # Also export a few raw waveform windows per class for signal-level modelling.
    raw_path = f"{args.out}_raw.npz"
    np.savez_compressed(raw_path, X_raw=ds.X_raw, y=ds.y,
                        classes=np.array(FAILURE_MODES, dtype=object))
    print(f"  wrote {raw_path}  (raw windows: {ds.X_raw.shape})")
    print("Done.")


if __name__ == "__main__":
    main()
