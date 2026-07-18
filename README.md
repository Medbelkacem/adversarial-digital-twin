<div align="center">

# ⚙️ Adversarial Digital Twin
### Synthetic Failure Generator for Predictive Maintenance

**Train fault-detection AI on failures that never happened.**

*Physics-based digital twins of rotating machinery generate realistic synthetic failures — so you can build predictive-maintenance models before a single real breakdown occurs.*

</div>

---

## The problem we solve

> **Factories rarely have failure data.**

Machines are repaired *before* they fail catastrophically, so almost no labelled failure datasets exist. Yet supervised fault-detection AI needs exactly that data. This is the single biggest blocker in predictive maintenance.

**Adversarial Digital Twin** breaks the deadlock. It simulates rotating machines from first principles, injects physically-correct failures (bearing spalls, imbalance, misalignment, broken gear teeth, cavitation…), and produces thousands of labelled synthetic signals with domain randomization. Models trained on that synthetic data — optionally fused with a trickle of real data (**hybrid training**) — detect real faults **before they happen**.

Our own benchmark on this repo (`POST /validation/compare`):

| Training regime | Real samples used | Accuracy | F1 |
|---|---|---|---|
| **Real-only** (scarce data) | 22 | 0.773 | 0.773 |
| **Synthetic-only** (zero real failures) | 0 | 0.909 | 0.873 |
| **Hybrid** (synthetic + scarce real) | 22 | **1.000** | **1.000** |

*Synthetic pre-training alone beats scarce real data; hybrid wins outright.*

---

## The four AI layers

| Layer | What it does |
|---|---|
| **1 · Digital Twin Simulation** | Physics equations for motors, pumps, fans, gearboxes & compressors — real bearing fault frequencies (BPFO/BPFI/BSF/FTF), gear-mesh frequencies, imbalance 1×, misalignment 2×, SDOF resonance ringing, cavitation broadband, and more. |
| **2 · Synthetic Data Generator** | Time series, FFT, spectrogram, wavelet scalogram, MFCC, envelope spectrum. Domain randomization: sensor noise, temperature drift, aging, speed variation, sampling jitter, missing samples, sensor offset. Exports CSV / Parquet / NPZ. |
| **3 · AI Training Engine** | RandomForest, ExtraTrees, GradientBoosting, XGBoost, LightGBM, MLP, 1D-CNN, LSTM, Transformer, TCN, AutoEncoder, Isolation Forest, One-Class SVM — trained & compared automatically with full metrics + ONNX/TorchScript export. |
| **4 · Real Machine Validation** | Import real recordings (CSV / WAV / TXT / MAT — CWRU, Paderborn, IMS, MIMII) and compare synthetic-only vs real-only vs hybrid training head-to-head. |

---

## Highlights

- 🔬 **Real physics, not random noise** — every failure mode is derived from rotating-machinery equations (see [`docs/TECHNICAL_OVERVIEW.md`](docs/TECHNICAL_OVERVIEW.md)).
- ⚡ **<10-second Jury Demo** — pick a fault, the twin synthesises it, the AI diagnoses type + severity + probability + RUL + risk + maintenance action. Measured latency: **~55–80 ms**.
- 🧠 **Explainable AI assistant** — plain-language *what / why / do*, with physics corroboration (which spectral peaks matched which defect frequency).
- 📈 **Prognostics** — Remaining Useful Life on a P-F degradation curve, plus a composite risk score.
- 🏭 **SaaS-grade** — multi-factory tenancy, auth + roles, projects, dataset/model versioning, experiment tracking, audit logs, REST + WebSocket, OpenAPI docs.
- 🖥️ **Futuristic dashboard** — Next.js + Three.js 3D motor, live vibration/FFT/spectrogram/envelope viewers, training & inference dashboards, glassmorphism dark UI. Works **offline** (mock fallback) for demo resilience.
- 🧩 **Runs anywhere** — the backend is fully functional with only the core scientific-Python stack; heavy deps (torch, xgboost…) are optional and degrade gracefully.

---

## Quick start

### Backend (2 minutes, core deps only)

```bash
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# → Swagger UI at http://localhost:8000/docs
```

Try it without a browser:

```bash
# from backend/, with the venv active
python ../scripts/demo.py bearing_defect 0.8      # CLI jury demo
python ../scripts/generate_dataset.py --samples-per-class 50   # export CSV/Parquet
pytest -q                                         # run the test suite (15 tests)
```

### Frontend

```bash
cd frontend
npm install
npm run dev          # → http://localhost:3000
```

### Everything, containerised

```bash
docker compose up --build
# Frontend  http://localhost:3000   ·   Backend  http://localhost:8000/docs
```

