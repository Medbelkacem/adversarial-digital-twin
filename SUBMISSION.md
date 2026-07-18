# Jury Submission Index — Adversarial Digital Twin

**Team:** Guezouli Aymen · Laouar Mounia · Chelihi Mohamed Belkacem
**Institution:** Université de Batna 2 · **Contact:** m.laouar@univ-batna2.dz
**Submission date:** 18 July 2026

This document maps every required deliverable to its location, so the jury can navigate the submission in one pass.

---

## Required deliverables

| # | Deliverable | Where it lives | Status |
|---|---|---|---|
| 1 | **Final pitch deck** | Canva deck (link below) · source content in [`docs/PRESENTATION.md`](docs/PRESENTATION.md) | ⬜ *paste Canva/PDF link here* |
| 2 | **Concept note + Business Model Canvas** | [`docs/CONCEPT_NOTE.md`](docs/CONCEPT_NOTE.md) — Canvas in §7 | ✅ |
| 3 | **GitHub repository** | This repository | ⬜ *paste GitHub URL after pushing* |
| 4 | **Demo** | [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) — timed 3- and 7-minute scripts + fallback plan · screenshots in [`assets/`](assets/) | ✅ live · ⬜ *recorded video* |
| 5 | **Functional prototype** | Full working system — see *Run it yourself* below | ✅ |
| 6 | **Technical documentation** | [`docs/TECHNICAL_OVERVIEW.md`](docs/TECHNICAL_OVERVIEW.md) · [`INSTALLATION.md`](docs/INSTALLATION.md) · [`DEPLOYMENT.md`](docs/DEPLOYMENT.md) · OpenAPI at `/docs` | ✅ |
| 7 | **Team presentation** | [`docs/TEAM.md`](docs/TEAM.md) | ⚠️ *placeholders to complete* |
| 8 | **Supporting documents** | [`docs/BUSINESS_MODEL.md`](docs/BUSINESS_MODEL.md) · [`docs/PITCH.md`](docs/PITCH.md) · [`docs/ROADMAP.md`](docs/ROADMAP.md) · this index | ✅ |

---

## Mapped to the jury's evaluation criteria

### 1 · Business relevance and sector impact

- **The problem is structural, not incidental.** Predictive-maintenance AI needs labelled failure data; competent maintenance exists to prevent that data from ever being created. → `CONCEPT_NOTE.md` §1
- **Quantified market.** ~$12B (2025) → ~$65B (2032) PdM software market; $50K–$260K/hour downtime cost. → `BUSINESS_MODEL.md` §1
- **Direct Algeria/MENA relevance.** Hydrocarbons, power generation, water utilities, cement and steel — all rotating-asset-heavy sectors. Software lever on *existing* assets, no sensor retrofit, on-premise capable for data sovereignty, and — decisively — **requires no historical failure data**, which is the main reason imported PdM solutions stall in this market. → `CONCEPT_NOTE.md` §4
- **Complete business model** with pricing, unit economics, GTM and Business Model Canvas. → `CONCEPT_NOTE.md` §6–8, `BUSINESS_MODEL.md`

### 2 · Technical quality and feasibility

- **Working end-to-end system**, not a mockup: physics → synthetic data → features → training → inference → explanation.
- **Physics is textbook-correct** — true fault frequencies (BPFO/BPFI/BSF/FTF), gear-mesh frequencies, 1× imbalance, 2× misalignment, SDOF resonance, broadband cavitation. Governing equations documented. → `TECHNICAL_OVERVIEW.md`
- **Tested** — 15 backend tests covering physics correctness, feature shapes and API contracts.
- **The headline result is measured and reproducible**, not asserted:

  | Training regime | Real samples | Accuracy | F1 |
  |---|---|---|---|
  | Real-only | 22 | 0.773 | 0.773 |
  | **Synthetic-only** | **0** | **0.909** | **0.873** |
  | **Hybrid** | 22 | **1.000** | **1.000** |

  Reproduce with `POST /api/v1/validation/compare`.
- **Clean architecture** — physics, features, ML and API strictly separated; train/inference parity guaranteed by a single canonical feature ordering.
- **Graceful degradation** — optional heavy dependencies (PyTorch, XGBoost, LightGBM, librosa, PyWavelets, skl2onnx) are runtime-detected and never fatal; frontend has a mock fallback; the 3D twin has a WebGL capability guard.

### 3 · Team progress and project maturity

