# PITCH.md — Adversarial Digital Twin

### Synthetic Failure Generator for Predictive Maintenance

> "We manufacture the failures your machines refuse to have."

---

## 1. One-Liner

**Adversarial Digital Twin (ADT)** generates physics-accurate synthetic failure data for rotating machinery and uses it to train fault-detection AI *before* a single real machine ever breaks — turning predictive maintenance from a data-collection problem into a simulation problem.

---

## 2. The Problem

### 2.1 The industry's dirty secret: there is almost no failure data

Every predictive-maintenance (PdM) vendor pitches the same story: "feed us your sensor data, we'll predict failures with AI." The pitch quietly assumes something that is almost never true — that a factory has a labeled dataset of what its machines look like *while failing*.

They don't. And they structurally can't:

- **Maintenance teams are paid to prevent failure, not document it.** The moment a bearing shows early distress, it gets swapped during the next planned outage — long before it produces a labeled "failure" data point.
- **Catastrophic failures are rare by design.** A well-run plant might see a handful of unplanned rotating-equipment failures per *year*, across hundreds of assets. Even those are usually diagnosed after the fact by a technician's ear, not captured as clean multi-channel sensor recordings with a verified failure-mode label.
- **The failures that do get logged are contaminated.** Sensor dropouts during the actual event, missing metadata, inconsistent sampling rates, and no severity progression — the data science equivalent of a car crash test where the camera was pointed at the wall.
- **Public benchmark datasets (CWRU, Paderborn, IMS, MIMII) are small, narrow, and overfit-to.** They cover a handful of bearing/gearbox rigs at fixed speeds and loads. They are essential for validation — but they are nowhere near enough to train a fault classifier that generalizes across a real factory's heterogeneous fleet of motors, pumps, fans, gearboxes, and compressors.

The result: the single highest-leverage input to predictive maintenance — labeled failure data — is the one input the industry cannot manufacture through normal operations. Every AI-based PdM vendor either (a) waits years to accumulate enough real failures per customer, (b) ships a generic anomaly detector that flags "something changed" without saying *what* or *how urgent*, or (c) quietly hand-labels a tiny dataset and hopes it generalizes.

### 2.2 Why this is a multi-billion-dollar pain, not a niche one

- Unplanned downtime costs industrial manufacturers an estimated **$50B+ annually in the US alone**, and **hundreds of billions globally**, by industry-analyst-style estimates (synthesized from public studies by firms such as Deloitte, Senseye/Siemens, and ARC Advisory Group on unplanned downtime and OEE loss). Average unplanned downtime is frequently cited in the **$50,000–$260,000 per hour** range depending on sector (automotive, oil & gas, and heavy process industries sit at the high end).
- **70–80% of industrial rotating-machinery failures originate from a small set of well-understood physical fault modes** — bearing defects, imbalance, misalignment, gear wear, cavitation, looseness — meaning the failure *physics* is well characterized even when the failure *data* is not. This is the gap ADT exploits.
- The global predictive maintenance software market is estimated at roughly **$10–12B in 2025, growing toward $60–70B by the early 2030s** at a ~25–30% CAGR (illustrative estimate synthesized from public market-research ranges — see `BUSINESS_MODEL.md` for full sizing methodology and sources framing).
- Every one of those PdM dollars is spent trying to solve a modeling problem while starving on the training data the models actually need. That mismatch is the opportunity.

### 2.3 The insight

**You don't need to wait for a machine to fail to know how it fails.** A century of rotating-machinery physics — rotor dynamics, bearing kinematics, gear meshing theory, fluid cavitation — already tells us *exactly* what a bearing outer-race defect looks like in the vibration spectrum, at what frequency, with what harmonics, under what load and speed. That physics doesn't need your factory's failure history to be true. It's true today, on a whiteboard.

So instead of waiting for failure data to accumulate, **we generate it — correctly, on demand, at any severity, for any machine geometry — using physics-based digital twins**, and use it to train the same AI models the industry already trusts (RandomForest, XGBoost, CNNs, LSTMs, Transformers, autoencoders), before a single real failure has occurred.

---

## 3. Why Now

Three trends converged to make this possible only in the last few years:

