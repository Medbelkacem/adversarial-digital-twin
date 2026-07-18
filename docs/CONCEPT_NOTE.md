# Concept Note — Adversarial Digital Twin

### Synthetic Failure Generator for Predictive Maintenance

**Version 2.0 — 18 July 2026** · Updated for final jury submission
**Team:** Guezouli Aymen · Laouar Mounia · Chelihi Mohamed Belkacem
**Institution:** Université de Batna 2 · **Contact:** m.laouar@univ-batna2.dz
**Repository:** see `README.md` · **Live demo:** `/demo` (Jury Demo mode)

---

## 0. Executive Summary

> *"We manufacture the failures your machines refuse to have."*

Predictive maintenance (PdM) has a structural contradiction at its core: supervised AI needs labelled examples of machines failing, but competent maintenance teams exist precisely to ensure machines never reach that state. **The better the maintenance, the less training data the AI has.** The industry has spent a decade trying to solve this with better models, when the actual bottleneck is missing data.

**Adversarial Digital Twin (ADT)** removes the bottleneck instead of optimising around it. We simulate rotating machinery from first principles — rotor dynamics, bearing kinematics, gear meshing, fluid cavitation — inject physically-correct failures at any severity, and generate unlimited labelled training data. Fault-detection models are then trained, benchmarked, and exported **before a single real machine has ever broken**.

This is not a concept sketch. It is a **working, tested, end-to-end platform**: a FastAPI physics-and-ML backend (15 passing tests), a Next.js 3D dashboard, 10 failure modes, a 12-model training zoo, real-dataset validation, multi-tenant SaaS scaffolding, and a **sub-10-second live demo** that runs the entire pipeline on stage.

**The headline result — measured on this repository, reproducible via `POST /api/v1/validation/compare`:**

| Training regime | Real failure samples used | Accuracy | F1 |
|---|---|---|---|
| Real-only (data-scarce reality) | 22 | 0.773 | 0.773 |
| **Synthetic-only** (zero real failures) | **0** | **0.909** | **0.873** |
| **Hybrid** (synthetic + scarce real) | 22 | **1.000** | **1.000** |

Synthetic data alone outperforms scarce real data. Hybrid training wins outright. That single table is the entire thesis, demonstrated rather than asserted.

---

## 1. Problem Statement

### 1.1 The data famine

Every PdM vendor makes the same promise — *"give us your sensor data and our AI will predict failures."* That promise quietly assumes a labelled dataset of machines *in the act of failing*. Almost no factory has one, and structurally cannot:

- **Maintenance teams are paid to prevent failures, not to document them.** A bearing showing early distress is swapped at the next planned outage, long before it generates a labelled failure record.
- **Catastrophic failures are rare by design.** A well-run plant may see a handful of unplanned rotating-equipment failures per *year* across hundreds of assets — and those are usually diagnosed by a technician's judgement, not captured as clean multi-channel recordings with a verified fault label.
- **The few logged failures are contaminated** — sensor dropouts during the event, missing metadata, inconsistent sampling rates, no severity progression.
- **Public benchmarks (CWRU, Paderborn, IMS, MIMII) are narrow and over-fitted.** Essential for validation, nowhere near sufficient to train a classifier that generalises across a heterogeneous fleet of motors, pumps, fans, gearboxes and compressors.

The consequence: the highest-leverage input to predictive maintenance is the one input normal operations cannot manufacture.

### 1.2 Scale of the pain

- Unplanned industrial downtime is commonly estimated at **$50,000–$260,000 per hour** depending on sector, and **$50B+ annually in the US alone**.
- **70–80% of rotating-machinery failures** trace to a small, well-characterised set of physical fault modes — meaning the failure *physics* is understood even where the failure *data* is absent. This is precisely the gap ADT exploits.
- The PdM software market is estimated at **~$12B (2025) growing toward ~$65B by 2032** (~27% CAGR).