- **Scope delivered** — 10 failure modes · 5 machine classes · 12-model zoo · multi-tenant SaaS scaffolding · REST + WebSocket API · 3D dashboard.
- **Production-shaped**, not demo-shaped — auth, roles, projects, dataset/model versioning, experiment tracking, audit logs, Docker Compose, OpenAPI.
- **Resilience engineering** — the demo survives WebGL absence, backend outage, and missing optional dependencies. These fallbacks exist because failure modes were found and fixed, which is itself evidence of process maturity.
- **Honest about gaps** — see *Known limitations* below. → also `CONCEPT_NOTE.md` §5.1

---

## Run it yourself (2 minutes)

```bash
# Backend — core dependencies only
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000          # Swagger UI at :8000/docs

# Frontend
cd frontend && npm install && npm run dev  # http://localhost:3000
```

Or the whole system at once:

```bash
docker compose up --build
```

**Without a browser:**

```bash
cd backend && . .venv/bin/activate
python ../scripts/demo.py bearing_defect 0.8    # CLI jury demo
pytest -q                                        # test suite
```

**The two-minute path for a judge:** open `http://localhost:3000/demo`, pick a fault, click. Full AI verdict — fault type, severity, confidence, remaining useful life, risk score and recommended maintenance action — renders in under two seconds.

> ⚠️ **Wait for the green "Live Backend" pill** in the top bar before demoing. On startup the backend warm-trains the fast model (roughly 10 seconds on an idle machine); the top bar shows "Warming model…" until it is ready. Clicking before then falls back to mock data.

---

## Known limitations

Stated deliberately — these are the questions a rigorous jury should ask, and we would rather answer them first:

1. **The adversarial loops are partially implemented.** The two-loop design (domain-realism discriminator + red-team curriculum) is architecturally specified and partially built; the full discriminator-tuned domain-randomisation loop is a roadmap item, not a shipped feature.
2. **The validation sample is small.** The headline hybrid result is real and reproducible, but rests on 22 real samples. It needs broader benchmarking before being generalised.
3. **No live industrial pilot yet.** All validation is against public benchmark data. Access to a real instrumented asset is our highest-value ask.
4. **Deep-learning models need PyTorch.** The core install runs 7 classical and anomaly models; the 4 deep models and the autoencoder require the optional dependency set.
5. **Cold-start timing is machine-dependent.** The <10-second demo promise holds comfortably on the *warm* path used in production — measured across runs at **1.9–4.4 s end-to-end and 55–173 ms server compute**, the variance coming from client-side chart rendering rather than inference. A genuinely cold first request, with no warm-train completed, takes roughly 9–19 seconds depending on machine load, which is why the UI gates the demo behind a readiness indicator. Warm-train itself measured 9.5 s on an idle machine.
6. **Market figures are reasoned estimates**, framed in industry-analyst style and synthesised from public research patterns — not licensed third-party citations. Methodology and caveats are stated openly in `BUSINESS_MODEL.md` §1.

---

## Document map

| Document | Contents |
|---|---|
| [`README.md`](README.md) | Project overview, quick start, API surface |
| [`docs/CONCEPT_NOTE.md`](docs/CONCEPT_NOTE.md) | **Start here** — standalone overview + Business Model Canvas |
| [`docs/TECHNICAL_OVERVIEW.md`](docs/TECHNICAL_OVERVIEW.md) | Architecture, physics equations, model zoo, scalability |
| [`docs/BUSINESS_MODEL.md`](docs/BUSINESS_MODEL.md) | Market sizing, pricing, GTM, unit economics, financials |
| [`docs/PITCH.md`](docs/PITCH.md) | Investor narrative and deck outline |
| [`docs/PRESENTATION.md`](docs/PRESENTATION.md) | Full slide content, leave-behind, judge Q&A prep |
| [`docs/TEAM.md`](docs/TEAM.md) | Team presentation, division of work, hiring plan |
| [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) | Timed 3- and 7-minute demo scripts + fallback plan |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | 24-month product roadmap |
| [`docs/INSTALLATION.md`](docs/INSTALLATION.md) · [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Setup and production deployment |

---

## Pre-submission checklist

- [ ] Complete all placeholders in [`docs/TEAM.md`](docs/TEAM.md) — roles, bios, contacts, "why this team", process, lessons learned
- [ ] Push the repository to GitHub and paste the URL into this table
- [ ] Approve and generate the Canva deck; export to PDF; paste the link here
- [ ] Record a 3-minute demo video following [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
- [ ] Rehearse the demo once on the actual presentation machine, with the backend warm
- [ ] Confirm team member name spelling and ordering as they should appear publicly