Optional full model zoo (deep nets, gradient boosting, ONNX):

```bash
pip install -r backend/requirements-optional.txt
```

---

## Selected API surface (prefix `/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| `GET`  | `/health`, `/machines`, `/failures` | Service + domain catalogue |
| `POST` | `/simulate`, `/simulate/features` | Generate a signal / all spectra |
| `POST` | `/dataset/generate` | Build a labelled synthetic dataset |
| `POST` | `/train` · `GET /train/models` | Train & compare the model zoo |
| `POST` | `/infer` | Full diagnose → prognose → explain |
| `POST` | `/demo` | **<10s Jury Demo** (all-in-one) |
| `POST` | `/assistant/explain` | AI maintenance narrative |
| `POST` | `/validation/compare` | Synthetic vs real vs hybrid |
| `POST` | `/validation/import` | Upload real CSV/WAV/TXT/MAT & diagnose |
| `GET`  | `/models`, `/experiments` · `POST /models/export/quick` | Registry + export |
| `POST` | `/auth/register`, `/auth/login` · `GET /factories`, `/audit` | Multi-tenant auth |
| `WS`   | `/ws/stream` | Live signal + rolling prediction |

Full interactive reference at **`/docs`** (Swagger) and **`/redoc`**.

---

## Repository structure

```
adversarial-digital-twin/
├── backend/                 # FastAPI + physics + ML
│   └── app/
│       ├── twin/            # digital-twin physics engine (bearing, signals, faults, simulator)
│       ├── datagen/         # domain randomization
│       ├── features/        # time/freq/envelope/wavelet/MFCC extraction
│       ├── ml/              # dataset, trainer, torch model zoo, inference, RUL, registry, export, validation
│       ├── services/        # AI assistant, file importers
│       ├── api/routes/      # every REST + WS endpoint
│       ├── db/              # SQLAlchemy models (tenants, users, versioning, audit)
│       └── main.py          # app assembly + warm-train
├── frontend/                # Next.js 14 + TS + Tailwind + R3F dashboard
├── scripts/                 # demo.py (CLI), generate_dataset.py
├── docs/                    # PITCH, BUSINESS_MODEL, ROADMAP, TECHNICAL_OVERVIEW,
│                            # PRESENTATION, DEMO_SCRIPT, INSTALLATION, DEPLOYMENT
├── docker-compose.yml
├── Makefile
└── README.md
```

Run `make help` for developer shortcuts.

---

## Documentation

| Doc | Contents |
|---|---|
| [`docs/CONCEPT_NOTE.md`](docs/CONCEPT_NOTE.md) | **Start here** — standalone project overview + Business Model Canvas |
| [`docs/TECHNICAL_OVERVIEW.md`](docs/TECHNICAL_OVERVIEW.md) | Architecture, the four layers, physics equations, model zoo, scalability |
| [`docs/INSTALLATION.md`](docs/INSTALLATION.md) | Step-by-step local & Docker setup, troubleshooting |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Production deployment (Docker, cloud, scaling, security) |
| [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) | Timed 3- & 7-minute judge demo scripts + fallback plan |
| [`docs/PITCH.md`](docs/PITCH.md) | Investor narrative & 10-slide deck outline |
| [`docs/BUSINESS_MODEL.md`](docs/BUSINESS_MODEL.md) | Market sizing, pricing, GTM, unit economics |
| [`docs/PRESENTATION.md`](docs/PRESENTATION.md) | Full slide content + judge Q&A prep |
| [`docs/TEAM.md`](docs/TEAM.md) | Team presentation, division of work, hiring plan |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | 24-month product roadmap |

---

## License

[Apache License 2.0](LICENSE) — Copyright 2026 Guezouli Aymen, Laouar Mounia, Chelihi Mohamed Belkacem.

---

## Engineering notes

- **Clean architecture** — physics, feature extraction, ML and the API are strictly separated; the twin has no knowledge of the web layer, and the ML layer consumes the twin through a stable feature contract (train/infer parity is guaranteed by a single canonical feature ordering).
- **Graceful degradation** — optional dependencies (PyTorch, XGBoost, LightGBM, librosa, PyWavelets, skl2onnx) are detected at runtime; absent ones are reported, never fatal.
- **Deterministic & tested** — seeded RNG throughout; 15 tests cover physics correctness (bearing-frequency formulas, imbalance→1×, misalignment→2×, impulsive-fault kurtosis), feature shapes and the API including the <10s demo budget.

---

<div align="center">
<sub>Built as a competition-grade, industrial-deployment-ready platform. See <a href="docs/PITCH.md">the pitch</a>.</sub>
</div>