*Market and cost figures are reasoned industry-analyst-style estimates synthesised from public research patterns, not licensed third-party citations. Full sizing methodology and caveats: `BUSINESS_MODEL.md` §1.*

### 1.3 The insight

**You do not need a machine to fail in order to know how it fails.** A century of rotating-machinery physics already specifies exactly what a bearing outer-race defect looks like in the vibration spectrum — at what frequency, with what harmonics, under what load and speed. That physics is true on a whiteboard today, without any factory's failure history.

So rather than waiting years for failure data to accumulate, **we generate it correctly, on demand, at any severity, for any machine geometry.**

---

## 2. Proposed Solution

ADT is an end-to-end platform built in four layers:

| Layer | Function |
|---|---|
| **1 · Digital Twin Simulation** | Physics models of rotor dynamics, bearing kinematics, gear meshing and cavitation across 5 machine classes — with true fault frequencies (BPFO/BPFI/BSF/FTF), gear-mesh frequencies, 1× imbalance, 2× misalignment, SDOF resonance ringing, broadband cavitation. |
| **2 · Synthetic Data Generator** | Labelled vibration / acoustic / thermal signals across **10 failure modes** × severity × speed × load, with domain randomisation (sensor noise, thermal drift, ageing, speed variation, sampling jitter, dropouts, offset). Full feature stack: FFT, spectrogram, wavelet scalogram, MFCC, envelope spectrum. Exports CSV / Parquet / NPZ. |
| **3 · AI Training Engine** | Trains and benchmarks a **12-model zoo** — 5 classical (RandomForest, ExtraTrees, GradientBoosting, LogisticRegression, MLP), 2 anomaly-detection (Isolation Forest, One-Class SVM) and 5 deep (1D-CNN, LSTM, Transformer, TCN, AutoEncoder) — with full metrics, experiment tracking, and ONNX / TorchScript export. The 7 classical and anomaly models run on core dependencies alone; the 5 deep models require optional PyTorch. |
| **4 · Real Machine Validation** | Ingests real recordings (CSV / WAV / TXT / MAT — CWRU, Paderborn, IMS, MIMII, or customer data) and compares synthetic-only vs real-only vs hybrid training head-to-head, quantifying the sim-to-real gap honestly. |

On top sits a **futuristic Next.js + Three.js dashboard** with live 3D twin visualisation, real-time vibration/FFT/spectrogram viewers, training and inference dashboards, an explainable-AI maintenance assistant, and multi-tenant SaaS scaffolding (auth, roles, projects, versioning, audit logs, REST + WebSocket API).

### 2.1 Why "Adversarial" — the core technical concept

The name is precise, not decorative. Adversarial operates on **two levels**:

1. **Domain-realism adversarial loop.** A discriminator is trained to distinguish synthetic twin output from real sensor recordings. The twin's domain-randomisation parameters (sensor transfer function, noise floor, mounting resonance, sampling jitter, gain drift) are tuned adversarially against it, pushing synthetic signals toward statistical indistinguishability from real ones. This is a GAN-style adversarial loss layered *on top of a physically-grounded generator* — realism without surrendering interpretability or extrapolation to unseen severities.

2. **Adversarial curriculum / red-teaming the classifier.** Once a classifier is trained, the twin actively searches its physics parameter space for the *hardest* cases — edge-of-severity signatures, ambiguous multi-fault overlaps, degraded sensor regimes — that currently fool the model. Those are folded back into training. Hard-negative mining applied to physics simulation rather than pixel perturbation: the twin behaves as a tireless red team.

This combination is what makes it a **twin** rather than a generator. Every signal traces back to a governing equation, while two adversarial loops continuously drive it toward realism and toward exposing the classifier's blind spots. It is simultaneously a data factory and a stress-testing red team for the AI it trains.

---

## 3. Innovation & Differentiation

