# Team Presentation — Adversarial Digital Twin

**Université de Batna 2** · Contact: m.laouar@univ-batna2.dz

---

> ⚠️ **FILL-IN REQUIRED BEFORE SUBMISSION**
> Everything marked `[…]` must be completed by the team. Roles in §2 are a **proposal** based on the project's actual workstreams — reassign them freely. Nothing in this document has been invented on the team's behalf; the placeholders are deliberate.

---

## 1. The Team

| Member | Role | Background | Contact |
|---|---|---|---|
| **Guezouli Aymen** | **Design — UI/UX** | *[Degree / speciality / relevant experience]* | *[email]* |
| **Laouar Mounia** | **Technical — physics & machine learning** | *[Degree / speciality / relevant experience]* | m.laouar@univ-batna2.dz |
| **Chelihi Mohamed Belkacem** | **Technical — engineering & platform** | *[Degree / speciality / relevant experience]* | *[email]* |

Three complementary roles: one owns **how the machine fails and how a model learns it**, one owns **how it ships as working software**, one owns **how a human understands it**. That last role is not cosmetic here — an industrial diagnosis is only actionable if a maintenance technician can read it, which is why the explainable-AI output and the live 3D twin are product features rather than decoration.

---

## 2. Division of Work — proposed mapping

The project decomposes cleanly into three workstreams that mirror its architecture. Assign each member to the stream matching their actual contribution:

| Workstream | Scope | Codebase ownership | Owner |
|---|---|---|---|
| **A · Physics & Machine Learning** | Rotor dynamics, bearing kinematics, gear meshing and cavitation modelling; the 10 failure modes and their governing equations; domain randomisation; the 12-model training zoo; feature engineering and train/inference parity; prognostics (RUL) and risk scoring; the synthetic/real/hybrid validation benchmark | `backend/app/twin/`, `backend/app/datagen/`, `backend/app/features/`, `backend/app/ml/` | **Laouar Mounia** |
| **B · Engineering & Platform** | FastAPI service layer, REST + WebSocket API, multi-tenant data model, auth/roles/audit logging; model export and registry; deployment, containerisation and demo resilience engineering; test suite | `backend/app/api/`, `backend/app/db/`, `backend/app/services/`, `scripts/`, `docker-compose.yml` | **Chelihi Mohamed Belkacem** |
| **C · Design & User Experience** | Interface design and the dark glassmorphism visual system; the Next.js dashboard and live 3D twin visualisation; signal/spectrogram viewers; making the AI diagnosis legible to a maintenance technician; demo choreography and presentation design | `frontend/` | **Guezouli Aymen** |

**Shared across all three:** business modelling and market research, documentation, and testing.

> *Tip for the jury presentation:* whoever owns each stream should be the one who answers questions on it. Judges consistently reward a team that can each defend their own layer over one where a single person answers everything.

---

## 3. Why This Team

*[PLACEHOLDER — 3–5 sentences. The strongest version of this section answers: what does this specific combination of people make possible that a random team of three engineers could not do? Draw on whichever of these are genuinely true for you:]*

- *Reliability / maintenance engineering grounding — the team understands the industrial problem from the maintenance side, not just as an ML exercise. This is the credibility differentiator: most teams attacking predictive maintenance have ML skills but no feel for why failure data is actually missing.*
- *Rotating-machinery and vibration-analysis knowledge — the physics in this project is textbook-correct because someone on the team knows the textbook.*
- *Machine-learning and signal-processing capability — feature engineering across FFT, wavelet, MFCC and envelope domains, and a 12-model benchmarking pipeline.*
- *Full-stack platform engineering — the fact that this is a deployable multi-tenant product with tests and containers, rather than a notebook, is itself a team capability claim.*
- *Institutional context — Université de Batna 2 sits in an industrial region with direct proximity to exactly the asset-heavy sectors this product serves, and provides access to test-rig and validation infrastructure.*

---

## 4. What We Built — evidence of progress

Concrete, verifiable output rather than claims:

