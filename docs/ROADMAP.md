# ROADMAP.md — Adversarial Digital Twin

## Product & Technology Roadmap (24 Months)

This roadmap is organized in three horizons — **Now / Next / Later** — then broken into quarter-by-quarter detail for a 24-month window (Q1–Q8), with success metrics/KPIs per phase and a Gantt-style delivery table. Timelines are planning targets, sequenced by dependency and business priority, not committed dates.

---

## 1. Horizon Overview

| Horizon | Window | Theme |
|---|---|---|
| **Now** | Q1–Q2 (Months 0–6) | Prove the core loop: physics-correct simulation → synthetic data → trained models → real-data validation. Ship the Jury Demo. Land design partners. |
| **Next** | Q3–Q6 (Months 7–18) | Broaden machine/fault coverage, close the sim-to-real gap with domain adaptation and PINNs, harden the enterprise backbone (multi-tenant, versioning, audit), and stand up edge + federated learning pilots. |
| **Later** | Q7–Q8+ (Months 19–24 and beyond) | Foundation-model-grade vibration pretraining, production federated learning, closed-loop maintenance scheduling, marketplace GA, formal standards alignment and certification. |

---

## 2. Quarter-by-Quarter Plan (24 Months)

### Q1 (Months 1–3) — Foundation

- Finalize physics twins for the 5 launch machine classes (motors, pumps, fans, gearboxes, compressors) covering all 10 failure modes with correct governing equations (BPFO/BPFI/BSF/FTF, gear mesh, 1×/2× harmonics, cavitation broadband model).
- Ship the full feature-engineering pipeline: FFT, spectrogram, wavelet, MFCC, envelope analysis.
- Stand up the 11-model training/benchmarking pipeline (RandomForest → CNN/LSTM/Transformer → AutoEncoder/Isolation Forest/One-Class SVM).
- Integrate CWRU + Paderborn as the first two real-data validation sources.
- Build and demo the **<10-second Jury Demo mode**.
- Sign 3–5 unpaid/discounted design partners.

### Q2 (Months 4–6) — Validation & Enterprise Backbone v1

- Add IMS and MIMII as additional real-data validation sources; publish first synthetic-vs-real-vs-hybrid benchmark report.
- Ship multi-tenant foundations: orgs/factories, auth, roles, projects.
- Dataset/model/experiment versioning v1; audit log v1.
- ONNX/TorchScript/SavedModel export pipeline.
- Convert first 2+ design partners to paid pilots.

### Q3 (Months 7–9) — Broader Coverage, Domain Adaptation v1

- New machine class: **reciprocating compressors** (adds valve-slap and piston-ring-wear fault signatures to the library).
- Domain randomization v2: randomize sensor transfer function, mounting resonance, sampling jitter, gain drift, and quantization noise across wider priors.
- First adversarial domain-adaptation model (DANN-style discriminator) integrated into the training engine to actively shrink the sim-to-real gap.
- Public Team-tier self-serve SaaS launch.
- REST + WebSocket API v1 stabilized and documented for third-party integration.

### Q4 (Months 10–12) — Higher-Fidelity Twins, First Enterprise Deployment

- Higher-fidelity **multi-body twin models** for gearboxes and compressors (moving from lumped-parameter/SDOF approximations toward coupled multi-body dynamics for compound-fault realism).
- SSO/SAML/OIDC, fine-grained RBAC, immutable audit logging — GA for Enterprise.
- First multi-factory Enterprise contract live in production.
- **RUL (Remaining Useful Life) / prognostics v1**: extend classifiers from "what fault, how severe" to "how much operating life remains" using severity-progression simulation.

### Q5 (Months 13–15) — Physics-Informed Learning, Edge Pilot

- **Physics-Informed Neural Networks (PINNs) v1**: hybridize the physics twin with learned residual-correction terms so the model can absorb limited real data to correct twin parameters it doesn't have ground truth for (e.g., unusual bearing wear patterns, non-catalog geometries).
- New machine class: **CNC spindles** (high-speed, tight-tolerance fault regime — different frequency bands and thermal-growth effects than heavy rotating equipment).
- Edge/TinyML pilot: export a compressed model to a microcontroller-class edge device for one design partner site; validate offline inference latency and accuracy vs. cloud model.
- On-prem/edge licensing track opens commercially.

### Q6 (Months 16–18) — Federated Learning Design, Closed-Loop Scheduling v1

- Federated learning architecture design + first cross-factory pilot (model gradient/update sharing only — raw sensor data never leaves customer site), directly addressing enterprise data-privacy objections.
- **Closed-loop maintenance scheduling v1**: integrate fault-classification + RUL outputs with CMMS/EAM systems (work-order generation triggered by classifier confidence and severity trend, not just raw anomaly alerts).
- Marketplace **alpha**: internal + design-partner access to a shared library of pre-trained fault models per machine class.
- Begin ISO 10816/20816 (mechanical vibration evaluation) and ISO 13374 (condition monitoring and diagnostics of machines — data processing, communication, and presentation) alignment review of the platform's classification and reporting outputs.

### Q7 (Months 19–21) — Foundation Models & New Machine Classes

- **Self-supervised / foundation-model pretraining for vibration**: pretrain a large representation model across all simulated machine classes and failure modes (masked-signal / contrastive pretraining), then fine-tune per customer with minimal labeled data — reducing per-deployment training cost and improving few-shot transfer to genuinely novel machines.
- New machine classes: **wind turbine drivetrains** (main bearing, gearbox, generator — long-duration, variable-speed operating regime) and **EV drivetrains** (motor/inverter/reduction-gear fault modes distinct from ICE-adjacent rotating equipment).
- Federated learning **production rollout** across willing multi-factory Enterprise accounts.
- Marketplace **beta**: external design partners can publish/consume pre-trained fault models with usage-based revenue share.