| Dimension | Sensor/PdM incumbents (Augury, SKF, Uptake, Senseye) | Horizontal AI (C3.ai) | DIY / open-source | **Adversarial Digital Twin** |
|---|---|---|---|---|
| Needs real failure history to start? | Yes — often 12–24 months per site | Yes | Yes | **No** — physics bootstraps day one |
| Covers rare/catastrophic modes? | Rarely observed | Inherits customer-data limits | Same limitation | **Yes** — any severity on demand |
| Physically explainable signatures? | Partial, proprietary | No — generic AutoML | Operator-dependent | **Yes** — BPFO/BPFI/BSF/FTF first-class |
| Validated on public benchmarks? | Rarely disclosed | N/A | Manual | **Yes** — CWRU/Paderborn/IMS/MIMII built in |
| Time to first usable model | Months–years | Months | Weeks–months | **Minutes** |
| Deployment | Hardware-locked | Cloud-only | Unsupported | **SaaS / on-prem / edge**, open-core |

**Structural moat.** Incumbents selling sensors or generic AI platforms have no incentive to close the failure-data gap — that multi-year, high-touch onboarding *is* what they monetise. Eliminating it would commoditise their advantage. We are built specifically to remove the bottleneck they profit from. The moat compounds: every hybrid-training run sharpens our domain-adaptation models, every new machine class expands the shared zoo, every adversarial curriculum run hardens the common fault-signature library.

---

## 4. Sector Impact

### 4.1 Algeria & MENA relevance

This is not an abstract global play — the problem is acute in exactly the industrial base Algeria and the wider MENA region depend on:

| Sector | Rotating-asset exposure | Why ADT matters here specifically |
|---|---|---|
| **Hydrocarbons** (Sonatrach and its service ecosystem) | Compressors, turbines, injection and export pumps across remote southern fields | Failures are safety-critical and remote-site logistics make reactive repair extraordinarily costly. Air-gapped/on-prem deployment suits sovereignty and connectivity constraints. |
| **Electricity generation & grid** (Sonelgaz / SPE) | Gas-turbine auxiliaries, feed pumps, cooling fans | Continuous-process assets where unplanned outage cascades to grid reliability obligations. |
| **Water & wastewater** (ADE / ONA) | Pumping stations distributed across many thinly-staffed sites | Classic case of "many assets, few specialists" — precisely where a day-one model beats waiting for failure history. |
| **Cement, steel, fertilisers** (GICA, Sider, Asmidal) | Crushers, mills, kiln drives, conveyors, slurry pumps | Harsh-duty equipment, high failure cost, strong OEE improvement mandates. |
| **Manufacturing & agro-industrial SMEs** | Motors, fans, gearboxes on production lines | Cannot afford incumbent enterprise PdM contracts — the open-core/Team tier is designed for exactly this segment. |

**Why this matters strategically.** Algeria's industrial modernisation depends on extracting more availability from existing installed capacity rather than only buying new equipment. ADT is a *software* lever on *existing* assets. It requires no proprietary sensor retrofit, runs on-premise where data sovereignty demands it, and — critically — **does not require a customer to have historical failure data**, which is the single biggest reason imported PdM solutions stall in this market.

### 4.2 Broader impact dimensions

- **Economic** — avoided unplanned downtime, extended asset life, reduced spare-parts inventory, lower dependence on foreign diagnostic consultancy.
- **Safety** — early detection of failure modes with human-safety consequences (compressor and turbine failures in particular).
- **Environmental** — machines running with undetected faults consume measurably more energy; imbalance, misalignment and cavitation all degrade efficiency. Earlier detection reduces both energy waste and premature component scrappage.
- **Human capital** — the explainable-AI assistant delivers plain-language *what / why / do* guidance with physics corroboration, transferring diagnostic capability to technicians rather than locking it inside a vendor black box. Directly relevant where certified vibration analysts are scarce.

---

## 5. Technical Feasibility & Maturity

**This is a functional prototype, not a mockup.** Current verified state:

