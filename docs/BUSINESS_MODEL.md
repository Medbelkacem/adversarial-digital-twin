# BUSINESS_MODEL.md — Adversarial Digital Twin

## Business Model, Market Sizing, Pricing, and Unit Economics

*All market figures in this document are illustrative estimates, framed in the style of industry-analyst ranges and synthesized from publicly reported patterns in the predictive-maintenance, industrial-IoT, digital-twin, and synthetic-data market-research literature (e.g., the general ranges reported by firms such as MarketsandMarkets, Fortune Business Insights, Grand View Research, Gartner, and Deloitte/ARC Advisory Group on downtime costs). They are reasoned, bottom-up-checked estimates for planning purposes — not verified third-party citations — and should be validated against a licensed market report before being used in a fundraising data room as sourced fact.*

---

## 1. Market Sizing — TAM / SAM / SOM

### 1.1 Top-down framing

| Layer | Definition | Illustrative Estimate | Reasoning |
|---|---|---|---|
| **TAM** | Global predictive maintenance software & platforms market | **~$12B (2025) → ~$65B by 2032** (~27% CAGR) | Synthesized from the general range reported across recent PdM market-research publications, most of which cluster PdM software TAM in the low-teens $B for the mid-2020s with 25–30% CAGR through the early 2030s, driven by Industry 4.0 sensorization and AI adoption. |
| **SAM** | The slice of that market addressable by a *synthetic-training-data + physics-twin-for-PdM-AI* platform: PdM software buyers who need model training/validation infrastructure (not sensors or hardware) | **~$3–4.5B by 2027** | Derived as roughly 25–35% of TAM — the software/AI-modeling layer of PdM spend, excluding pure-hardware/sensor revenue lines, cross-checked against the broader digital-twin market (estimated in the ~$25B range in 2025, growing toward $150B+ by the early 2030s) and the synthetic-data market (estimated at low-single-digit $B in the mid-2020s, growing >30% CAGR) — our SAM sits at the intersection of these two adjacent, faster-growing categories applied specifically to industrial rotating machinery. |
| **SOM** | Realistically obtainable revenue within a 5-year horizon given a focused GTM (manufacturing, energy, oil & gas, utilities, HVAC, mining; North America + EU + MENA + India) | **~$150–250M ARR potential by Year 5** | Bottom-up: ~50,000–80,000 mid-to-large industrial sites globally in target verticals/geographies with meaningful rotating-equipment fleets; at a realistic 2–4% penetration and a blended ACV of ~$25K–$40K (Team/Enterprise mix), that yields the SOM range above. Early-stage (first 18 months) target is a small, credible fraction of this — see §9. |

### 1.2 Bottom-up sanity check (illustrative)

| Assumption | Value |
|---|---|
| Mid-to-large manufacturing/energy/utilities/HVAC/mining sites globally (target geos) | ~2.5–3.5M facilities exist; ~50,000–80,000 have the scale of rotating-asset fleets (>20 critical rotating machines) to justify an enterprise PdM software spend |
| Blended average contract value (ACV) at maturity, Team + Enterprise mix | $25,000–$40,000/year |
| Realistic 5-year penetration of addressable sites | 2–4% |
| Implied SOM | 50,000–80,000 × 2–4% × $25K–$40K ≈ **$25M–$130M**, extended toward the $150–250M range with platform/marketplace/edge-license revenue layered on top |

We treat the SOM figure as directional, not a forecast commitment — it exists to demonstrate the market is large enough to support a venture-scale outcome, not to promise a specific number to investors.

---

## 2. ICP / Target Customers

| Segment | Why they need this | Buying trigger |
|---|---|---|
| **Discrete manufacturing** (automotive, electronics, heavy equipment) | Dense fleets of motors, gearboxes, and pumps on production lines; downtime directly halts revenue-generating output. | New line commissioning, OEE improvement initiatives, insurance/warranty cost pressure. |
| **Process & energy** (oil & gas, power generation, chemicals) | Compressors, turbines, and pumps in continuous-process environments where failure can be safety-critical, not just costly. | Aging-asset programs, safety/reliability engineering mandates, digital-transformation budgets. |
| **Utilities** (water/wastewater, grid infrastructure) | Pumps, blowers, and motors distributed across many remote sites with thin maintenance staffing. | Regulatory reliability targets, rate-case justification for capital/OpEx efficiency. |
| **HVAC & building operations** (large commercial real estate, data centers, hospitals) | Chillers, fans, and compressors where failure causes both cost and occupant/patient-safety exposure. | Facilities-management modernization, data-center uptime SLAs. |
| **Mining & heavy industry** | Extremely harsh-duty rotating equipment (crushers, conveyors, slurry pumps) with high failure cost and remote locations limiting real-time human inspection. | Fleet-wide reliability programs, remote-site autonomy initiatives. |
| **Machine OEMs & Tier-1 suppliers** (secondary but strategic ICP) | Want to ship "PdM-ready" equipment with pre-trained fault models embedded, without waiting years to accumulate their own failure history across the install base. | New product line launches, competitive differentiation vs. rivals shipping "smart" equipment. |

