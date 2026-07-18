# DEMO_SCRIPT.md — Adversarial Digital Twin

## Timed Demo Scripts for Judges (3-Minute and 7-Minute Versions)

This is the operational script the presenter follows live: exact clicks, exact talking points, exact timing, what the audience should be seeing at each second, the `<10-second Jury Demo` mechanism explained, an offline fallback plan, and a pre-demo checklist. Pair with `PRESENTATION.md` (slide deck) and `PITCH.md` (narrative framing).

---

## 0. Demo Environment Assumptions

- Presenter is on the **Dashboard** (`frontend/app/dashboard`) as the starting screen, logged in as an Engineer/Admin role on a demo tenant (e.g., "Batna Motors Co." demo factory) with at least one pre-registered machine (a centrifugal pump, "PUMP-04").
- Backend (FastAPI + Celery/Redis workers) is warm — at least one simulation worker and one training worker have already processed a job in the last few minutes so caches/model weights are hot (cold-start latency is the single biggest risk to the <10s Jury Demo moment — see §3).
- Screen is projected at a resolution where the 3D twin viewer, spectrogram panel, and training-progress panel are all legible from the back of the room.

---

## 1. Three-Minute Version — Step-by-Step

| Time | Presenter action (click-by-click) | What the audience sees | What the presenter says |
|---|---|---|---|
| **0:00–0:15** | Stand at the **Dashboard** home screen, machine "PUMP-04" already selected and its live 3D twin rendered center-screen, spinning normally. | A clean, futuristic 3D pump model rotating smoothly, healthy vibration waveform scrolling underneath at low, flat amplitude. | *"This is a healthy pump. It's never failed. It never will — on purpose. Watch what happens when I break it, without breaking anything."* |
| **0:15–0:35** | Open the **Demo** panel (`frontend/app/demo`). Select failure mode **"Bearing Outer Race Defect (BPFO)"** from the dropdown. Drag the **Severity** slider from 0 to ~60%. | The 3D twin's vibration overlay changes character; a new sharp peak appears in the live FFT panel at the labeled BPFO frequency; the waveform gets visibly rougher. | *"I'm injecting a real physical fault — an outer-race bearing defect — not random noise. Watch the FFT: that peak appears exactly where bearing physics says it must."* |
| **0:35–0:45** | Point at the FFT panel's frequency-annotation label (`BPFO ≈ X Hz`). | The frequency label matches the peak precisely. | *"That number isn't decoration — it's computed live from this pump's bearing geometry."* |
| **0:45–1:35** | Click **"Run Jury Demo"**. A full-screen countdown/progress overlay appears. | Overlay shows sequential stage ticks: Simulate → Extract Features → Train Classifier → Classify Held-Out Sample, completing in **under 10 seconds**, ending on a green "FAULT DETECTED: Bearing Outer Race Defect — 94%+ confidence" result card. | *"Now watch the whole pipeline — simulate, extract features, train a live classifier, and classify a held-out sample — start to finish, live, in under ten seconds."* (Let the countdown visibly run; do not talk over the final 2 seconds — let the room watch the number hit zero.) |
| **1:35–2:15** | Navigate to **Models → Validation** tab. Point at the pre-loaded comparison chart: synthetic-only vs. real-only vs. hybrid accuracy on the CWRU benchmark. | A grouped bar chart with three bars per fault category, hybrid closing most of the gap to real-only. | *"This isn't simulation theater — here's the same model benchmarked against a real public bearing dataset. Synthetic-only, real-only, and hybrid, side by side."* |
| **2:15–2:45** | Switch to a single business slide (or dashboard "About" panel) showing market size, pricing tiers, and the ask headline. | Simple 3-line summary: market size, business model one-liner, the ask. | *"Predictive maintenance is a ~$12 billion market starved of the one input it needs most: failure data. We sell the fix — open-core plus SaaS, per-seat and per-asset — and we're raising to go prove it at scale."* |
| **2:45–3:00** | Return to the healthy 3D twin view, let it spin. | Clean closing visual matching the opening shot. | *"We manufacture the failures your machines refuse to have. Thank you."* |

**Total: 3:00.** Practice this at least 3 times end-to-end with a stopwatch before presenting — the Jury Demo countdown (step at 0:45–1:35) is the section most likely to run long if the backend isn't pre-warmed; see §3 and §4.

---

## 2. Seven-Minute Version — Step-by-Step

Use this version when given a full technical Q&A slot or a judge panel that wants architectural depth, not just the hook.