| Evidence | Detail |
|---|---|
| **Working end-to-end system** | Physics twin → synthetic data → feature extraction → model training → inference → explanation, fully wired |
| **15 passing backend tests** | Covering physics correctness (bearing-frequency formulas, imbalance→1×, misalignment→2×, impulsive-fault kurtosis), feature shapes, and API contracts including the sub-10s demo budget |
| **Measured benchmark result** | Synthetic-only 0.909 accuracy vs real-only 0.773; hybrid 1.000 — reproducible via `POST /api/v1/validation/compare` |
| **Sub-10-second live demo** | Full pipeline verified end-to-end at 1.89 s wall-clock (~55–80 ms server compute) |
| **10 failure modes · 5 machine classes · 12 models** | Implemented and selectable from the dashboard (7 run without PyTorch) |
| **Production-shaped platform** | Multi-tenant auth/roles, versioning, audit logs, REST + WebSocket, OpenAPI docs, Docker Compose |
| **Demo resilience engineering** | WebGL fallback, mock-data fallback, graceful degradation of optional heavy dependencies — the demo survives hostile conditions |

---

## 5. How We Worked

*[PLACEHOLDER — brief, honest description of the team's process. Useful things to mention if true: how work was split, cadence of collaboration, tools used (Git, issue tracking), how technical decisions were made, how you handled disagreement or blockers. Judges evaluating "team progress and project maturity" are looking for evidence of a functioning working process, not just a finished artifact.]*

---

## 6. What We Learned

*[PLACEHOLDER — 3–4 genuine lessons. This section is disproportionately valuable with juries because it signals maturity and self-awareness. Strong material to draw from:]*

- *A hard technical lesson — e.g. what it took to make train/inference feature ordering consistent, or getting fault frequencies to actually appear where the physics predicted.*
- *A lesson about scope — what was cut and why.*
- *A lesson about the problem itself — what changed in the team's understanding of the industrial reality between starting and finishing.*
- *A lesson about demo robustness — building fallbacks for WebGL and backend outage came from a real failure, and that instinct is worth naming.*

---

## 7. Roles We Need to Fill

Honest about gaps — a team that knows what it lacks reads as more credible than one claiming completeness:

| Gap | Why it matters | Plan |
|---|---|---|
| **Industrial GTM / sales** | None of the current team is a commercial operator. Enterprise industrial sales cycles are 6–9 months and relationship-driven. | First commercial hire post-funding; interim mitigation is the OEM channel strategy and design-partner motion, which are technically-led |
| **Certified vibration analyst (ISO 18436 Cat. III+)** | External validation of fault-signature correctness converts our physics claims from self-asserted to independently verified | Advisory relationship sought; university and industry contacts are the likely route |
| **DevOps / SRE** | Multi-tenant SaaS at production scale needs operational maturity the current team has not had to build | Hire alongside first Enterprise contract |
| **Domain-adaptation ML researcher** | The full adversarial domain-realism loop (§2.1 of the concept note) is the deepest remaining technical work | Research collaboration with the university is the natural first step |

---

## 8. Advisors & Support

*[PLACEHOLDER — list any supervising professors, industrial contacts, incubator or institutional support. If there are none yet, state that honestly and describe who you are seeking — an unfilled advisory slot with a clear target is more credible than an empty section.]*

---

## 9. Team Slides — content for the deck

Paste-ready for the team slide(s) of the pitch deck:

**Slide — The Team**
> Three from Université de Batna 2, covering the full path from failure physics to a screen a technician can act on.
> - **Laouar Mounia** — Physics & Machine Learning
> - **Chelihi Mohamed Belkacem** — Engineering & Platform
> - **Guezouli Aymen** — Design & User Experience
>
> *Speaker note:* Do not read the names off the slide — the audience can read. Say what the **combination** makes possible: "One of us knows how machines fail and how to make a model learn it. One knows how to turn that into software that actually runs. One knows how to make the answer legible to the technician who has to act on it. That's why this is a working platform and not a research notebook." If the jury skews technical, add: the design role is why the diagnosis comes out as *what / why / do* instead of a confidence score.

**Slide — Progress**
> Built and verified: 10 failure modes · 5 machine classes · 12-model zoo · 15 passing tests · sub-10-second live demo · synthetic-only **0.909** vs real-only **0.773** vs hybrid **1.000**.
>
> *Speaker note:* This is the maturity slide. Lead with the benchmark table — it is the single most persuasive artifact the team has, because it is a measured result rather than a promise.

---

### Pre-submission checklist

- [ ] Every `[…]` placeholder replaced
- [ ] Roles in §1 and §2 agreed and consistent with the deck
- [ ] Contact emails added for all three members
- [ ] §3 "Why This Team" written in the team's own words
- [ ] §5 and §6 completed — these are the sections juries use to assess maturity
- [ ] §8 advisors listed or the gap stated honestly
- [ ] Names spelled and ordered as the team wishes them to appear publicly