1. **Cheap simulation compute.** High-fidelity rotor-dynamics and signal simulation that once required specialized workstations now runs in seconds on commodity cloud GPUs/CPUs — enabling us to generate thousands of labeled failure signatures per minute instead of hand-crafting a handful.
2. **Physics-informed ML has matured from research curiosity to production technique.** Domain randomization (pioneered in robotics sim-to-real transfer), physics-informed neural networks (PINNs), and adversarial domain adaptation are now well-understood enough to close the sim-to-real gap for time-series/vibration data, not just images.
3. **Industry 4.0 sensorization has created the *demand* side.** Cheap MEMS accelerometers, edge gateways, and IIoT platforms mean factories now have the *sensors* to collect real-time vibration/acoustic/thermal data — they just don't have the *labels*. The hardware wave of the last decade created millions of newly-instrumented machines with nothing intelligent to run on them. We are the missing training layer.

Nobody could have built this cheaply in 2015. Everybody needs it in 2026.

---

## 4. The Solution

**Adversarial Digital Twin** is an end-to-end platform that:

1. **Simulates** any rotating asset (motor, pump, fan, gearbox, compressor) as a physics-based digital twin, parameterized by real nameplate/geometry data.
2. **Injects failures** — 10 physically distinct failure modes (bearing defect, rotor imbalance, shaft misalignment, broken gear tooth, cavitation, looseness, bent shaft, lubrication degradation, rotor rub, electrical imbalance) — at any severity, speed, and load, with textbook-correct fault signatures (BPFO/BPFI/BSF/FTF for bearings, gear mesh frequencies, 1×/2× harmonics for imbalance/misalignment, etc.).
3. **Generates synthetic multi-modal sensor data** — vibration, acoustic, and temperature signals — plus a full feature stack (FFT, spectrogram, wavelet, MFCC, envelope analysis).
4. **Trains and benchmarks ~11 ML/DL models** (RandomForest, XGBoost, LightGBM, 1D-CNN, LSTM, Transformer, Temporal CNN, AutoEncoder, Isolation Forest, One-Class SVM, 2D-CNN) on that synthetic data.
5. **Validates against real-world public datasets** (CWRU, Paderborn, IMS, MIMII) and compares synthetic-only, real-only, and hybrid training strategies, so customers see, in numbers, how well simulation transfers to reality.
6. **Exports production-ready models** (ONNX, TorchScript, SavedModel) that plug directly into a factory's existing edge/IIoT stack.
7. Wraps all of this in a **futuristic Next.js + Three.js dashboard** with live 3D twin visualization, a FastAPI/PyTorch backend, multi-factory/multi-tenant support, roles, projects, dataset/model/experiment versioning, audit logs, and a full REST + WebSocket API — because this has to be a real enterprise product, not a research demo.

---

## 5. The "Adversarial Digital Twin" Concept, Explained

The name is precise, not marketing fluff. "Adversarial" operates on **two levels simultaneously**:

**1. Domain-realism adversarial loop.** A discriminator network is trained to distinguish *synthetic* twin output from *real* sensor recordings (from CWRU/Paderborn/IMS/MIMII and any customer-provided real data). The twin's domain-randomization parameters (sensor transfer function, noise floor, mounting resonance, sampling jitter, gain drift) are tuned adversarially against that discriminator — pushing synthetic signals to become statistically indistinguishable from real ones in feature space. This is a GAN-style adversarial loss, but layered *on top of* a physically-grounded generator rather than a black-box one — we get realism without giving up interpretability or extrapolation to unseen severities.

**2. Adversarial curriculum / red-teaming of the classifier itself.** Once a fault classifier is trained, the twin is used as an adversarial generator that actively searches its physics parameter space for the *hardest* cases — the edge-of-severity signatures, ambiguous multi-fault overlaps, and noisy sensor regimes that currently fool the model. Those hard cases get folded back into the training set, and the model is retrained. This is adversarial training / hard-negative mining applied to physics simulation instead of pixel perturbation — the twin behaves like a tireless red team that keeps trying to break the classifier until it can't.

The combination is what makes this a **twin**, not a generator: it stays physically faithful (every signal traces back to a governing equation — see `TECHNICAL_OVERVIEW.md`), while the two adversarial loops continuously push it toward realism and toward exposing the classifier's weaknesses. It is simultaneously a data factory and a stress-testing red team for the AI it trains.

---

## 6. Product Overview