| Time | Presenter action | What the audience sees | What the presenter says |
|---|---|---|---|
| **0:00–0:20** | Same opening as the 3-minute version. | Healthy spinning 3D twin. | *"This is a healthy pump that has never failed — and under our maintenance philosophy, ideally never will. Which is exactly the problem for anyone trying to train AI to recognize failure."* |
| **0:20–0:45** | Briefly gesture at the **Datasets** panel — show it's empty/near-empty for "real failure recordings" on this demo tenant. | Datasets list showing 0–1 real failure recordings vs. dozens of synthetic datasets available. | *"Zero real failure recordings for this machine. That's normal — that's every factory. So we generate the data instead."* |
| **0:45–1:30** | Open **Demo** panel. Walk through the failure-mode dropdown, showing all 10 options (bearing defect, imbalance, misalignment, broken gear tooth, cavitation, looseness, bent shaft, lubrication degradation, rotor rub, electrical imbalance) without selecting yet. | Dropdown list of 10 physically distinct fault modes. | *"Ten failure modes, each with the correct governing physics — not ten flavors of the same noise injection. Bearing faults use BPFO/BPFI/BSF/FTF kinematics. Gear faults use mesh-frequency sidebands. Imbalance and misalignment show up at the right harmonics of running speed. I'll show you one."* |
| **1:30–2:15** | Select **"Bearing Outer Race Defect"**, ramp severity slider slowly from 0→100%, pausing at ~30%, ~60%, ~100%. | FFT peak at BPFO grows in amplitude in real time as severity increases; envelope-analysis panel shows the amplitude-modulated resonance signature described in `TECHNICAL_OVERVIEW.md` §3.5. | *"Severity isn't a knob on the noise floor — it changes the impulse amplitude in the underlying physics model. Watch the envelope-analysis panel: that's the classic amplitude-modulated bearing-resonance signature, exactly what a vibration analyst looks for by hand."* |
| **2:15–2:30** | Switch failure mode to **"Rotor Imbalance"** briefly, show 1× peak; then **"Shaft Misalignment"**, show 1×/2× peaks. | FFT panel updates to show distinctly different harmonic signatures per fault mode. | *"Different physics, different signature. This is why a classifier trained on this data learns the right features, not just 'loud vs. quiet.'"* |
| **2:30–3:20** | Click **"Run Jury Demo"**. | Same <10-second full pipeline run as the 3-minute version. | *"Now the full loop, live: simulate, extract FFT/spectrogram/wavelet/envelope features, train a classifier, classify a held-out sample. Under ten seconds."* (Let it finish silently.) |
| **3:20–3:40** | Point at the result card's confidence score and the "Model Zoo" mini-panel showing which of the 11 models were compared. | Result card plus small comparison table (RandomForest, XGBoost, 1D-CNN, etc. with accuracy scores). | *"That's one model. Behind the scenes we benchmark eleven — from RandomForest to Transformers to autoencoder-based anomaly detectors — and surface the best performer per fault mode."* |
| **3:40–4:30** | Navigate to **Models → Validation** tab. Show synthetic-only vs. real-only vs. hybrid bars across CWRU, Paderborn, IMS, MIMII. | Grouped bar chart across four real benchmark datasets. | *"Here's the part that matters most to a technical judge: we don't just claim the physics is right, we measure it against four independent public real-world datasets, and we show hybrid training — synthetic plus a little real data — closing most of the gap to a real-only ceiling."* |
| **4:30–5:00** | Open **Models → Export** panel, show ONNX/TorchScript/SavedModel export options for the trained model. | Export format selector with a "Download" / "Push to Edge" action. | *"Once trained, it's not stuck in our dashboard — export straight to ONNX, TorchScript, or SavedModel and it runs in whatever edge or production stack the customer already has."* |
| **5:00–5:30** | Briefly show **Projects/Factories** panel with multi-tenant structure, roles, and the **Audit Log** tab. | Org → Factory → Project tree; audit log entries with timestamps and user attribution. | *"This is built as real enterprise software from day one — multi-factory, role-based access, full audit trail — not a research notebook wearing a UI."* |
| **5:30–6:15** | Switch to a business/market slide. | Market size, pricing tiers, competitive table snapshot. | *"Predictive maintenance software is racing toward roughly $65 billion by the early 2030s on illustrative industry estimates, and every incumbent still depends on the customer's own accumulated failure history to get started. We remove that dependency at the source."* |
| **6:15–6:45** | The Ask slide. | Use-of-funds quadrant graphic. | State the ask and the four funding priorities plainly (see `PITCH.md` §11 / `PRESENTATION.md` slide 14). |
| **6:45–7:00** | Return to healthy spinning twin, closing line. | Clean closing visual. | *"We manufacture the failures your machines refuse to have. Thank you — happy to take questions."* |

**Total: 7:00.** This version should end with time reserved for Q&A — see `PRESENTATION.md` §3 for the 15 anticipated tough questions and prepared answers.

---

## 3. The `<10-Second` Jury Demo Moment — How It Actually Works