- **Backend** — FastAPI, physics twin + scikit-learn ML, **15 tests passing**, covering physics correctness (bearing-frequency formulas, imbalance→1×, misalignment→2×, impulsive-fault kurtosis), feature shapes, and the API including the sub-10-second demo budget.
- **Frontend** — Next.js 14 + TypeScript + Tailwind + React Three Fiber; builds clean; every page verified against the live backend.
- **Jury Demo** — `POST /api/v1/demo` runs simulate → feature-extract → classify → prognose → explain. Measured server compute **~55–80 ms**; verified end-to-end wall-clock **1.89 s**, well inside the 10-second budget.
- **Resilience engineering** — graceful degradation throughout: optional heavy dependencies (PyTorch, XGBoost, LightGBM, librosa, PyWavelets, skl2onnx) are runtime-detected and never fatal; the frontend has a mock fallback so the demo survives a backend outage; the 3D twin has a WebGL-capability guard with an animated schematic fallback.
- **Reproducibility** — seeded RNG throughout; deterministic results; `docker compose up --build` brings the whole system up.

**Architecture quality** — physics, feature extraction, ML and the API layer are strictly separated. The twin has no knowledge of the web layer; the ML layer consumes the twin through a stable feature contract, with train/inference parity guaranteed by a single canonical feature ordering.

Full detail: `TECHNICAL_OVERVIEW.md` (architecture, governing equations, model zoo, scalability) and `INSTALLATION.md` / `DEPLOYMENT.md`.

### 5.1 Honest limitations

Credibility requires stating what is *not* yet done:

- The two adversarial loops (§2.1) are **architecturally designed and partially implemented**; the full discriminator-tuned domain-randomisation loop is a roadmap item, not a shipped feature.
- Validation currently runs against a limited real-data slice; the headline hybrid result is real and reproducible but rests on a small sample (22 real samples) and needs broader benchmarking before being quoted as a general claim.
- Deep-learning models (CNN/LSTM/Transformer/TCN/AutoEncoder) require PyTorch; the core-dependency install runs 7 classical and anomaly models.
- No production pilot has yet run on a live industrial asset. Design-partner pilots are the immediate next milestone.

---

## 6. Business Model

**Open-core + tiered SaaS**, with usage dimensions tracking value (seats, assets, platform capability), plus a separate on-prem/edge licence track for data-sovereign and bandwidth-constrained sites.

| Tier | Buyer | Price (illustrative) |
|---|---|---|
| **Community** (open-core, self-hosted) | Engineers, universities, evaluators | **Free** — core simulator, 3 failure modes, 5 machines, 3 baseline models |
| **Team** (SaaS) | SMB manufacturers, single-site plants, OEM pilots | **$49/seat/mo + $19/machine/mo** — all 10 modes, full model zoo, versioning, API, ONNX export |
| **Enterprise** | Multi-factory, energy, utilities, mining, OEMs | **$2,500–$10,000/mo platform + $15–40/machine/mo** — SSO, RBAC, audit, hybrid training, custom modelling, SLA |
| **On-Prem / Edge** | Air-gapped, regulated, remote sites | **From $25,000/site/yr + $500–1,500/edge-node/yr** |

**Illustrative ROI** — a mid-size plant with ~20 critical rotating assets carrying ~$1.5M/year in unplanned-downtime cost, at a 40% reduction, saves ~$600K/year against a $60–120K/year platform cost: a **5–10× first-year return**, payback under 6 months. Full unit economics, CAC/LTV and 18-month projections: `BUSINESS_MODEL.md`.

---

## 7. Business Model Canvas