| Layer | What it does |
|---|---|
| **Digital Twin Simulation Engine** | Physics models of rotor dynamics, bearing kinematics, gear meshing, and fluid cavitation for 5 machine classes at launch. |
| **Synthetic Data Generator** | Batch-generates labeled vibration/acoustic/temperature signals across 10 failure modes × severity × speed × load, with domain randomization. |
| **AI Training Engine** | Trains and benchmarks 11 models; tracks experiments, hyperparameters, and metrics; exports to ONNX/TorchScript/SavedModel. |
| **Real Machine Validation** | Ingests CWRU/Paderborn/IMS/MIMII (and customer real data) to measure sim-to-real gap and drive hybrid training. |
| **Futuristic Dashboard** | Next.js + React Three Fiber 3D twin visualization, live training curves, spectrogram viewers, model comparison, and a Jury Demo mode. |
| **Enterprise Backbone** | Multi-factory orgs, auth/roles/projects, dataset/model/experiment versioning, audit logs, REST + WebSocket API. |

---

## 7. Differentiation / Moat

| Dimension | Incumbent sensor/PdM vendors (Augury, SKF, Uptake, Senseye) | Horizontal AI platforms (C3.ai) | DIY / open-source | **Adversarial Digital Twin** |
|---|---|---|---|---|
| Needs real failure history to start? | Yes — often 12–24 months per site | Yes | Yes | **No** — physics twin bootstraps day one |
| Covers rare/catastrophic failure modes? | Rarely observed, poorly represented | Same limitation, inherited from customer data | Same limitation | **Yes** — simulate any severity on demand |
| Physically correct, explainable fault signatures? | Partial, vendor-proprietary | No, generic AutoML | Depends on operator skill | **Yes** — BPFO/BPFI/BSF/FTF, gear mesh, 1×/2× harmonics, all first-class |
| Validated against public benchmarks? | Rarely disclosed | N/A | Manual | **Yes** — CWRU/Paderborn/IMS/MIMII built in |
| Time to first usable model | Months–years (waiting for failure history) | Months (integration-heavy) | Weeks–months (expert-dependent) | **Minutes–hours** |
| Deployment flexibility | Hardware-locked | Cloud-only, enterprise-heavy | Fully flexible, but unsupported | **SaaS, on-prem, or edge**, open-core trust |

**The moat compounds over time**: every customer's hybrid-training results (synthetic + limited real) sharpen our domain-adaptation models; every new machine class we simulate expands the model zoo available to every customer; every adversarial curriculum run hardens the shared fault-signature library. Incumbents selling sensors or generic AI platforms have no structural incentive to close the failure-data gap — doing so would commoditize their multi-year, high-touch onboarding advantage. We are built specifically to eliminate the bottleneck they monetize.

---

## 8. 10-Slide Pitch Deck Outline (with Speaker Notes)

*(Full slide content and visuals for all 15 deck slides live in `PRESENTATION.md`; this is the condensed 10-slide investor/jury version.)*

**Slide 1 — Title**
Adversarial Digital Twin: Synthetic Failure Generator for Predictive Maintenance.
*Speaker note:* Open with the tagline, then immediately the hook question: "How many of you have ever seen a labeled dataset of an industrial machine actually failing? Almost nobody has — and that's the whole talk."

**Slide 2 — The Problem**
Predictive maintenance's dirty secret: there's almost no failure data, because good maintenance prevents it from ever being generated.
*Speaker note:* Land the paradox in one sentence: "The better your maintenance team is, the less training data your AI has." Pause for effect.

**Slide 3 — Why It Matters ($)**
Unplanned downtime costs $50K–$260K/hour by industry estimates; the global PdM software market is racing toward $60B+ while starved of the one input it needs most.
*Speaker note:* Anchor the number, then pivot: "Every dollar in that market is chasing a modeling problem when the real bottleneck is a data problem."

**Slide 4 — Why Now**
Cheap simulation compute + mature physics-informed ML (domain randomization, PINNs, adversarial domain adaptation) + a decade of Industry 4.0 sensorization creating millions of instrumented-but-unlabeled machines.
*Speaker note:* "The sensors already exist. What's missing is what to teach the AI running on them."

**Slide 5 — The Insight**
You don't need a machine to fail to know how it fails — bearing kinematics, rotor dynamics, and gear meshing physics are already fully characterized.
*Speaker note:* This is the "aha" slide. Say it slowly.