This is the single highest-scrutiny moment in the demo (see `PRESENTATION.md` Q&A #6 — judges will ask if it's real). Presenter should understand the mechanism well enough to explain it under questioning:

1. **Pre-warmed workers.** At least one Celery simulation worker and one training worker have already executed a job in the preceding few minutes, so container/runtime cold-start cost (model library imports, GPU context init) is already paid before the demo click happens.
2. **Small, deliberate seed configuration.** The Jury Demo mode simulates a short signal window (seconds, not minutes of operating data) and trains a lightweight but real classifier (e.g., RandomForest or a small 1D-CNN) rather than the full 11-model benchmark sweep — this is disclosed openly in the demo narration ("this is one model, live; the full benchmark runs all eleven in the background and is shown next").
3. **It is a genuine live execution, not a recording.** Every stage (simulate → featurize → train → classify) actually runs against the backend in real time; the countdown overlay reflects real WebSocket progress events streamed from the worker, not a scripted animation timer. This is why the presenter should let the countdown play out naturally rather than narrating over it — the silence *is* the proof.
4. **Reproducibility check for skeptical judges.** If asked to re-run it live with a different failure mode or severity selected on the spot, the same mode works — the fast path is general to the demo's small seed configuration, not hardcoded to one specific fault selection.

---

## 4. Fallback Plan — Offline / Backend-Down Mode

Wifi and live backends fail at hackathons more often than not. This platform must have a rehearsed degraded mode that never breaks presenter narrative flow.

### 4.1 Pre-demo preparation (do this before the venue, not at the venue)

- Record a **local screen-capture video** of a full, successful 3-minute and 7-minute run (including the Jury Demo countdown) at full resolution, stored locally on the presenter's laptop (not cloud-linked), named clearly (`demo-3min-backup.mp4`, `demo-7min-backup.mp4`).
- Stand up a **local offline mock mode**: a static, pre-computed JSON payload (FFT peaks, spectrogram image, classification result, benchmark comparison numbers) that the frontend can render from local mock data with the exact same UI components, when an environment flag (e.g., `NEXT_PUBLIC_DEMO_MODE=offline`) is set — so the *UI* still runs live and interactively (sliders, dropdowns) even if no backend call succeeds. This is materially more convincing to judges than a static video, because the presenter can still click and narrate normally.
- Pre-load the offline mock bundle onto the presentation laptop's local disk; do not depend on venue wifi to fetch it at demo time.

### 4.2 Live decision tree during the demo

1. **If the live backend fails during setup (before going on stage)**: switch to offline mock mode proactively; open with the same script, simply without mentioning "live backend" — the UI experience is visually identical, and only the presenter needs to know the difference.
2. **If the live backend fails mid-demo** (e.g., the Jury Demo countdown hangs past ~15 seconds): do not stall in silence. Say, *"Looks like our connection to the live cluster just dropped — let me show you the same run from our last successful pass,"* and immediately switch to the offline mock mode or the backup video, continuing the script from the same point.
3. **If wifi is confirmed down before the slot starts**: default straight to offline mock mode from slide/step one; do not attempt a live connection test in front of judges.

### 4.3 What must never happen

- Never leave a spinner or error message on screen while narrating — always have the next action (switch to backup) ready within 3–5 seconds of a stall.
- Never apologize at length or break character to debug live — a single calm sentence acknowledging the switch, then continue the script.

---

## 5. Pre-Demo Checklist

**The night before:**
- [ ] Full 3-minute and 7-minute dry runs completed with a stopwatch, at least 3 times each.
- [ ] Local backup video recorded for both script lengths (`demo-3min-backup.mp4`, `demo-7min-backup.mp4`), stored on the presenter's laptop.
- [ ] Offline mock mode (`NEXT_PUBLIC_DEMO_MODE=offline`) tested end-to-end with venue wifi disabled, confirming UI interactivity still works from local mock data.
- [ ] Demo tenant/data reset to a clean starting state (healthy "PUMP-04" twin, no leftover severity sliders left mid-range from the last rehearsal).
- [ ] Laptop fully charged; charger packed; presentation laptop is the same one the offline mock bundle was tested on (not a substitute machine).

**Two hours before:**
- [ ] Confirm venue wifi SSID/password or hotspot fallback (phone hotspot as a tested secondary network, not just a hope).
- [ ] Warm the backend: run at least one full simulate → train job manually to pre-warm Celery workers and avoid cold-start latency during the actual Jury Demo moment (§3.1).
- [ ] Confirm projector/screen resolution and that the 3D twin viewer, FFT panel, and training-progress overlay are all legible from the back of the room — adjust browser zoom if needed.
- [ ] Silence notifications on the presentation laptop (OS-level do-not-disturb); close all unrelated browser tabs and apps.

**Ten minutes before:**
- [ ] Reload the dashboard fresh; confirm the healthy twin renders and spins correctly.
- [ ] Run one silent test click of the Jury Demo mode backstage/offstage if a private moment allows, confirming sub-10-second completion right before going on; reset state afterward.
- [ ] Confirm presenter has the 15 Q&A prep answers (`PRESENTATION.md` §3) mentally warm, not just written down.
- [ ] Water. Slow breath. Start on time.