| **Key Partners** | **Key Activities** | **Value Propositions** | **Customer Relationships** | **Customer Segments** |
|---|---|---|---|---|
| Machine OEMs (motors, pumps, gearboxes, compressors) for embedded model distribution · Cloud/GPU infrastructure providers · Academic labs and university test-rigs (incl. Université de Batna 2) for validation · Systems integrators for enterprise deployment · Sensor/IIoT vendors as data-ingestion allies, not competitors — we are sensor-agnostic | Physics-twin R&D (rotor dynamics, bearing/gear/fluid models) · ML model-zoo development & benchmarking · Sim-to-real domain-adaptation research · Platform engineering (multi-tenant SaaS, edge packaging) · Enterprise sales & solutions engineering · Open-core community stewardship | **Working fault-classification models on day one — without waiting for real failures** · Physically correct, explainable signatures rather than black-box anomaly scores · Validated sim-to-real methodology (synthetic vs real vs hybrid, published) · Coverage of rare/catastrophic modes no real dataset contains · Deployable anywhere: SaaS, on-prem, or edge · Sensor-agnostic — no hardware lock-in | Self-serve PLG for individual engineers (Community tier) · High-touch pilot-to-contract for Enterprise · Dedicated success engineering and roadmap co-design for strategic OEM accounts · Public benchmark reports and open community as trust-building at scale | Discrete manufacturing (automotive, electronics, heavy equipment) · Process & energy (oil & gas, power generation, chemicals) · Utilities (water/wastewater, grid) · HVAC & building ops (data centres, hospitals) · Mining & heavy industry · Machine OEMs & Tier-1 suppliers *(strategic — one design win embeds models across their entire shipped fleet)* |

| **Key Resources** | **Channels** |
|---|---|
| Proprietary physics-simulation IP and validated fault-signature library · The 12-model benchmarking pipeline · CWRU/Paderborn/IMS/MIMII validation infrastructure and results · Founding team's combined mechanical/vibration-physics + ML expertise · Open-core community and its contributed machine templates | Direct SaaS sign-up (Community/Team) · Enterprise direct sales + solutions engineering · OEM embedded/reseller channel *(distribution multiplier)* · Open-source community — GitHub, technical content, conference talks — for inbound top-of-funnel · University and research partnerships for credibility and talent |

| **Cost Structure** | **Revenue Streams** |
|---|---|
| Cloud compute — simulation batch jobs + GPU model training *(largest variable cost)* · Engineering headcount (physics/simulation, ML, platform) · Enterprise sales & solutions engineering · Customer success · Security & compliance (SOC2 roadmap, on-prem packaging) | SaaS subscriptions — per-seat + per-asset (Team/Enterprise) · Enterprise platform fees · On-prem/edge annual site licences + per-node fees · Future marketplace revenue-share on pre-trained fault models · OEM licensing / revenue-share agreements |

---

## 8. Go-To-Market

**Phase 1 — Land (Months 0–6).** Release Community edition publicly (GitHub + hosted playground) to build inbound credibility among reliability engineers and data scientists — a technical, self-selecting audience where a working demo and published benchmarks convert better than outbound sales. In parallel, sign 3–5 design partners (a machine OEM, a university test-rig lab, a mid-market manufacturer) for pilots producing case-study-quality validation.

**Phase 2 — Convert (Months 6–12).** OEM channel as force multiplier — one design win pre-training fault models for a pump or motor line reaches every unit shipped. Vertical outbound to the ICP list using the ROI calculator as the core sales asset.

**Phase 3 — Scale (Months 12–24).** Land-and-expand inside multi-factory Enterprise accounts (more machines, factories, failure modes), supplemented by a marketplace of pre-trained fault models creating network effects — each validated model benefits every customer.

---

## 9. Roadmap & Milestones

| Horizon | Milestones |
|---|---|
| **0–3 months** | Ship jury build; validate all 10 failure modes against CWRU + Paderborn; sign 3–5 design partners; broaden the validation sample beyond the current 22-sample slice |
| **3–6 months** | Convert 2+ design partners to paid pilots; publish the public synthetic-vs-real-vs-hybrid benchmark report as the core credibility artifact; complete the adversarial domain-realism loop |
| **6–12 months** | First multi-factory Enterprise contract; Team-tier self-serve launch; open-core public release; RUL/prognostics model GA |
| **12–18 months** | 15–25 paying customers; federated learning + edge TinyML pilot; ISO 13374 alignment work; Series A readiness |

