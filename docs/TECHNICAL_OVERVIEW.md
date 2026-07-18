# TECHNICAL_OVERVIEW.md — Adversarial Digital Twin

## Executive Technical Documentation

*Audience: technical judges, CTOs, and reviewing engineers. This document describes the system architecture, the physics models underpinning synthetic data generation, the ML training pipeline, the sim-to-real methodology, and the platform engineering (security, multi-tenancy, scalability, API surface).*

---

## 1. System Architecture

The platform is a layered system: a Next.js dashboard talks to a FastAPI gateway over REST and WebSocket; the gateway fronts a set of core services (auth, projects, versioning, audit) and dispatches simulation/training work to a Celery/Redis worker pool; workers run the physics twin, the synthetic data generator, and the PyTorch training engine; results, artifacts, and datasets are persisted to Postgres (metadata) and object storage (large binary artifacts), and trained models are exported to ONNX/TorchScript/SavedModel for downstream edge or production deployment.

```mermaid
flowchart TB
    subgraph Client["Frontend — Next.js 14 + React Three Fiber"]
        DASH["Dashboard"]
        DEMO["Jury Demo Mode"]
        TWIN3D["Live 3D Twin Viewer\n(react-three-fiber)"]
        DSETS["Datasets UI"]
        TRAIN["Training UI"]
        MODELS["Models UI"]
        INFER["Inference UI"]
    end

    subgraph Gateway["API Gateway — FastAPI"]
        REST["REST API /api/v1/*"]
        WS["WebSocket /ws/*"]
        AUTHMW["Auth / RBAC middleware"]
    end

    subgraph Core["Core Services"]
        AUTH["Auth Service\n(JWT / OAuth2 / SSO)"]
        PROJ["Project & Factory Mgmt"]
        VER["Dataset / Model / Experiment\nVersioning"]
        AUDIT["Audit Log Service"]
    end

    subgraph Async["Async Compute — Celery + Redis"]
        QUEUE[["Redis Broker / Result Backend"]]
        WSIM["Simulation Workers\n(CPU pool)"]
        WTRAIN["Training Workers\n(GPU pool)"]
        WVAL["Validation Workers"]
    end

    subgraph AILayers["4 AI Layers"]
        TWIN["1. Digital Twin\nSimulation Engine"]
        GEN["2. Synthetic Data\nGenerator"]
        ENGINE["3. AI Training\nEngine (Model Zoo)"]
        REAL["4. Real Machine\nValidation"]
    end

    subgraph Storage["Persistence"]
        PG[("PostgreSQL\nmetadata, users, orgs,\nexperiments, audit log")]
        OBJ[("Object Storage\ndatasets, model artifacts,\nspectrograms")]
    end

    subgraph Export["Model Export"]
        ONNX["ONNX"]
        TS["TorchScript"]
        SM["SavedModel"]
        EDGE["Edge / TinyML"]
    end

    Client --> REST
    Client <--> WS
    REST --> AUTHMW --> AUTH
    AUTHMW --> PROJ
    AUTHMW --> VER
    AUTHMW --> AUDIT
    REST --> QUEUE
    WS --> QUEUE
    QUEUE --> WSIM --> TWIN --> GEN
    QUEUE --> WTRAIN --> ENGINE
    QUEUE --> WVAL --> REAL
    GEN --> ENGINE
    REAL --> ENGINE
    ENGINE --> Export
    PROJ --> PG
    VER --> PG
    VER --> OBJ
    AUDIT --> PG
    GEN --> OBJ
    ENGINE --> OBJ
    WSIM -.progress.-> WS
    WTRAIN -.progress.-> WS
```

**Backend module layout** (`backend/app/`): `twin/` (physics simulation engine), `datagen/` (synthetic dataset generation & domain randomization), `features/` (FFT/spectrogram/wavelet/MFCC/envelope feature extraction), `ml/` (model zoo, training, evaluation), `api/routes/` (FastAPI route handlers), `core/` (auth, config, RBAC), `services/` (project/factory/versioning/audit orchestration), `db/` (ORM models, migrations), `schemas/` (Pydantic request/response contracts).