**Primary beachhead**: mid-market discrete manufacturers and machine OEMs — smaller sales cycles than utilities/energy, high rotating-asset density, and OEMs give us a distribution multiplier (one OEM design win embeds our models across their entire shipped fleet).

---

## 3. Value Proposition & ROI Math

### 3.1 The core value proposition

*"We give you a working fault-classification model on day one — not after your third catastrophic failure."*

Traditional PdM AI needs 12–24+ months of accumulated real failure history per site before a classifier is reliable. ADT compresses that to days by bootstrapping training data from physics, then sharpens it continuously with whatever real data trickles in via hybrid training.

### 3.2 Illustrative ROI calculation

**Inputs (labeled as illustrative, industry-typical ranges):**

- Average cost of unplanned downtime: **$50,000–$260,000/hour** depending on industry (automotive/oil & gas at the high end, general manufacturing/HVAC lower).
- A mid-size plant with ~20 critical rotating assets experiences roughly **4–8 unplanned-downtime events per year** attributable to the fault modes ADT models (bearing, imbalance, misalignment, gear, cavitation, looseness, lubrication, etc.).
- Average unplanned event severity: **4–6 hours of downtime** before diagnosis and repair.
- Industry studies on predictive/condition-based maintenance programs commonly report **30–50% reductions in unplanned downtime** and **10–40% reductions in maintenance cost** once a reliable early-warning capability is in place (illustrative range, consistent with commonly cited PdM ROI literature).

**Worked example (mid-size manufacturing plant, illustrative):**

| Line item | Value |
|---|---|
| Baseline annual unplanned-downtime cost | 6 events × 5 hrs × $50,000/hr = **$1,500,000/year** |
| Reduction from early fault detection (40% assumption, mid-range) | **$600,000/year saved** |
| ADT Enterprise annual cost (platform fee + per-asset, see §5) | **~$60,000–$120,000/year** for a 20–50 asset deployment |
| **Illustrative first-year ROI** | **5–10× return**, before counting reduced secondary damage, safety-incident avoidance, or spare-parts inventory optimization |

Even at conservative assumptions (20% downtime reduction, high-end platform cost), the payback period for a plant this size is well under 6 months — which is the number the sales motion is built around.

---

## 4. Pricing & Packaging

**Model: open-core + tiered SaaS, with usage dimensions that track value (seats, assets, and platform capability), plus a separate on-prem/edge licensing track for customers who cannot send data to the cloud.**

| Tier | Target buyer | Price (illustrative) | What's included |
|---|---|---|---|
| **Community** (open-core, self-hosted) | Individual engineers, universities, evaluators | **Free** | Core physics simulator, 3 of 10 failure modes, single factory, up to 5 machines, 3 baseline models (RandomForest, Isolation Forest, 1D-CNN), CSV/local export, community support only. |
| **Team** (SaaS) | SMB manufacturers, single-site plants, OEM pilot teams | **$49/seat/month** (up to 10 seats) **+ $19/machine/month** (up to 100 machines), min. ~$1,000–$2,000/mo at typical adoption | All 10 failure modes, full 11-model zoo, experiment tracking, dataset/model versioning, REST API, ONNX export, email support. |
| **Enterprise** | Multi-factory manufacturers, energy/utilities, mining, machine OEMs | **Custom** — platform fee **$2,500–$10,000/month** base + **$15–$40/machine/month** at volume + per-seat add-ons | Multi-factory orgs, SSO/SAML/OIDC, RBAC, audit logs, WebSocket streaming API, hybrid training with customer real data, dedicated success engineer, custom failure-mode/machine-class modeling, SLA, priority roadmap input. |
| **On-Prem / Edge License** | Air-gapped, regulated, or bandwidth-constrained sites (defense-adjacent, oil & gas platforms, remote mining) | **Annual site license** (from ~$25,000/site/year) **+ per-edge-node fee** (~$500–$1,500/node/year) for TinyML-deployed inference models | Full platform run inside customer infrastructure; edge nodes run exported ONNX/TinyML models with periodic (not continuous) sync for federated model updates. |