**Slide 6 — The Product**
Live 3D digital twin → inject any of 10 failure modes → generate multi-modal synthetic sensor data → train/compare 11 ML models → validate against CWRU/Paderborn/IMS/MIMII → export ONNX/TorchScript.
*Speaker note:* Transition straight into the live demo here if presenting live.

**Slide 7 — The "Adversarial" Twin**
Two adversarial loops: a domain-realism discriminator that pushes synthetic signals toward real-world statistics, and a red-team curriculum that keeps generating the failure cases that currently fool the model.
*Speaker note:* This is the technical-credibility slide for judges — spend extra time here with a technical audience.

**Slide 8 — Traction & Validation**
Public-benchmark validation results, design-partner pilots, and the synthetic-vs-real-vs-hybrid comparison as proof, not promise.
*Speaker note:* Be honest about stage — "early validation, strong signal" beats overclaiming.

**Slide 9 — Business Model & Moat**
Open-core + SaaS tiers (Community/Team/Enterprise), per-seat + per-asset + platform pricing, on-prem/edge licensing; moat compounds via shared fault-signature library and hybrid-training data flywheel.
*Speaker note:* Emphasize the flywheel, not just the price list.

**Slide 10 — The Ask**
Funding amount, use of funds, and what we'll prove in the next 12–18 months.
*Speaker note:* End on the vision line: "We want to be the flight simulator every industrial AI model trains on before it ever touches a real machine."

---

## 9. 3-Minute Live Demo Script (Summary)

*(Full timed script with click-by-click steps is in `DEMO_SCRIPT.md`. This is the pitch-narrative version.)*

1. **0:00–0:20 — Hook.** "This is a healthy pump. Watch what happens when I break it — without breaking anything." Open the live 3D twin dashboard.
2. **0:20–0:50 — Inject failure.** Select "Bearing Outer Race Defect," dial severity up. Show the vibration waveform and spectrogram light up exactly at the BPFO frequency in real time.
3. **0:50–1:40 — Jury Demo moment.** Trigger the **<10-second Jury Demo mode**: full pipeline — simulate → extract features → train a live classifier → classify a held-out synthetic sample correctly — completes on screen in under 10 seconds. Let the countdown be visible; let the audience watch it happen.
4. **1:40–2:20 — Validation proof.** Switch to the Real Machine Validation panel: show synthetic-only vs. real-only vs. hybrid accuracy on a CWRU bearing benchmark, so judges see it's not just simulation theater.
5. **2:20–2:50 — Business close.** One slide: market size, pricing model, the ask.
6. **2:50–3:00 — Tagline close.** "We manufacture the failures your machines refuse to have. Thank you."

---

## 10. Traction Plan

| Horizon | Milestone |
|---|---|
| **Now (0–3 mo)** | Ship Jury Demo build; validate all 10 failure modes against CWRU + Paderborn; sign 3–5 design-partner pilots (machine OEMs, university test-rigs, mid-market manufacturers). |
| **3–6 mo** | Convert 2+ design partners to paid pilots; publish a public benchmark report (synthetic-only vs. real-only vs. hybrid) as the credibility artifact for enterprise sales. |
| **6–12 mo** | First Enterprise contract with multi-factory deployment; launch Team-tier self-serve SaaS; open-core community edition public release to build inbound funnel. |
| **12–18 mo** | 15–25 paying customers across manufacturing/energy/HVAC; federated learning + edge TinyML pilot with one design partner; begin ISO 13374 alignment work for enterprise credibility. |

Full go-to-market detail, unit economics, and 18-month financial sketch are in `BUSINESS_MODEL.md`.

---

## 11. The Ask

We are raising a **seed round to fund 18 months of runway**, allocated to: (1) expanding the physics twin library to additional machine classes and higher-fidelity multi-body/FEM models, (2) hardening sim-to-real domain adaptation with design-partner data, (3) enterprise features (SSO, federated learning, on-prem/edge packaging), and (4) a founding go-to-market team to convert design partners into repeatable revenue. Specific check size, terms, and use-of-funds breakdown are intentionally kept in the live pitch deck and financial model rather than this document — see `PRESENTATION.md` for the one-page leave-behind and `BUSINESS_MODEL.md` for the 18-month financial sketch that underpins the ask.

**Closing line for judges:** *Predictive maintenance has been trying to predict failures without ever being allowed to see one. We built the machine that lets it.*