**Frontend module layout** (`frontend/app/`): `dashboard/`, `datasets/`, `training/`, `models/`, `inference/`, `demo/` — a Next.js 14 App Router application using React 18, Zustand for state, Recharts for training curves and spectral plots, Framer Motion for the "futuristic" interaction layer, and `@react-three/fiber` + `three` for the live 3D digital-twin visualization.

---

## 2. The 4 AI Layers

### 2.1 Layer 1 — Digital Twin Simulation Engine

Physics-based, parameterized models of rotating machinery (motor, pump, fan, gearbox, compressor at launch). Each twin is instantiated from nameplate/geometry data (shaft speed, bearing geometry, gear tooth counts, impeller vane count, coupling type) and produces a time-domain mechanical response under a configurable operating envelope (speed, load, ambient temperature). Fault modes are injected as additive or multiplicative modifications to the governing equations of motion (see §3) — not as post-hoc noise dressed up to look like a fault, but as physically-grounded forcing functions and system-parameter changes.

### 2.2 Layer 2 — Synthetic Data Generator

Consumes the twin's mechanical response and produces **multi-modal sensor-realistic signals**: vibration (accelerometer-equivalent, tri-axial), acoustic (microphone-equivalent, incorporating airborne transfer function), and temperature (slow-dynamics thermal channel, relevant for lubrication degradation and bearing overheating). Domain randomization is applied at generation time across sensor transfer function, mounting resonance, sampling jitter, quantization noise, and gain drift, so that no single "clean" synthetic signal distribution is overfit — see §6 for how this connects to sim-to-real transfer. Every generated sample carries ground-truth metadata (failure mode, severity, speed, load, machine geometry) as its label — this is the central advantage over any real-world labeling process: the label is exact and free.

### 2.3 Layer 3 — AI Training Engine (Model Zoo)

Trains and benchmarks the model zoo (§7) against the synthetic dataset (and, in hybrid mode, blended with real data from Layer 4). Tracks every run as a versioned experiment (hyperparameters, dataset version, metrics, artifacts). Supports both supervised fault-classification objectives (which of the 10 modes, what severity) and unsupervised anomaly-detection objectives (AutoEncoder reconstruction error, Isolation Forest, One-Class SVM) for the "detect that something is wrong before you can name it" use case. Also hosts the **adversarial curriculum loop**: after an initial training pass, the twin is queried to generate the parameter regions where the current model's confidence is lowest or its predictions are wrong, and those hard cases are added back into the next training round (adversarial/hard-negative mining — see `PITCH.md` §5 for the conceptual framing).

### 2.4 Layer 4 — Real Machine Validation

Ingests public benchmark datasets — **CWRU** (Case Western Reserve University bearing dataset), **Paderborn** (Paderborn University bearing dataset with both artificially damaged and accelerated-lifetime real damage), **IMS** (NASA/University of Cincinnati IMS bearing run-to-failure dataset), and **MIMII** (Malfunctioning Industrial Machine Investigation and Inspection sound dataset) — as held-out or fine-tuning data. Runs three training strategies side by side and reports comparative metrics: **synthetic-only**, **real-only**, and **hybrid** (synthetic pretraining + real fine-tuning, or blended-batch training). This is the layer that turns "trust us, the physics is right" into a measured, reproducible comparison a technical judge or customer engineer can inspect directly.

---

## 3. Physics Model Summary

All models below use standard rotating-machinery diagnostics notation. `fr` denotes shaft rotational frequency in Hz (`fr = RPM / 60`); `ω = 2π·fr` is angular velocity in rad/s.

### 3.1 Rotor imbalance

Modeled via the classical Jeffcott/Laval rotor equation of motion, where an unbalance mass `m` at eccentricity `e` from the rotational axis produces a synchronous rotating force:

```
m_r · x'' + c · x' + k · x = m · e · ω² · cos(ωt)
```

- `m_r` — effective rotor mass, `c` — damping coefficient, `k` — shaft/bearing stiffness
- `m·e` — unbalance magnitude (mass × eccentricity, the standard "unbalance" quantity in gram-mm)