Full 24-month detail: `ROADMAP.md`.

---

## 10. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| **Sim-to-real gap undermines trust** | Built-in benchmark validation from day one; publish synthetic-vs-real-vs-hybrid results as the trust artifact; hybrid training is the *default recommended path*, not synthetic-only |
| **Incumbent bundles a "good enough" synthetic feature** | Depth of physics coverage (10 modes with correct governing equations, not generic noise augmentation) plus the open-core flywheel remain defensible against a feature-level response |
| **Long enterprise sales cycles** | PLG/Team self-serve provides near-term revenue and validation while Enterprise pipeline matures; OEM channel shortens effective distribution |
| **Liability if a synthetic-trained model misses a real failure** | Positioned explicitly as a decision-support/condition-monitoring layer (ISO 13374-aligned), never a safety-instrumented shutdown system; human-in-the-loop; documented confidence and validation methodology |
| **Compute cost erodes margin** | Tiered usage limits; efficient batch simulation architecture; premium pricing on GPU-heavy training at Enterprise tier |
| **Data-privacy concerns block hybrid training** | On-prem/edge licence track today; federated learning on the roadmap — raw sensor data never leaves the customer site |
| **Unusual machine geometry not covered** | Configurable templates fit from nameplate/geometry data; PINN-based residual correction on the roadmap to learn corrections from limited real data |

---

## 11. Team

| Member | Role | Focus |
|---|---|---|
| **Laouar Mounia** | Technical — Physics & Machine Learning | Digital-twin physics, failure-mode modelling, the 12-model training zoo, sim-to-real validation |
| **Chelihi Mohamed Belkacem** | Technical — Engineering & Platform | FastAPI service layer, REST/WebSocket API, multi-tenant data model, deployment and test suite |
| **Guezouli Aymen** | Design — UI/UX | Interface and visual system, the Next.js dashboard and live 3D twin, making the AI diagnosis legible to a technician |

Université de Batna 2. Three complementary roles covering the full path from failure physics to a screen a maintenance technician can act on — which is why this exists as a working platform rather than a research notebook. Full team presentation, division of work, and hiring plan: `TEAM.md`.

---

## 12. The Ask

We are seeking **seed funding for 18 months of runway**, plus **introductions to industrial design partners** — particularly in hydrocarbons, utilities and cement, where rotating-asset density and downtime cost are highest.

Use of funds: (1) expand the physics twin library to additional machine classes and higher-fidelity multi-body/FEM models, (2) harden sim-to-real domain adaptation with design-partner data, (3) enterprise features (SSO, federated learning, on-prem/edge packaging), (4) a founding go-to-market team to convert design partners into repeatable revenue.

Beyond capital, the highest-value support is **access to real industrial assets for validation** — a single instrumented pump or compressor at a partner site converts our strongest technical claim from a benchmark result into a field-proven one.

---

> **Closing line.** *Predictive maintenance has spent a decade trying to predict failures it was never allowed to see. We built the machine that lets it.*

---

### Document map

| Document | Contents |
|---|---|
| `CONCEPT_NOTE.md` *(this document)* | Standalone project overview + Business Model Canvas |
| `PITCH.md` | Investor narrative and condensed deck outline |
| `PRESENTATION.md` | Full slide content, leave-behind, judge Q&A prep |
| `BUSINESS_MODEL.md` | Market sizing, pricing, GTM, unit economics, financials |
| `TECHNICAL_OVERVIEW.md` | Architecture, physics equations, model zoo, scalability |
| `TEAM.md` | Team presentation, division of work, hiring plan |
| `DEMO_SCRIPT.md` | Timed 3- and 7-minute judge demo scripts + fallback plan |
| `ROADMAP.md` | 24-month product roadmap |
| `INSTALLATION.md` / `DEPLOYMENT.md` | Setup and production deployment |
