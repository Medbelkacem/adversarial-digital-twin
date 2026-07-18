# Deployment Guide

How to take Adversarial Digital Twin from a laptop to a production, multi-tenant
industrial deployment. Covers containerised deploys, cloud options, scaling,
security hardening and observability.

---

## 1. Deployment topologies

### A) Single-node Docker Compose (pilot / on-prem edge)

Best for a factory pilot or an air-gapped plant server.

```bash
docker compose up --build -d
docker compose logs -f backend
```

- Frontend `:3000`, backend `:8000`, Redis, Postgres, Celery worker.
- Persistent volumes: `adt-artifacts` (models/datasets), `adt-pgdata` (database).
- Put an Nginx/Caddy reverse proxy in front for TLS + a single public origin.

### B) Managed cloud (SaaS)

```
            ┌──────────────┐
  Internet →│  CDN / WAF   │
            └──────┬───────┘
      ┌────────────┼───────────────┐
      ▼                            ▼
┌───────────┐              ┌──────────────┐
│ Frontend  │  (Vercel /   │  Backend API │  (containers behind an
│ Next.js   │   static CDN)│  FastAPI     │   autoscaling load balancer)
└───────────┘              └──────┬───────┘
                                  │
              ┌───────────────────┼────────────────────┐
              ▼                   ▼                     ▼
        ┌──────────┐       ┌────────────┐        ┌────────────┐
        │ Postgres │       │   Redis    │        │ Celery     │
        │ (managed)│       │ (managed)  │        │ workers    │
        └──────────┘       └────────────┘        └────────────┘
                                                  (GPU pool for deep training)
```

- **Frontend**: any static/SSR host (Vercel, Netlify, S3+CloudFront, or a
  container). Set `NEXT_PUBLIC_API_URL` to the public API URL at build time.
- **Backend**: container image (the provided `backend/Dockerfile`) on ECS/Fargate,
  Cloud Run, Fly.io, Kubernetes, or a VM. Stateless — scale horizontally.
- **Database**: managed Postgres (RDS / Cloud SQL / Neon / Supabase).
- **Cache/broker**: managed Redis (ElastiCache / Upstash / Memorystore).
- **Workers**: Celery worker pool for dataset generation & batch training; attach
  GPU nodes for the deep model zoo.

---

## 2. Building & running the backend image

```bash
docker build -t adt-backend:1.0.0 ./backend
docker run -p 8000:8000 \
  -e ADT_DATABASE_URL="postgresql+psycopg2://user:pass@db:5432/adt" \
  -e ADT_REDIS_URL="redis://redis:6379/0" \
  -e ADT_JWT_SECRET="$(openssl rand -hex 32)" \
  -e ADT_CORS_ORIGINS="https://app.yourdomain.com" \
  adt-backend:1.0.0
```

For Postgres, add `psycopg2-binary` to the image (uncomment in the Dockerfile or
`requirements.txt`). To bake the full model zoo into the image, uncomment the
`requirements-optional.txt` install line in `backend/Dockerfile`.

### Production server command

The image already runs Uvicorn. For heavier concurrency use Gunicorn with Uvicorn
workers:

```bash
gunicorn app.main:app -k uvicorn.workers.UvicornWorker \
  --workers 4 --bind 0.0.0.0:8000 --timeout 120
```

Rule of thumb: `workers = 2 × vCPU + 1`. Keep training off the request path (use
Celery) so API workers stay responsive.

---

## 3. Scaling

| Concern | Strategy |
|---|---|
| **API throughput** | Stateless API → horizontal autoscaling behind a load balancer. Warm-train runs per-process at startup; use a shared model artifact store to avoid re-training every replica. |
| **Heavy training** | Offload to Celery workers (`app.worker.celery_app`) via Redis. Scale the worker pool independently; use GPU nodes for deep models. |
| **Live streaming** | WebSocket (`/ws/stream`) is lightweight; use sticky sessions or a WS-aware LB. Redis pub/sub can fan out real device streams to many clients. |
| **Model artifacts** | Persist `ADT_MODEL_DIR` to a shared volume or object store (S3/GCS) so replicas load the same registered models. |
| **Database** | Managed Postgres with read replicas; the schema is small and index-friendly. |

---

## 4. Security hardening (production checklist)

- [ ] Set a strong `ADT_JWT_SECRET` (32+ random bytes); rotate periodically.
- [ ] Restrict `ADT_CORS_ORIGINS` to your exact frontend origin(s) — remove the `*`.
- [ ] Terminate TLS at the proxy/LB; force HTTPS; enable HSTS.
- [ ] Set `ADT_DEBUG=false`; disable `/docs` publicly if the API is internal.
- [ ] Put the API behind a WAF / rate limiter; enable bot protection on public forms.
- [ ] Run containers as non-root, read-only filesystem where possible, drop caps.
- [ ] Store secrets in a manager (AWS Secrets Manager / Vault), never in images.
- [ ] Enforce roles (`admin`/`engineer`/`viewer`) on write endpoints; audit-log all mutations (already recorded in `audit_logs`).
- [ ] Scan images (Trivy/Grype) and pin base image digests in CI.
- [ ] Back up Postgres and the artifact store; test restores.

---

## 5. Observability

- **Health**: `GET /api/v1/health` — liveness/readiness (`model_ready`, `torch`).
  The Dockerfile already defines a `HEALTHCHECK`.
- **Logs**: structured stdout logging (`app.core.logging`) — ship to your log stack
  (Loki/CloudWatch/ELK).
- **Metrics**: add Prometheus middleware (e.g. `prometheus-fastapi-instrumentator`)
  to expose `/metrics` for request rate/latency; scrape training durations from
  worker logs.
- **Tracing**: OpenTelemetry FastAPI instrumentation for distributed traces across
  API → worker → DB.
- **Audit**: `GET /api/v1/audit` surfaces the immutable action log for compliance.

---

## 6. CI/CD outline

```yaml
# .github/workflows/ci.yml (sketch)
jobs:
  backend:
    steps:
      - run: pip install -r backend/requirements.txt pytest
      - run: cd backend && pytest -q            # gate merges on the test suite
      - run: docker build -t adt-backend ./backend
  frontend:
    steps:
      - run: cd frontend && npm ci && npm run build
      - run: docker build -t adt-frontend ./frontend
  deploy:
    needs: [backend, frontend]
    steps:
      - run: # push images to your registry, then roll out (ECS/K8s/Cloud Run)
```

Use preview environments per pull request for the frontend, and blue/green or
rolling releases for the backend to keep the <10s demo path always available.

---

## 7. Edge deployment (factory floor)

For latency-critical or air-gapped sites:

- Export the trained classifier to **ONNX** (`POST /models/export/quick?fmt=onnx`)
  and run it with ONNX Runtime on an edge gateway or industrial PC.
- The physics twin and feature extraction are pure NumPy/SciPy — they run on
  modest hardware and even on ARM.
- Deep models export to **TorchScript** for embedded inference.
- Roadmap: TinyML export for on-MCU inference and federated learning across sites
  (see [`ROADMAP.md`](ROADMAP.md)).