**Diagnostic signature**: a dominant vibration peak at **1× running speed** (`fr`), amplitude scaling with `ω²` (i.e., with the square of speed) and with unbalance magnitude — the textbook fingerprint used to distinguish imbalance from other 1×-dominant faults like bent shaft.

### 3.2 Shaft misalignment (parallel and angular)

Coupling reaction forces under misalignment are modeled as a harmonic series driven by parallel offset `δ` and angular misalignment `θ`:

```
F(t) = F₁·cos(ωt + φ₁) + F₂·cos(2ωt + φ₂) + F₃·cos(3ωt + φ₃)
```

with `F₁, F₂, F₃` scaling with `δ` and `θ` (their relative weighting differentiates parallel-dominant from angular-dominant misalignment).

**Diagnostic signature**: strong **1× and 2×** running-speed components (angular misalignment tends to elevate 2× relative to imbalance-only cases), often with a measurable **3×** component and characteristic axial-vibration elevation not present in pure imbalance.

### 3.3 Bearing fault frequencies (BPFO / BPFI / BSF / FTF)

Standard rolling-element bearing kinematic formulas, parameterized by bearing geometry:

- `n` — number of rolling elements
- `fr` — shaft rotational frequency (Hz)
- `d` — rolling element diameter
- `D` — pitch diameter
- `φ` — contact angle

```
BPFO = (n/2) · fr · (1 − (d/D)·cos φ)        Ball Pass Frequency, Outer race
BPFI = (n/2) · fr · (1 + (d/D)·cos φ)        Ball Pass Frequency, Inner race
BSF  = (D/(2d)) · fr · [1 − (d/D)²·cos² φ]   Ball Spin Frequency
FTF  = (fr/2) · (1 − (d/D)·cos φ)            Fundamental Train Frequency (cage speed)
```

Each defect location (outer race, inner race, rolling element, cage) is injected into the twin as a **periodic impulsive forcing function** at its corresponding frequency, not as an arbitrary spectral peak — this is what makes the synthetic signature diagnostically correct and distinguishable from, e.g., gear-mesh sidebands that happen to land nearby.

### 3.4 Gear mesh frequency and sidebands

```
GMF = fr · Z
```

where `Z` is the number of teeth on the gear/pinion under analysis. A healthy gear pair shows energy concentrated at `GMF` and its harmonics. A **broken or cracked tooth** is modeled as a once-per-revolution amplitude/phase modulation of the mesh-frequency carrier, producing **sidebands at `GMF ± k·fr`** — the spacing of sidebands (at multiples of shaft speed, not an arbitrary offset) is the physically correct diagnostic marker the twin reproduces.

### 3.5 SDOF impulse response — bearing resonance modulation

Bearing defects don't just add energy at BPFO/BPFI/BSF directly — they excite a high-frequency **structural resonance** of the bearing/housing assembly, which then gets amplitude-modulated by the low-frequency defect repetition rate. This is modeled as a single-degree-of-freedom (SDOF) system driven by a train of impulses:

```
m·x'' + c·x' + k·x = f(t),      f(t) = Σₖ Aₖ · δ(t − k/f_d − jitter_k)
```

