# Installation Guide

This guide covers local development setup for both the backend (FastAPI/Python)
and the frontend (Next.js), plus the one-command Docker path.

> **TL;DR** — the backend runs fully with only the core scientific-Python stack.
> Heavy ML libraries are optional and the app detects them at runtime.

---

## 1. Prerequisites

| Component | Version | Notes |
|---|---|---|
| Python | 3.10 – 3.12 | 3.11 recommended |
| Node.js | 18 or 20 LTS | for the frontend |
| npm | ≥ 9 | ships with Node |
| Docker + Compose | latest | optional, for the containerised path |
| Git | any | |

Check:

```bash
python3 --version
node --version && npm --version
```

---

## 2. Backend — local

```bash
cd backend

# 1) Virtual environment
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

# 2) Core dependencies (fully runnable with just these)
pip install --upgrade pip
pip install -r requirements.txt

# 3) Run the API (auto-reload)
uvicorn app.main:app --reload --port 8000
```

Open **http://localhost:8000/docs** for the interactive Swagger UI.

On first startup the service warm-trains the fast inference model on synthetic
data in a background thread (~10 s). `GET /api/v1/health` reports
`"model_ready": true` once complete; requests before that lazily trigger training.

### Optional — full model zoo

Deep models (CNN/LSTM/Transformer/TCN/AutoEncoder), gradient boosting
(XGBoost/LightGBM), UMAP embeddings and ONNX export need extra libraries:

```bash
pip install -r requirements-optional.txt
```

Everything works without them — the training comparison simply reports the
missing models as *unavailable* rather than failing.

### Run the tests

```bash
cd backend && source .venv/bin/activate
pytest -q          # 15 tests: physics correctness, features, API, <10s demo
```

### CLI demo (no browser needed)

```bash
cd backend && source .venv/bin/activate
python ../scripts/demo.py bearing_defect 0.8
python ../scripts/generate_dataset.py --samples-per-class 50 --out ../artifacts/datasets/synthetic
```

---

## 3. Frontend — local

```bash
cd frontend
npm install
cp .env.local.example .env.local     # sets NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

Open **http://localhost:3000**.

> The dashboard has a built-in **offline mock mode**: if the backend is
> unreachable it synthesises plausible data client-side so every page stays
> demoable. Start the backend for live physics + real AI inference.

Production build:

```bash
npm run build && npm run start
```

---

## 4. One-command Docker

```bash
# from the repository root
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend (Swagger) | http://localhost:8000/docs |
| Redis | localhost:6379 |
| Postgres | localhost:5432 (user/pass/db = `adt`) |

The backend defaults to SQLite so the stack works out-of-the-box. To use
Postgres, uncomment `ADT_DATABASE_URL` under the `backend` service in
`docker-compose.yml` and add `psycopg2-binary` to the backend image.

---

## 5. Configuration

All backend settings are environment variables prefixed `ADT_` (see
[`.env.example`](../.env.example)). Copy it and edit as needed:

```bash
cp .env.example .env
```

Key variables:

| Variable | Default | Description |
|---|---|---|
| `ADT_CORS_ORIGINS` | `http://localhost:3000,...` | Comma-separated allowed origins |
| `ADT_DATABASE_URL` | `sqlite:///./adt.db` | SQLAlchemy URL |
| `ADT_REDIS_URL` | `redis://localhost:6379/0` | Celery broker/back-end |
| `ADT_JWT_SECRET` | *(change in prod)* | Token signing secret |
| `ADT_DEMO_SAMPLES_PER_CLASS` | `60` | Warm-train dataset size |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Frontend → backend base URL |

---

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| `ModuleNotFoundError: app` | Run backend commands from the `backend/` directory (so `app` is importable). |
| Frontend can't reach API / CORS error | Ensure `NEXT_PUBLIC_API_URL` matches the backend and the origin is in `ADT_CORS_ORIGINS`. |
| `no such table: users` in tests | Fixed — schema is created at app construction; ensure you're on the latest `app/main.py`. |
| `librosa` / `PyWavelets` import errors | They're optional; the code falls back to NumPy implementations. Install them for best fidelity. |
| Slow first request | The model warm-trains on first startup (~10 s). Subsequent inferences are ~1–80 ms. |
| WAV/MAT import fails | WAV uses stdlib; MAT needs SciPy (already a core dep). Ensure the file has a 1-D numeric channel. |

---

Next: see [`DEPLOYMENT.md`](DEPLOYMENT.md) for production.