### Q8 (Months 22–24) — Standards, Certification, Scale

- Formal ISO 13374 alignment documentation and ISO 10816/20816-consistent severity-reporting outputs shipped as a certifiable reporting mode for regulated customers.
- Pursue SOC2 Type II readiness for the SaaS platform (enterprise procurement unblock).
- Marketplace **GA** with revenue-share monetization live.
- Turbine-class expansion: **industrial gas/steam turbines** (high-speed, high-temperature regime; blade-pass and thermal-transient fault signatures).
- Closed-loop scheduling v2: confidence-calibrated automated work-order generation with human-approval gating, positioned explicitly as decision-support (see risk framing in `BUSINESS_MODEL.md`).

---

## 3. Gantt-Style Delivery Table

`■` = active development, `▲` = milestone/GA ship

| Initiative | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 |
|---|---|---|---|---|---|---|---|---|
| Core physics twins (5 launch classes, 10 failure modes) | ■ | ▲ | | | | | | |
| Feature engineering pipeline (FFT/spectrogram/wavelet/MFCC/envelope) | ■ | ▲ | | | | | | |
| 11-model training/benchmark engine | ■ | ▲ | | | | | | |
| CWRU / Paderborn / IMS / MIMII validation | ■ | ■ | ▲ | | | | | |
| Jury Demo (<10s) | ■ | ▲ | | | | | | |
| Multi-tenant / auth / roles / projects | | ■ | ▲ | | | | | |
| Dataset / model / experiment versioning + audit log | | ■ | ▲ | | | | | |
| ONNX / TorchScript / SavedModel export | | ■ | ▲ | | | | | |
| Reciprocating compressors (new machine class) | | | ■ | ▲ | | | | |
| Domain adaptation v1 (adversarial discriminator) | | | ■ | ▲ | | | | |
| Team-tier public self-serve SaaS | | | ■ | ▲ | | | | |
| REST + WebSocket API v1 GA | | | ■ | ▲ | | | | |
| Multi-body / higher-fidelity twin models | | | | ■ | ▲ | | | |
| SSO / RBAC / audit GA + first Enterprise deployment | | | | ■ | ▲ | | | |
| RUL / prognostics v1 | | | | ■ | ▲ | | | |
| PINNs v1 (residual-correction learning) | | | | | ■ | ▲ | | |
| CNC spindles (new machine class) | | | | | ■ | ▲ | | |
| Edge / TinyML pilot | | | | | ■ | ▲ | | |
| On-prem / edge licensing GA | | | | | | ▲ | | |
| Federated learning design + pilot | | | | | | ■ | ▲ | |
| Closed-loop maintenance scheduling v1 (CMMS/EAM integration) | | | | | | ■ | ▲ | |
| Marketplace alpha | | | | | | ■ | | |
| ISO 10816/20816 & ISO 13374 alignment review | | | | | | ■ | ■ | ▲ |
| Foundation-model pretraining (self-supervised vibration) | | | | | | | ■ | ▲ |
| Wind turbine + EV drivetrain machine classes | | | | | | | ■ | ▲ |
| Federated learning production rollout | | | | | | | ■ | ▲ |
| Marketplace beta → GA | | | | | | | ■ | ▲ |
| SOC2 Type II readiness | | | | | | | ■ | ▲ |
| Industrial gas/steam turbines (machine class) | | | | | | | | ■ |
| Closed-loop scheduling v2 (confidence-calibrated, human-gated) | | | | | | | | ■ |

---

## 4. Success Metrics / KPIs Per Phase

| Phase | Product KPIs | Business KPIs |
|---|---|---|
| **Now (Q1–Q2)** | All 10 failure modes simulate with fault frequencies within analytically expected tolerance; Jury Demo completes reliably in <10s; synthetic-vs-real benchmark published for ≥2 public datasets. | 3–5 signed design partners; 2+ converted to paid pilots by end of Q2. |
| **Next (Q3–Q6)** | Sim-to-real accuracy gap (hybrid vs. real-only baseline) trending toward single-digit F1-point difference on validation benchmarks (validation target, not a guaranteed measured result); ≥7 machine classes total; RUL model live; edge inference latency validated on ≥1 pilot device. | 15–25 paying customers by month 12; first multi-factory Enterprise contract; Team-tier self-serve MRR growing month-over-month; NRR trending >110% inside early Enterprise accounts. |
| **Later (Q7–Q8)** | Foundation-model fine-tuning reduces new-customer time-to-first-usable-model by a target majority relative to from-scratch training (validation target); federated learning live across ≥2 multi-factory accounts with zero raw-data egress; marketplace hosting external design-partner models. | Marketplace transaction revenue live; SOC2 Type II readiness achieved; ISO 13374-aligned reporting mode shipped; 40–60 paying customers, ARR trending per `BUSINESS_MODEL.md` 18-month sketch extended into Year 2. |

---

## 5. Long-Range Vision (Beyond Month 24)

- **Foundation model for industrial vibration** as a standalone platform capability — a pretrained "vibration-GPT" fine-tunable in minutes per customer/machine.
- **Marketplace network effects**: every new machine class, failure mode, or validated model contributed (by us or by design partners) increases the value of the platform for every other customer.
- **Certification body relationships**: formal third-party validation of the physics-twin methodology and classification outputs against ISO 10816/20816 and ISO 13374, positioning ADT-trained models as an auditable, standards-aligned input to enterprise reliability programs — not a black box.
- **From detection to autonomy**: closed-loop scheduling evolves from human-gated recommendations toward higher-autonomy maintenance orchestration in accounts that request it, always preserving human override and full audit trail.