**Design rationale**: per-seat pricing captures collaboration/tooling value (engineers using the dashboard, running experiments); per-machine/asset pricing captures the value that scales directly with fleet size (that's where the ROI is realized); the platform fee at Enterprise captures the fixed cost of multi-tenant governance, security, and support. This mirrors proven industrial-SaaS pricing patterns (e.g., asset-based pricing common in APM/EAM software) while keeping a credible PLG on-ramp via Community and Team.

---

## 5. Go-To-Market Strategy

**Phase 1 — Land via design partners and open-core PLG (Months 0–6).**
Release the Community edition publicly (GitHub + hosted playground) to build inbound awareness among reliability engineers and data scientists — this audience self-selects and is highly technical, so product-led credibility (a working Jury Demo, published benchmark results against CWRU/Paderborn) converts better than outbound sales. In parallel, hand-select 3–5 design partners (a machine OEM, a university test-rig lab, a mid-market manufacturer) for high-touch pilots that produce case-study-quality validation data.

**Phase 2 — Convert via OEM channel + vertical-specific outbound (Months 6–12).**
Machine OEMs are a force-multiplying channel: a single design win to pre-train fault models for a pump or motor product line reaches every unit they ship. Simultaneously run vertical-specific outbound (manufacturing reliability engineering conferences, oil & gas HSE/reliability forums) targeting the ICP list in §2, using the ROI calculator (§3) as the core sales asset.

**Phase 3 — Scale via Enterprise land-and-expand + marketplace (Months 12–24).**
Once several multi-factory Enterprise accounts are live, land-and-expand within existing accounts (more machines, more factories, more failure-mode coverage) becomes the primary growth lever, supplemented by a marketplace of pre-trained fault models (see `ROADMAP.md`) that creates a network-effects flywheel — each new machine class or validated model benefits every customer.

---

## 6. Sales Motion

| Motion | Segment | Mechanics |
|---|---|---|
| **Product-Led Growth (PLG)** | Community → Team self-serve upgrades | Free tier drives signups; usage limits (5 machines, 3 failure modes) create natural upgrade pressure; in-product upgrade prompts when users hit dataset/model ceilings; self-serve checkout for Team tier. |
| **Enterprise (high-touch)** | Multi-factory accounts, OEMs, regulated industries | Solutions-engineering-led pilots (30–60 day paid pilot converting to annual contract), security/compliance review support (SOC2 roadmap, on-prem option), procurement-cycle-aware sales (6–9 month cycles typical for industrial enterprise software). |
| **Channel / OEM partnerships** | Equipment manufacturers embedding pre-trained models | Revenue-share or licensing agreements where OEMs bundle ADT-trained fault models into their shipped product; ADT retains the training/simulation IP, OEM gets differentiated "smart equipment" positioning. |

---

## 7. Unit Economics (Illustrative)

| Metric | PLG / Team tier | Enterprise |
|---|---|---|
| CAC (blended, illustrative) | **$500–$1,500** (content, community, low-touch conversion) | **$8,000–$15,000** (solutions engineering, pilot support, longer cycle) |
| Average ACV | **$12,000–$18,000/year** | **$60,000–$150,000+/year** |
| Gross margin (SaaS, mature) | **~75–82%** (compute-heavy simulation/training workloads keep COGS higher than typical SaaS) | **~70–78%** (includes dedicated success engineering cost) |
| Average customer lifetime (illustrative) | **~3 years** | **~5+ years** (multi-factory expansion extends lifetime and increases NRR) |
| Illustrative LTV | ~$30,000–$45,000 | ~$300,000–$750,000+ |
| **LTV:CAC** | **~20–30×** | **~20–50×**, with much longer payback |
| CAC payback period | **<3 months** | **9–14 months** |

These are early-stage planning assumptions, not measured historicals — they should be replaced with actuals as soon as the first cohort of paying customers reaches 12+ months of data.

---

## 8. Competitive Landscape

| Competitor | Category | Strength | Weakness / where ADT wins |
|---|---|---|---|
| **Augury** | Sensor hardware + AI diagnostics | Strong hardware/software integration, established enterprise customers | Requires proprietary sensors and real operating data accumulation; limited coverage of rare/catastrophic fault severities; hardware lock-in. **ADT wins** on day-one model availability and sensor-agnostic deployment. |
| **SKF (Enlight/Multilog)** | Bearing OEM + condition monitoring | Deep bearing-physics expertise, huge installed base, trusted brand | Hardware-first business model with limited incentive to commoditize the data-scarcity problem; software often bundled to sell more SKF hardware. **ADT wins** on being physics-open and hardware-agnostic, and on covering non-bearing fault modes (misalignment, cavitation, gear, electrical) as first-class. |
| **Uptake** | Industrial AI / analytics platform | Broad industrial vertical experience, enterprise relationships | Generalist AI platform — still fundamentally dependent on customer's accumulated historical data; long, expensive implementations. **ADT wins** on time-to-first-model and being purpose-built for the rotating-machinery physics problem. |
| **Senseye (Siemens)** | PdM software, now part of Siemens | Strong OT integration, Siemens distribution/credibility | Same historical-data dependency; heavier enterprise-only motion, no meaningful PLG/open-core layer. **ADT wins** on accessibility (open-core), speed, and synthetic-failure coverage of modes with no real history yet. |
| **C3.ai** | Horizontal enterprise AI platform | Enterprise scale, broad AI/ML tooling, strong sales org | Not physics-specialized; generic AutoML approach requires the customer to supply large labeled datasets (the exact bottleneck this document addresses); expensive, long deployment cycles. **ADT wins** on domain depth and being usable without any customer data at all. |
| **DIY / open-source (scikit-learn, manual feature engineering)** | In-house data science teams | Full flexibility, no vendor lock-in, zero license cost | Still blocked by the same failure-data scarcity; requires rare in-house expertise in both signal processing and rotating-machinery physics; no support, no benchmark validation, no versioning/governance. **ADT wins** by packaging exactly this expertise as a product, with an escape hatch (open-core) for teams who want to self-host. |

**Positioning summary**: incumbents sell hardware, generic AI platforms, or software that still needs your failure history. ADT is the only category entrant that removes the failure-data dependency itself — everyone else optimizes around the constraint; we eliminate it.

---

## 9. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| **Sim-to-real gap undermines trust** — synthetic-trained models might not generalize to real machines. | Built-in validation against CWRU/Paderborn/IMS/MIMII from day one; publish synthetic-vs-real-vs-hybrid benchmark reports as the core trust artifact; hybrid training (small amounts of real data + large synthetic corpus) is the default recommended path, not synthetic-only. |
| **Incumbents bundle a "good enough" synthetic-data feature.** | Speed and depth of physics coverage (10 failure modes with correct governing equations, not a generic noise-injection augmentation) plus the open-core community flywheel are defensible even if competitors add a feature-level response. |
| **Long enterprise sales cycles slow revenue.** | PLG/Team-tier self-serve revenue provides near-term cash flow and validation while Enterprise pipeline matures; OEM channel partnerships shorten effective distribution cycles. |
| **Regulatory/liability concerns** if a synthetic-trained model misses a real failure with safety consequences. | Position explicitly as a decision-support / condition-monitoring layer (aligned with ISO 13374), not a safety-instrumented shutdown system; human-in-the-loop workflow; clear documentation of model confidence and validation methodology; pursue third-party validation/certification on the roadmap. |
| **Compute cost (simulation + multi-model training) erodes SaaS margins.** | Tiered usage limits, efficient batch simulation architecture (Celery/Redis worker pools, see `TECHNICAL_OVERVIEW.md`), and premium pricing on GPU-heavy deep-learning training jobs at Enterprise tier. |
| **Customer data-privacy concerns** block hybrid training adoption. | On-prem/edge license track and roadmap federated learning (raw sensor data never leaves the customer site — only model gradients/updates are shared) directly address this. |
| **Physics models don't cover a customer's unusual machine geometry.** | Configurable machine templates fit from nameplate/geometry data; PINN-based residual-correction roadmap item to learn corrections from limited real data without needing a fully bespoke twin. |

---

## 10. Business Model Canvas

| Block | Content |
|---|---|
| **Key Partners** | Machine OEMs (motors, pumps, gearboxes, compressors) for embedded model distribution; cloud/GPU infrastructure providers; academic labs (CWRU/Paderborn-style test rigs) for validation partnerships; systems integrators for enterprise deployment; sensor/IIoT hardware vendors for data-ingestion partnerships (not competition — we're sensor-agnostic). |
| **Key Activities** | Physics-twin R&D (rotor dynamics, bearing/gear/fluid models); ML model zoo development & benchmarking; sim-to-real domain-adaptation research; platform engineering (multi-tenant SaaS, edge packaging); enterprise sales & solutions engineering; community/open-core stewardship. |
| **Key Resources** | Proprietary physics-simulation IP and validated fault-signature library; the 11-model benchmarking pipeline; CWRU/Paderborn/IMS/MIMII validation infrastructure and results; founding engineering team's combined mechanical/vibration-physics + ML expertise; open-core community and its contributed machine templates. |
| **Value Propositions** | Working fault-classification models from day one, without waiting for real failures; physically correct, explainable fault signatures (not black-box anomaly scores); validated sim-to-real methodology; deployable anywhere (SaaS, on-prem, edge); dramatically lower downtime and maintenance cost. |
| **Customer Relationships** | Self-serve community/PLG for individual engineers; high-touch pilot-to-contract for Enterprise; dedicated success engineering and roadmap co-design for strategic OEM/Enterprise accounts; public benchmark reports and open community as trust-building relationship at scale. |
| **Channels** | Direct SaaS sign-up (Community/Team); enterprise direct sales + solutions engineering; OEM embedded/reseller channel; open-source community (GitHub, technical content, conference talks) for inbound top-of-funnel. |
| **Customer Segments** | Discrete manufacturing; process & energy (oil & gas, power generation); utilities; HVAC/building operations; mining & heavy industry; machine OEMs & Tier-1 suppliers (see §2 ICP detail). |
| **Cost Structure** | Cloud compute (simulation batch jobs + GPU model training — the largest variable cost); engineering headcount (physics/simulation, ML, platform); enterprise sales & solutions engineering; customer success; infrastructure/security compliance (SOC2, on-prem packaging). |
| **Revenue Streams** | SaaS subscriptions (per-seat + per-asset, Team/Enterprise tiers); Enterprise platform fees; on-prem/edge annual site licenses + per-node fees; future marketplace transaction/revenue-share fees on pre-trained fault models (see `ROADMAP.md`); OEM licensing/revenue-share agreements. |

---

## 11. 18-Month Financial Projection Sketch (Illustrative)

*Assumptions: seed-funded startup, PLG + Enterprise dual motion beginning month 1, first paid pilots convert around month 4–6, Team-tier self-serve opens publicly around month 9, first multi-factory Enterprise contract lands around month 12. All figures illustrative and rounded for planning purposes.*

| Quarter | Focus | Paying customers (cumulative) | ARR (approx.) | Headcount (approx.) | Notes |
|---|---|---|---|---|---|
| **M1–M3** | Jury Demo build, design-partner pilots (unpaid/discounted), CWRU/Paderborn validation | 0–2 (pilot) | ~$0–$40K | 4–6 | Pre-revenue to first-pilot-revenue; founder-led sales. |
| **M4–M6** | Convert pilots to paid; publish benchmark report; begin Team-tier private beta | 2–5 | ~$80K–$180K | 6–8 | First case studies produced; inbound content engine started. |
| **M7–M9** | Public Team-tier self-serve launch; OEM channel conversations begin | 8–15 | ~$220K–$400K | 8–11 | PLG signups begin contributing meaningfully to pipeline. |
| **M10–M12** | First multi-factory Enterprise contract; SSO/RBAC/audit-log GA | 15–25 | ~$450K–$700K | 11–14 | Enterprise ACV starts pulling blended ARR up sharply. |
| **M13–M15** | Second and third Enterprise accounts; on-prem/edge license track opens | 25–40 | ~$750K–$1.0M | 14–18 | Land-and-expand motion begins inside first Enterprise accounts. |
| **M16–M18** | Federated learning + edge TinyML pilot; marketplace alpha; Series A readiness | 40–60 | ~$1.1M–$1.4M | 18–24 | Exiting month 18 with a credible Series A growth narrative and NRR data. |

**Illustrative exit-of-period targets (Month 18):** ~$1.2M ARR (midpoint), ~50 paying customers, NRR trending >110% inside Enterprise accounts, gross margin trending toward ~75%, and a published sim-to-real benchmark track record as the core enterprise trust asset. These are planning targets, not guarantees, and should be revisited quarterly against actuals.