where `f_d` is the defect frequency (BPFO, BPFI, or BSF), `Aₖ` is impulse amplitude (encoding severity and load), and `jitter_k` models the small random slip that real rolling elements exhibit (bearings don't repeat with perfect periodicity — this jitter is itself a domain-randomization parameter).

The SDOF impulse response between impulses is the standard underdamped free-vibration solution:

```
x(t) = (A / (m·ω_d)) · e^(−ζ·ω_n·t) · sin(ω_d·t)
```

with `ω_n = √(k/m)` the natural frequency, `ζ` the damping ratio, and `ω_d = ω_n√(1−ζ²)` the damped natural frequency. Convolving the impulse train with this response produces the classic **amplitude-modulated high-frequency resonance** signature — this is precisely the physical basis for **envelope analysis / Hilbert-transform demodulation** in the feature pipeline (§4), which recovers the defect frequency by demodulating the resonance carrier.

### 3.6 Cavitation (broadband model)

Cavitation in pumps is modeled as **broadband random excitation** (approximately 200 Hz–20 kHz), generated as filtered white noise shaped by a bandpass/resonance filter representing bubble-collapse dynamics, with an intensity term driven by the Net Positive Suction Head (NPSH) margin:

```
Intensity ∝ max(0, NPSHr − NPSHa)
```

where `NPSHr` is required NPSH (a pump-design property) and `NPSHa` is available NPSH (an operating-condition property) — cavitation onset and severity increase as available NPSH falls below required NPSH. The broadband noise floor is additionally modulated at the **blade-pass frequency**:

```
BPF = fr · (number of impeller vanes)
```

giving cavitation its characteristic "broadband hiss with blade-pass-periodic structure," distinguishing it spectrally from bearing or gear faults.

### 3.7 Other modeled fault modes (summary)

| Fault mode | Modeling approach | Diagnostic signature |
|---|---|---|
| **Looseness** | Nonlinear/clipped stiffness term (asymmetric clearance) added to the base rotor equation | Harmonics at multiples of 1× (1×, 2×, 3×, 4×…), sometimes with 0.5× sub-harmonic content and waveform truncation |
| **Bent shaft** | Static + dynamic eccentricity term similar in form to misalignment but with distinct axial-vs-radial phase relationship | Strong 1× and 2×, dominant **axial** vibration component distinguishing it from pure imbalance |
| **Lubrication degradation** | Time-varying increase in the damping/friction coefficient `c(t)` plus a slow thermal-channel drift | Broadband high-frequency energy rise (early resembles incipient bearing wear) + rising RMS/kurtosis trend + temperature-channel drift |
| **Rotor rub** | Intermittent nonlinear contact force term (piecewise stiffness engaged only past a clearance threshold) | Broadband, high-harmonic, chaotic/nonlinear spectral content; can show reverse-precession behavior in orbit analysis |
| **Electrical imbalance (motor)** | Sideband forcing term around line frequency and slip frequency | Sidebands at `f_line ± k·f_slip`, plus elevated **2×line-frequency** vibration component |

---

## 4. Feature Engineering Pipeline

```mermaid
flowchart LR
    RAW["Raw multi-modal signal\n(vibration / acoustic / temp)"] --> PRE["Preprocessing\nresample, DC removal,\nanti-alias filter"]
    PRE --> TD["Time-domain features\nRMS, kurtosis, crest factor,\nskewness, peak-to-peak"]
    PRE --> FD["Frequency-domain features\nFFT, order tracking, PSD"]
    PRE --> TF["Time-frequency features\nSTFT spectrogram,\nwavelet packet decomposition"]
    PRE --> ENV["Envelope analysis\nHilbert-transform demodulation\n(bearing resonance recovery)"]
    PRE --> MFCC["MFCC\n(acoustic-domain features,\napplied to vibration + audio)"]
    TD --> STORE[("Feature Store")]
    FD --> STORE
    TF --> STORE
    ENV --> STORE
    MFCC --> STORE
    STORE --> LABEL["Attach ground-truth label\n(fault mode, severity,\nspeed, load) from twin metadata"]
    LABEL --> SPLIT["Train / Val / Test split\ntagged by domain-randomization\nseed for leakage control"]
```

Every feature-extraction stage is applied identically to synthetic and real signals, so that model inputs are distribution-comparable regardless of source — this consistency is what makes the synthetic-vs-real-vs-hybrid comparison in Layer 4 meaningful rather than an apples-to-oranges artifact of different preprocessing.

---

## 5. Sim-to-Real Domain Gap and How It's Addressed

No physics twin perfectly matches a real machine — sensor mounting varies, bearing wear is never perfectly textbook, and real-world noise floors differ site to site. The platform treats this gap as a first-class engineering problem, not an afterthought:

1. **Domain randomization at generation time.** Rather than emitting one "canonical" synthetic signal per fault condition, the generator samples widely across sensor transfer function, mounting resonance, sampling jitter, quantization noise, gain drift, and bearing-slip jitter — so that any single real machine's actual response is likely to fall *inside* the training distribution rather than at its edge.
2. **Adversarial domain adaptation.** A domain-discriminator network (DANN-style) is trained to distinguish synthetic from real feature distributions; the generator's randomization parameters and, optionally, a learned feature-alignment layer in the classifier are pushed adversarially to shrink that distinguishability — directly reducing the practical sim-to-real accuracy gap rather than just hoping domain randomization alone is enough.
3. **Hybrid training as the default recommended strategy.** Rather than choosing between synthetic-only (fast, but with residual gap) or real-only (accurate, but data-starved), hybrid training pretrains on the large synthetic corpus and fine-tunes on whatever limited real data is available — capturing most of the value of both. Layer 4 exists specifically to measure, per customer and per machine class, where hybrid training lands relative to the real-only ceiling and the synthetic-only floor, and this comparison is reported transparently rather than asserted.
4. **Physics-informed residual correction (PINNs, roadmap).** For persistent gaps traceable to a twin's physics assumptions not matching an unusual real machine, the roadmap (`ROADMAP.md`) adds a physics-informed neural network layer that learns a correction term on top of the analytic model from limited real data, rather than discarding the physics prior entirely.

This is deliberately framed as a **measured, ongoing validation practice**, not a one-time claim — any specific accuracy-gap number quoted in sales or pitch material should be sourced from the current benchmark report (Layer 4 output), not treated as a fixed platform property.

---

## 6. Model Zoo

| Model | Category | Primary use case |
|---|---|---|
| **RandomForest** | Classical ML, supervised | Fast, interpretable baseline fault classification on engineered features |
| **XGBoost** | Gradient-boosted trees, supervised | High-accuracy tabular-feature classification, strong default choice |
| **LightGBM** | Gradient-boosted trees, supervised | Faster training at scale, large feature sets |
| **1D-CNN** | Deep learning, supervised | Learns fault signatures directly from raw/lightly-processed waveform |
| **LSTM** | Deep learning (recurrent), supervised | Captures temporal progression (e.g., severity ramping over time) |
| **Transformer** | Deep learning (attention-based), supervised | Long-range temporal dependencies, strong on multi-fault/compound signatures |
| **Temporal CNN (TCN)** | Deep learning (dilated convolution), supervised | Efficient long-sequence modeling, competitive with LSTM at lower cost |
| **AutoEncoder** | Deep learning, unsupervised | Anomaly detection via reconstruction error — flags "something's wrong" pre-labeling |
| **Isolation Forest** | Classical ML, unsupervised | Fast, scalable anomaly/outlier detection baseline |
| **One-Class SVM** | Classical ML, unsupervised | Boundary-based novelty detection, effective on lower-dimensional feature sets |
| **CNN (2D)** | Deep learning, supervised | Image-style classification on spectrogram/scalogram representations |

All models share a common experiment-tracking contract (versioned dataset input, hyperparameters, metrics, artifact output) so that head-to-head comparison across the entire zoo — including synthetic-only vs. real-only vs. hybrid variants — is a first-class dashboard view, not a manual analysis exercise.

---

## 7. Data, Experiment, and Model Versioning

- **Dataset versioning**: every synthetic-data generation run (twin config + domain-randomization seed + failure-mode/severity distribution) and every ingested real dataset snapshot is content-addressed and versioned; training runs reference an immutable dataset version, so results are always reproducible.
- **Experiment tracking**: each training run records model type, hyperparameters, dataset version(s) used (including synthetic/real/hybrid mixture ratio), metrics (accuracy, F1, confusion matrix, ROC-AUC for supervised; reconstruction error distributions for unsupervised), and artifact links.
- **Model versioning & registry**: trained models are versioned with lineage back to the experiment and dataset versions that produced them; promotion (e.g., staging → production) is an explicit, audited action, not an implicit overwrite.
- **Audit log**: every mutating action (dataset generation, training run, model export, role/permission change, factory/project creation) is written to an append-only audit log, scoped per tenant, to support both internal governance and customer compliance requirements.

---

## 8. Security & Multi-Tenancy Model

- **Tenant isolation**: every resource (factory, machine, dataset, model, experiment) is scoped by `org_id`/`factory_id`; enterprise/on-prem deployments can additionally use schema-per-tenant isolation.
- **AuthN/AuthZ**: JWT/OAuth2-based session auth for SaaS tiers; SAML/OIDC SSO for Enterprise; role-based access control with roles such as Owner, Admin, Engineer, Viewer, and Auditor, enforced at the API-gateway middleware layer before requests reach core services.
- **Encryption**: TLS 1.3 in transit; AES-256 at rest for object storage and database volumes; secrets held in a dedicated secrets manager/vault, never in application config or source.
- **Auditability**: immutable, append-only audit log (per §7) supports SOC2-style control evidence and customer-side compliance review.
- **Model artifact integrity**: exported model artifacts (ONNX/TorchScript/SavedModel) are checksummed and carry provenance metadata (dataset version, training experiment ID) so a deployed model's lineage is always verifiable.
- **Deployment flexibility for data-sensitive customers**: on-prem and edge deployment options mean regulated or air-gapped customers never need to send raw sensor data to a shared cloud environment at all; the federated-learning roadmap item extends this to cross-factory model improvement without raw-data egress.

---

## 9. Scalability

- **Async compute via Celery + Redis**: simulation and training are dispatched as background jobs through a Redis-backed Celery broker, decoupling the API request/response path from potentially long-running physics simulation or GPU training work.
- **Worker pool segmentation**: CPU-bound simulation workers (physics twin, feature extraction) and GPU-bound training workers (deep-learning model zoo members) are scaled independently, so a spike in simulation demand doesn't starve training throughput or vice versa.
- **Horizontal scaling**: both API gateway instances and worker pools are designed to scale horizontally behind a load balancer/orchestrator (e.g., Kubernetes), with autoscaling policies driven by queue depth.
- **Live progress via WebSocket + pub/sub**: long-running jobs (simulation batches, model training epochs) stream progress to the frontend over WebSocket, backed by Redis pub/sub, so the dashboard shows live training curves rather than polling.
- **Jury Demo fast path**: the <10-second demo mode uses a pre-warmed worker + a deliberately small, pre-cached seed configuration so the full simulate → featurize → train → classify pipeline executes live (not a canned recording) within the time budget — see `DEMO_SCRIPT.md` for the exact mechanism and fallback plan.
- **Storage scaling**: Postgres handles metadata/relational state (with read-replica scaling for reporting-heavy workloads); object storage (S3-compatible) handles large binary artifacts (raw signal batches, spectrogram images, model checkpoints) with lifecycle policies to control cost at scale.

---

## 10. API Surface Summary

| Endpoint (representative) | Method | Purpose |
|---|---|---|
| `/api/v1/auth/*` | POST | Login, token refresh, SSO callback |
| `/api/v1/orgs`, `/api/v1/factories` | GET/POST | Multi-factory organization management |
| `/api/v1/projects` | GET/POST | Project-scoped grouping of datasets/models/experiments |
| `/api/v1/machines` | GET/POST | Machine (asset) registration with geometry/nameplate parameters |
| `/api/v1/twin/simulate` | POST | Trigger a physics-twin simulation run (machine config + fault mode + severity + operating envelope) |
| `/api/v1/datasets` | GET/POST | List/create synthetic or ingested-real datasets |
| `/api/v1/datasets/{id}/versions` | GET | Dataset version history / lineage |
| `/api/v1/training/jobs` | GET/POST | Launch and monitor model-zoo training jobs |
| `/api/v1/models` | GET | Model registry listing with lineage metadata |
| `/api/v1/models/{id}/export` | POST | Export to ONNX / TorchScript / SavedModel |
| `/api/v1/validation/real-datasets` | GET/POST | Manage CWRU/Paderborn/IMS/MIMII validation runs and synthetic-vs-real-vs-hybrid comparisons |
| `/api/v1/experiments` | GET | Experiment tracking history and metrics |
| `/api/v1/audit-logs` | GET | Query the tenant-scoped audit trail |
| `/ws/training/{job_id}` | WS | Live training-progress stream |
| `/ws/demo` | WS | Jury Demo live pipeline stream |

All endpoints are versioned under `/api/v1/` to allow non-breaking evolution, and every mutating call passes through the auth/RBAC middleware and is recorded to the audit log per the model described in §8.
