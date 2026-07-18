// ---------------------------------------------------------------------------
// Offline synthetic-data engine.
//
// This module makes the entire frontend demoable with the backend fully
// down: every /api/v1/* call has a mock counterpart here that synthesizes
// physically-plausible vibration signals (sums of shaft-harmonic sines,
// bearing-fault impulse trains, broadband noise, etc.), runs a real FFT
// on them, and fabricates classification / training results that move
// sensibly with the input sliders (severity up -> confidence up, RUL down).
// ---------------------------------------------------------------------------
import {
  AssistantExplainRequest,
  AssistantExplanation,
  BearingFrequencies,
  DemoRequest,
  DemoResponse,
  EmbeddingPoint,
  EnvelopeData,
  FailureId,
  FFTData,
  HealthResponse,
  InferRequest,
  InferResponse,
  MachineId,
  MachinesResponse,
  FailuresResponse,
  ModelResult,
  ModelsResponse,
  RiskLevel,
  SimulateFeaturesResponse,
  SimulateMeta,
  SimulateRequest,
  SimulateResponse,
  SpectrogramData,
  TrainRequest,
  TrainResponse,
  WsStreamFrame,
} from "./types";
import { FAILURE_MAP, FAILURES, MACHINE_MAP, MACHINES } from "./failures";

// ---------------------------------------------------------------------------
// Deterministic seeded PRNG (mulberry32 fed by a string hash) so identical
// slider configurations reproduce identical-looking signals — nicer UX than
// pure Math.random() jitter on every re-render.
// ---------------------------------------------------------------------------
function hashString(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng(seedInput: unknown) {
  const seed = hashString(JSON.stringify(seedInput));
  const rand = mulberry32(seed);
  const gaussian = () => {
    // Box-Muller
    const u1 = Math.max(rand(), 1e-9);
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  return { rand, gaussian };
}

const artificialDelay = (ms = 260) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Signal generation — the physics core
// ---------------------------------------------------------------------------
const DEFAULT_SIM: SimulateRequest = {
  machine_type: "motor",
  failure_mode: "healthy",
  severity: 0.5,
  rpm: 1780,
  load: 0.5,
  noise_level: 0.15,
  temperature_ambient: 25,
  sampling_rate: 10000,
  duration: 1.0,
  sensor_placement: "drive_end_radial",
  operating_mode: "nominal",
};

export function fillSimulateDefaults(req: Partial<SimulateRequest>): SimulateRequest {
  return { ...DEFAULT_SIM, ...req };
}

const MAX_SAMPLES = 20000; // keep client-side FFT/spectrogram snappy

function bearingFrequencies(shaftFreq: number): BearingFrequencies {
  // Fixed generic bearing geometry (n=9 balls, d/D=0.2, contact angle=0)
  const n = 9;
  const ratio = 0.2;
  return {
    bpfo: +(0.5 * n * shaftFreq * (1 - ratio)).toFixed(3),
    bpfi: +(0.5 * n * shaftFreq * (1 + ratio)).toFixed(3),
    bsf: +((1 / (2 * ratio)) * shaftFreq * (1 - ratio * ratio)).toFixed(3),
    ftf: +(0.5 * shaftFreq * (1 - ratio)).toFixed(3),
  };
}

export function buildSimulateMeta(req: SimulateRequest): SimulateMeta {
  const shaftFreq = req.rpm / 60;
  const gearTeeth = 24;
  const n_samples = Math.min(Math.round(req.duration * req.sampling_rate), MAX_SAMPLES);
  return {
    machine_type: req.machine_type,
    failure_mode: req.failure_mode,
    severity: req.severity,
    rpm: req.rpm,
    shaft_freq: +shaftFreq.toFixed(3),
    sampling_rate: req.sampling_rate,
    duration: req.duration,
    n_samples,
    temperature: +(req.temperature_ambient + req.severity * 28 + req.load * 6).toFixed(1),
    bearing_frequencies: bearingFrequencies(shaftFreq),
    gmf: +(shaftFreq * gearTeeth).toFixed(3),
  };
}

/** Core synthetic vibration signal generator — sum of shaft harmonics +
 * failure-specific signature components + broadband noise. */
export function generateSignal(reqIn: Partial<SimulateRequest>): { time: number[]; signal: number[]; meta: SimulateMeta } {
  const req = fillSimulateDefaults(reqIn);
  const meta = buildSimulateMeta(req);
  const fs = req.sampling_rate;
  const N = meta.n_samples;
  const shaft = meta.shaft_freq;
  const { bpfo, bpfi, bsf } = meta.bearing_frequencies;
  const gmf = meta.gmf;
  const sev = req.severity;
  const loadAmp = 0.6 + req.load * 0.8;
  const { gaussian } = makeRng(req);

  const time = new Array<number>(N);
  const signal = new Array<number>(N);

  // Baseline healthy harmonics
  const A1 = loadAmp * 1.0;
  const A2 = loadAmp * 0.18;

  for (let i = 0; i < N; i++) {
    const t = i / fs;
    time[i] = t;

    let x = A1 * Math.sin(2 * Math.PI * shaft * t) + A2 * Math.sin(2 * Math.PI * 2 * shaft * t + 0.4);

    switch (req.failure_mode) {
      case "bearing_defect": {
        // Impulse train at BPFO, amplitude-modulated high-frequency resonance carrier
        const carrier = 2200;
        const impulse = Math.pow(Math.max(0, Math.sin(Math.PI * bpfo * t)), 24);
        x += sev * 2.2 * loadAmp * impulse * Math.sin(2 * Math.PI * carrier * t);
        x += sev * 0.4 * loadAmp * Math.sin(2 * Math.PI * bpfi * t);
        x += sev * 0.25 * loadAmp * Math.sin(2 * Math.PI * bsf * t);
        break;
      }
      case "rotor_imbalance": {
        // Dominant, clean 1x growth (energy ~ speed^2 conceptually, simplified)
        x += sev * 2.6 * loadAmp * Math.sin(2 * Math.PI * shaft * t);
        break;
      }
      case "shaft_misalignment": {
        x += sev * 2.0 * loadAmp * Math.sin(2 * Math.PI * 2 * shaft * t + 0.8);
        x += sev * 1.0 * loadAmp * Math.sin(2 * Math.PI * 3 * shaft * t);
        break;
      }
      case "broken_gear_tooth": {
        const impulse = Math.pow(Math.max(0, Math.sin(Math.PI * shaft * t)), 30);
        x += sev * 3.0 * loadAmp * impulse * Math.sin(2 * Math.PI * gmf * t);
        x += sev * 0.5 * loadAmp * Math.sin(2 * Math.PI * (gmf - shaft) * t);
        x += sev * 0.5 * loadAmp * Math.sin(2 * Math.PI * (gmf + shaft) * t);
        break;
      }
      case "cavitation": {
        // Broadband high-frequency stochastic energy (no strong harmonic structure)
        let hf = 0;
        for (let k = 0; k < 6; k++) {
          const f = 2000 + k * 900 + gaussian() * 150;
          hf += Math.sin(2 * Math.PI * f * t + gaussian());
        }
        x += sev * 0.9 * loadAmp * (hf / 6) + sev * 0.6 * gaussian();
        break;
      }
      case "looseness": {
        let harmonics = 0;
        for (let h = 1; h <= 6; h++) {
          harmonics += (1 / h) * Math.sin(2 * Math.PI * h * shaft * t + h * 0.3);
        }
        x += sev * 1.8 * loadAmp * harmonics;
        // asymmetric clipping signature
        if (x > 0) x = x * (1 - 0.15 * sev);
        break;
      }
      case "bent_shaft": {
        x += sev * 1.6 * loadAmp * Math.sin(2 * Math.PI * shaft * t);
        x += sev * 1.1 * loadAmp * Math.sin(2 * Math.PI * 2 * shaft * t + 1.4);
        x += sev * 0.3 * loadAmp * Math.sin(2 * Math.PI * 0.15 * t); // slow thermal drift
        break;
      }
      case "lubrication_degradation": {
        let hf = 0;
        for (let k = 0; k < 4; k++) {
          const f = 1000 + k * 700 + gaussian() * 100;
          hf += Math.sin(2 * Math.PI * f * t + gaussian());
        }
        x += sev * 0.7 * loadAmp * (hf / 4) + sev * 0.5 * gaussian() * 0.5;
        break;
      }
      case "rotor_rub": {
        x += sev * 1.4 * loadAmp * Math.sin(2 * Math.PI * 0.5 * shaft * t);
        x += sev * 1.0 * loadAmp * Math.sin(2 * Math.PI * 1.5 * shaft * t);
        // sporadic impact transients
        const impactPhase = (t * shaft) % 1;
        if (impactPhase < 0.02) {
          x += sev * 3.0 * Math.exp(-impactPhase * 200) * (gaussian() * 0.5 + 1);
        }
        break;
      }
      case "electrical_imbalance": {
        const lineFreq = 60;
        const slip = 0.03;
        const sidebandSpacing = 2 * slip * lineFreq;
        x += sev * 1.5 * loadAmp * Math.sin(2 * Math.PI * 2 * lineFreq * t) *
          (1 + 0.5 * Math.sin(2 * Math.PI * sidebandSpacing * t));
        break;
      }
      case "healthy":
      default:
        break;
    }

    // Broadband measurement + process noise
    x += req.noise_level * 0.8 * gaussian();

    signal[i] = x;
  }

  return { time, signal, meta };
}

// ---------------------------------------------------------------------------
// FFT (radix-2 Cooley-Tukey, iterative, zero-padded to next power of two)
// ---------------------------------------------------------------------------
function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

function fftInPlace(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  // bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curWr = 1;
      let curWi = 0;
      for (let k = 0; k < len / 2; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + len / 2] * curWr - im[i + k + len / 2] * curWi;
        const vIm = re[i + k + len / 2] * curWi + im[i + k + len / 2] * curWr;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + len / 2] = uRe - vRe;
        im[i + k + len / 2] = uIm - vIm;
        const nextWr = curWr * wr - curWi * wi;
        const nextWi = curWr * wi + curWi * wr;
        curWr = nextWr;
        curWi = nextWi;
      }
    }
  }
}

function magnitudeSpectrum(signal: number[], fs: number): { freq: number[]; magnitude: number[] } {
  const N = nextPow2(signal.length);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  // Hann window to reduce spectral leakage
  for (let i = 0; i < signal.length; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (signal.length - 1 || 1));
    re[i] = signal[i] * w;
  }
  fftInPlace(re, im);
  const half = N / 2;
  const freq = new Array<number>(half);
  const magnitude = new Array<number>(half);
  const scale = 2 / (N * 0.5); // rough window-power compensation
  for (let k = 0; k < half; k++) {
    freq[k] = (k * fs) / N;
    magnitude[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]) * scale;
  }
  return { freq, magnitude };
}

/** Downsample (x,y) series for chart perf while preserving peaks (max-per-bucket LOD). */
function decimatePeakPreserving(x: number[], y: number[], maxPoints: number): { x: number[]; y: number[] } {
  if (x.length <= maxPoints) return { x, y };
  const bucketSize = Math.ceil(x.length / maxPoints);
  const outX: number[] = [];
  const outY: number[] = [];
  for (let i = 0; i < x.length; i += bucketSize) {
    let maxIdx = i;
    for (let j = i; j < Math.min(i + bucketSize, x.length); j++) {
      if (y[j] > y[maxIdx]) maxIdx = j;
    }
    outX.push(x[maxIdx]);
    outY.push(y[maxIdx]);
  }
  return { x: outX, y: outY };
}

export function computeFFTData(signal: number[], fs: number, maxPoints = 1200): FFTData {
  const { freq, magnitude } = magnitudeSpectrum(signal, fs);
  const nyquistCut = Math.floor(freq.length); // already half spectrum
  const { x, y } = decimatePeakPreserving(freq.slice(0, nyquistCut), magnitude.slice(0, nyquistCut), maxPoints);
  return { freq: x, magnitude: y };
}

function computeEnvelopeData(signal: number[], fs: number, meta: SimulateMeta, maxPoints = 1200): EnvelopeData {
  const mean = signal.reduce((a, b) => a + b, 0) / signal.length;
  const rectified = signal.map((v) => Math.abs(v - mean));
  const { freq, magnitude } = magnitudeSpectrum(rectified, fs);
  const { x, y } = decimatePeakPreserving(freq, magnitude, maxPoints);
  const nyquist = fs / 2;
  const defect_markers: Record<string, number> = {};
  const candidates: Record<string, number> = {
    shaft: meta.shaft_freq,
    "2x_shaft": meta.shaft_freq * 2,
    bpfo: meta.bearing_frequencies.bpfo,
    bpfi: meta.bearing_frequencies.bpfi,
    bsf: meta.bearing_frequencies.bsf,
    ftf: meta.bearing_frequencies.ftf,
    gmf: meta.gmf,
  };
  Object.entries(candidates).forEach(([k, v]) => {
    if (v < nyquist) defect_markers[k] = +v.toFixed(2);
  });
  return { freq: x, magnitude: y, defect_markers };
}

function computeSpectrogram(signal: number[], fs: number): SpectrogramData {
  const nperseg = 256;
  if (signal.length < nperseg * 2) {
    // Too short — return a minimal single-column spectrogram
    const { freq, magnitude } = magnitudeSpectrum(signal, fs);
    return { freq, time: [0], power: magnitude.map((m) => [m]) };
  }
  const maxTimeBins = 70;
  let hop = Math.max(16, Math.floor(nperseg / 4));
  let nBins = Math.floor((signal.length - nperseg) / hop) + 1;
  if (nBins > maxTimeBins) {
    hop = Math.floor((signal.length - nperseg) / maxTimeBins);
    nBins = Math.floor((signal.length - nperseg) / hop) + 1;
  }

  const freqLen = nperseg / 2;
  const power: number[][] = Array.from({ length: freqLen }, () => new Array(nBins).fill(0));
  const timeAxis: number[] = [];
  const freqAxis = Array.from({ length: freqLen }, (_, k) => (k * fs) / nperseg);

  for (let b = 0; b < nBins; b++) {
    const start = b * hop;
    const windowSlice = signal.slice(start, start + nperseg);
    const re = new Float64Array(nperseg);
    const im = new Float64Array(nperseg);
    for (let i = 0; i < nperseg; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (nperseg - 1));
      re[i] = (windowSlice[i] ?? 0) * w;
    }
    fftInPlace(re, im);
    for (let k = 0; k < freqLen; k++) {
      power[k][b] = Math.sqrt(re[k] * re[k] + im[k] * im[k]) * (2 / nperseg);
    }
    timeAxis.push((start + nperseg / 2) / fs);
  }

  return { freq: freqAxis, time: timeAxis, power };
}

export function computeStats(signal: number[]): Record<string, number> {
  const n = signal.length;
  const mean = signal.reduce((a, b) => a + b, 0) / n;
  const variance = signal.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  const std = Math.sqrt(variance);
  const rms = Math.sqrt(signal.reduce((a, b) => a + b * b, 0) / n);
  const peak = Math.max(...signal.map((v) => Math.abs(v)));
  const crest_factor = peak / (rms || 1e-9);
  const kurtosis =
    signal.reduce((a, b) => a + (b - mean) ** 4, 0) / n / (variance * variance || 1e-9) - 3;
  const skewness = signal.reduce((a, b) => a + (b - mean) ** 3, 0) / n / (std ** 3 || 1e-9);
  return {
    mean: +mean.toFixed(4),
    std: +std.toFixed(4),
    rms: +rms.toFixed(4),
    peak: +peak.toFixed(4),
    crest_factor: +crest_factor.toFixed(3),
    kurtosis: +kurtosis.toFixed(3),
    skewness: +skewness.toFixed(3),
  };
}

// ---------------------------------------------------------------------------
// Endpoint mocks
// ---------------------------------------------------------------------------
export async function mockHealth(): Promise<HealthResponse> {
  await artificialDelay(120);
  // The offline mock engine is always "ready" — no warm-train to wait on.
  return { status: "ok", version: "mock-0.0.0", model_ready: true, torch: false };
}

export async function mockMachines(): Promise<MachinesResponse> {
  await artificialDelay(120);
  return { machines: MACHINES };
}

export async function mockFailures(): Promise<FailuresResponse> {
  await artificialDelay(120);
  return { failures: FAILURES };
}

export async function mockSimulate(reqIn: Partial<SimulateRequest>): Promise<SimulateResponse> {
  await artificialDelay(220);
  const { time, signal, meta } = generateSignal(reqIn);
  return { meta, time, signal, units: "mm/s" };
}

export async function mockSimulateFeatures(reqIn: Partial<SimulateRequest>): Promise<SimulateFeaturesResponse> {
  await artificialDelay(340);
  const { time, signal, meta } = generateSignal(reqIn);
  const fft = computeFFTData(signal, meta.sampling_rate);
  const envelope = computeEnvelopeData(signal, meta.sampling_rate, meta);
  const spectrogram = computeSpectrogram(signal, meta.sampling_rate);
  const stats = computeStats(signal);
  return {
    meta,
    time: { t: decimatePeakPreserving(time, signal, 3000).x, signal: decimatePeakPreserving(time, signal, 3000).y },
    fft,
    envelope,
    spectrogram,
    stats,
  };
}

const SEVERITY_STAGE = (sev: number): string => {
  if (sev < 0.15) return "healthy";
  if (sev < 0.35) return "early";
  if (sev < 0.6) return "developing";
  if (sev < 0.85) return "severe";
  return "critical";
};

const RECOMMENDATIONS: Record<FailureId, (sev: number) => string> = {
  healthy: () => "No action required. Continue standard condition-monitoring interval.",
  bearing_defect: (s) =>
    s > 0.6
      ? "Schedule immediate bearing replacement at next planned downtime; risk of secondary shaft/housing damage."
      : "Increase vibration monitoring frequency and plan bearing replacement within the next maintenance window.",
  rotor_imbalance: (s) =>
    s > 0.6 ? "Perform field balancing urgently — high 1x amplitude risks coupling and seal damage." : "Schedule rotor balancing at next opportunity.",
  shaft_misalignment: (s) =>
    s > 0.6 ? "Realign coupling immediately — laser alignment recommended before next start." : "Add laser alignment check to upcoming maintenance.",
  broken_gear_tooth: () => "Stop and inspect gearbox as soon as safely possible — tooth fracture risks cascading gear-train failure.",
  cavitation: (s) => (s > 0.5 ? "Check NPSH margin and suction conditions; reduce throttling immediately." : "Monitor suction pressure trend; verify NPSH margin."),
  looseness: (s) => (s > 0.5 ? "Inspect and re-torque foundation/mounting bolts urgently." : "Add bolt-torque check to next PM round."),
  bent_shaft: () => "Verify shaft runout with dial indicator; plan shaft straightening or replacement.",
  lubrication_degradation: (s) => (s > 0.5 ? "Replace lubricant and inspect for contamination immediately." : "Schedule lubricant analysis and top-off."),
  rotor_rub: () => "Stop unit — rotor-to-stator contact risk is severe; inspect clearances before restart.",
  electrical_imbalance: (s) => (s > 0.5 ? "Check supply voltage balance and motor windings urgently." : "Verify phase voltages at next electrical PM."),
};

function classificationFromKnownFailure(meta: SimulateMeta, noiseLevel: number): {
  prediction: FailureId;
  confidence: number;
  probabilities: Record<string, number>;
} {
  const { rand } = makeRng({ ...meta, tag: "classify" });
  const baseConfidence = 0.62 + meta.severity * 0.34 - noiseLevel * 0.22;
  const confidence = Math.min(0.99, Math.max(0.35, baseConfidence + (rand() - 0.5) * 0.06));

  const others = FAILURES.map((f) => f.id).filter((id) => id !== meta.failure_mode);
  const remaining = 1 - confidence;
  const weights = others.map(() => rand() + 0.05);
  const wSum = weights.reduce((a, b) => a + b, 0);
  const probabilities: Record<string, number> = { [meta.failure_mode]: +confidence.toFixed(4) };
  others.forEach((id, i) => {
    probabilities[id] = +((weights[i] / wSum) * remaining).toFixed(4);
  });
  return { prediction: meta.failure_mode, confidence, probabilities };
}

function classificationFromRawSignal(signal: number[], fs: number): {
  prediction: FailureId;
  confidence: number;
  probabilities: Record<string, number>;
  dominant: number[];
} {
  const stats = computeStats(signal);
  const { freq, magnitude } = magnitudeSpectrum(signal, fs);
  // find top 3 peaks
  const peaks = freq
    .map((f, i) => ({ f, m: magnitude[i] }))
    .filter((p) => p.f > 1)
    .sort((a, b) => b.m - a.m)
    .slice(0, 5);
  const dominant = peaks.slice(0, 3).map((p) => +p.f.toFixed(2));

  // crude heuristic rule-scoring per failure class
  const scores: Record<FailureId, number> = {
    healthy: 1.2 - stats.kurtosis * 0.1 - stats.crest_factor * 0.05,
    bearing_defect: stats.kurtosis * 0.9 + stats.crest_factor * 0.4,
    rotor_imbalance: peaks[0]?.m ? peaks[0].m * 0.8 : 0,
    shaft_misalignment: peaks[1]?.m ? peaks[1].m * 0.6 : 0,
    broken_gear_tooth: stats.kurtosis * 0.7,
    cavitation: stats.std * 0.5,
    looseness: peaks.length * 0.3,
    bent_shaft: stats.mean !== 0 ? Math.abs(stats.mean) * 2 : 0.1,
    lubrication_degradation: stats.std * 0.3,
    rotor_rub: stats.crest_factor * 0.5,
    electrical_imbalance: 0.2,
  };
  const entries = Object.entries(scores) as [FailureId, number][];
  const maxScore = Math.max(...entries.map(([, v]) => v), 0.001);
  const expScores = entries.map(([k, v]) => [k, Math.exp((v / maxScore) * 3)] as [FailureId, number]);
  const sumExp = expScores.reduce((a, [, v]) => a + v, 0);
  const probabilities: Record<string, number> = {};
  expScores.forEach(([k, v]) => (probabilities[k] = +(v / sumExp).toFixed(4)));
  const prediction = (expScores.sort((a, b) => b[1] - a[1])[0]?.[0] ?? "healthy") as FailureId;
  const confidence = probabilities[prediction] ?? 0.5;
  return { prediction, confidence, probabilities, dominant };
}

export async function mockInfer(reqIn: InferRequest): Promise<InferResponse> {
  await artificialDelay(420);
  const t0 = performance.now?.() ?? Date.now();

  let prediction: FailureId;
  let confidence: number;
  let probabilities: Record<string, number>;
  let dominant: number[];
  let meta: SimulateMeta;
  let severity: number;

  if (reqIn.machine_type && reqIn.failure_mode) {
    const gen = generateSignal(reqIn);
    meta = gen.meta;
    severity = meta.severity;
    const cls = classificationFromKnownFailure(meta, reqIn.noise_level ?? 0.15);
    prediction = cls.prediction;
    confidence = cls.confidence;
    probabilities = cls.probabilities;
    dominant = [meta.shaft_freq, meta.shaft_freq * 2, meta.bearing_frequencies.bpfo].map((v) => +v.toFixed(2));
  } else if (reqIn.signal && reqIn.signal.length > 8) {
    const fs = reqIn.sampling_rate ?? 10000;
    meta = buildSimulateMeta(fillSimulateDefaults({ sampling_rate: fs, duration: reqIn.signal.length / fs }));
    const cls = classificationFromRawSignal(reqIn.signal, fs);
    prediction = cls.prediction;
    confidence = cls.confidence;
    probabilities = cls.probabilities;
    dominant = cls.dominant;
    severity = Math.min(1, confidence);
  } else {
    // Fallback synthetic healthy sample
    const gen = generateSignal({});
    meta = gen.meta;
    const cls = classificationFromKnownFailure(meta, 0.15);
    prediction = cls.prediction;
    confidence = cls.confidence;
    probabilities = cls.probabilities;
    dominant = [meta.shaft_freq];
    severity = meta.severity;
  }

  const failureMeta = FAILURE_MAP[prediction] ?? FAILURE_MAP.healthy;
  const stage = SEVERITY_STAGE(severity);
  const estHours = Math.max(4, Math.round(4200 * Math.pow(1 - severity, 2.2) + 40));
  const ciLow = Math.round(estHours * 0.65);
  const ciHigh = Math.round(estHours * 1.35);
  const riskScore = Math.round(Math.min(100, severity * 70 + confidence * 30));
  const riskLevel: RiskLevel = riskScore > 80 ? "critical" : riskScore > 55 ? "high" : riskScore > 30 ? "medium" : "low";

  const t1 = performance.now?.() ?? Date.now();

  return {
    prediction,
    confidence: +confidence.toFixed(4),
    probabilities,
    severity_estimate: +severity.toFixed(3),
    physics: {
      dominant_frequencies: dominant,
      interpretation: failureMeta.physics,
      matched_signatures:
        prediction === "healthy"
          ? ["1x harmonic within baseline tolerance"]
          : [`Peak near ${dominant[0] ?? "?"} Hz`, failureMeta.physics.split(".")[0]],
    },
    rul: {
      estimated_hours: estHours,
      confidence_interval: [ciLow, ciHigh],
      degradation_stage: stage,
    },
    risk: { score: riskScore, level: riskLevel },
    recommendation: (RECOMMENDATIONS[prediction] ?? RECOMMENDATIONS.healthy)(severity),
    latency_ms: Math.max(8, Math.round(t1 - t0)),
  };
}

export async function mockAssistantExplain(req: AssistantExplainRequest): Promise<AssistantExplanation> {
  await artificialDelay(300);
  const fid = (req.prediction in FAILURE_MAP ? req.prediction : "healthy") as FailureId;
  const meta = FAILURE_MAP[fid];
  const machine = MACHINE_MAP[req.machine_type] ?? MACHINE_MAP.motor;
  const pct = Math.round(req.confidence * 100);
  const sevPct = Math.round(req.severity * 100);
  return {
    explanation: `The model classified this ${machine.name.toLowerCase()} signal as "${meta.name}" with ${pct}% confidence, estimating a severity level of ${sevPct}%.`,
    physical_interpretation: meta.physics,
    maintenance: (RECOMMENDATIONS[fid] ?? RECOMMENDATIONS.healthy)(req.severity),
    rul_text:
      req.severity > 0.7
        ? "Remaining useful life is short — this asset should be prioritized in the next maintenance cycle."
        : req.severity > 0.35
        ? "Remaining useful life is moderate — plan intervention within the coming weeks."
        : "Remaining useful life is long — no immediate action required beyond routine monitoring.",
    risk_text:
      req.severity > 0.7
        ? "Operational risk is elevated; unplanned downtime is plausible if left unaddressed."
        : "Operational risk is currently contained under normal operating conditions.",
  };
}

export async function mockDemo(req: DemoRequest): Promise<DemoResponse> {
  const start = performance.now?.() ?? Date.now();
  await artificialDelay(500);
  const failure_mode = req.failure_mode ?? "bearing_defect";
  const severity = req.severity ?? 0.72;
  const simReq: Partial<SimulateRequest> = {
    failure_mode,
    severity,
    machine_type: "motor",
    rpm: MACHINE_MAP.motor.default_rpm,
  };
  const { time, signal, meta } = generateSignal(simReq);
  const fft = computeFFTData(signal, meta.sampling_rate);
  const envelope = computeEnvelopeData(signal, meta.sampling_rate, meta);
  const infer = await mockInfer(fillSimulateDefaults(simReq));
  const assistant = await mockAssistantExplain({
    prediction: infer.prediction,
    confidence: infer.confidence,
    severity: infer.severity_estimate,
    machine_type: "motor",
  });
  const end = performance.now?.() ?? Date.now();

  const { x: tX, y: tY } = decimatePeakPreserving(time, signal, 2500);

  return {
    meta,
    time: tX,
    signal: tY,
    fft,
    envelope,
    prediction: infer.prediction,
    confidence: infer.confidence,
    probabilities: infer.probabilities,
    severity_estimate: infer.severity_estimate,
    physics: infer.physics,
    rul: infer.rul,
    risk: infer.risk,
    recommendation: infer.recommendation,
    assistant,
    elapsed_ms: Math.round(end - start),
  };
}

const MODEL_NAMES = [
  "Random Forest",
  "Gradient Boosting",
  "XGBoost",
  "SVM (RBF)",
  "k-Nearest Neighbors",
  "Logistic Regression",
  "MLP",
  "CNN-1D",
  "LSTM",
  "GRU",
  "Transformer",
];

function buildConfusionMatrix(labels: string[], accuracy: number, rng: () => number): number[][] {
  const n = labels.length;
  const perClass = 40;
  return labels.map((_, i) => {
    const row = new Array(n).fill(0);
    let correct = Math.round(perClass * (accuracy + (rng() - 0.5) * 0.06));
    correct = Math.max(0, Math.min(perClass, correct));
    row[i] = correct;
    let remaining = perClass - correct;
    const others = labels.map((_, idx) => idx).filter((idx) => idx !== i);
    others.forEach((idx, k) => {
      const share = k === others.length - 1 ? remaining : Math.round((remaining / others.length) * rng() * 1.4);
      row[idx] = Math.max(0, Math.min(remaining, share));
      remaining -= row[idx];
    });
    if (remaining > 0) row[i] += remaining;
    return row;
  });
}

function buildRocCurve(auc: number, rng: () => number) {
  const points = 20;
  const fpr: number[] = [];
  const tpr: number[] = [];
  for (let i = 0; i <= points; i++) {
    const x = i / points;
    fpr.push(+x.toFixed(3));
    // concave curve bowing toward the given AUC
    const y = Math.min(1, Math.pow(x, 1 - auc) + rng() * 0.015);
    tpr.push(+Math.max(x * 0.2, y).toFixed(3));
  }
  tpr[0] = 0;
  tpr[points] = 1;
  fpr[0] = 0;
  fpr[points] = 1;
  return { fpr, tpr, auc: +auc.toFixed(4) };
}

function buildPrCurve(ap: number, rng: () => number) {
  const points = 20;
  const precision: number[] = [];
  const recall: number[] = [];
  for (let i = 0; i <= points; i++) {
    const r = i / points;
    recall.push(+r.toFixed(3));
    const p = Math.max(0.05, ap - r * (1 - ap) * 0.9 + (rng() - 0.5) * 0.03);
    precision.push(+Math.min(1, p).toFixed(3));
  }
  return { precision, recall, ap: +ap.toFixed(4) };
}

export async function mockTrain(req: TrainRequest): Promise<TrainResponse> {
  const models = req.models?.length ? req.models : MODEL_NAMES;
  await artificialDelay(600);
  const labels = FAILURES.map((f) => f.id);
  const { rand } = makeRng(req);

  const results: ModelResult[] = models.map((model, idx) => {
    const seedRng = makeRng({ model, idx, req }).rand;
    // Give deep-learning-sounding names a slight edge, just for flavor
    const isDeep = /LSTM|GRU|CNN|Transformer|MLP/i.test(model);
    const baseAcc = (isDeep ? 0.91 : 0.86) + seedRng() * 0.07;
    const accuracy = Math.min(0.995, baseAcc);
    const precision = Math.min(0.995, accuracy - 0.01 + seedRng() * 0.02);
    const recall = Math.min(0.995, accuracy - 0.015 + seedRng() * 0.02);
    const f1 = +((2 * precision * recall) / (precision + recall)).toFixed(4);
    const train_time_ms = Math.round((isDeep ? 8000 : 1200) + seedRng() * (isDeep ? 6000 : 2000));
    const model_size_kb = Math.round((isDeep ? 4200 : 600) + seedRng() * (isDeep ? 8000 : 1400));
    const inference_ms = +((isDeep ? 4.5 : 0.8) + seedRng() * 2).toFixed(2);
    return {
      model,
      accuracy: +accuracy.toFixed(4),
      precision: +precision.toFixed(4),
      recall: +recall.toFixed(4),
      f1,
      train_time_ms,
      model_size_kb,
      inference_ms,
      confusion_matrix: buildConfusionMatrix(labels, accuracy, seedRng),
      labels,
      roc: buildRocCurve(Math.min(0.999, accuracy + 0.03), seedRng),
      pr: buildPrCurve(Math.min(0.999, accuracy + 0.01), seedRng),
    };
  });

  const best_model = results.reduce((best, r) => (r.f1 > best.f1 ? r : best), results[0]).model;

  // 2D embedding scatter: cluster per class then jitter
  const points: EmbeddingPoint[] = [];
  const perClass = Math.max(6, Math.min(30, Math.round(req.n_samples_per_class / 20)));
  labels.forEach((label, ci) => {
    const angle = (ci / labels.length) * Math.PI * 2;
    const cx = Math.cos(angle) * 6;
    const cy = Math.sin(angle) * 6;
    for (let p = 0; p < perClass; p++) {
      const jr = makeRng({ label, p, req }).rand;
      points.push({
        x: +(cx + (jr() - 0.5) * 3.2).toFixed(3),
        y: +(cy + (jr() - 0.5) * 3.2).toFixed(3),
        label,
      });
    }
  });

  return {
    run_id: `run_${Date.now().toString(36)}_${Math.round(rand() * 1e4)}`,
    results,
    best_model,
    embeddings: { method: "t-SNE", points },
  };
}

export async function mockModels(): Promise<ModelsResponse> {
  await artificialDelay(200);
  const now = Date.now();
  return {
    models: MODEL_NAMES.map((name, i) => {
      const rng = makeRng({ name, i }).rand;
      const isDeep = /LSTM|GRU|CNN|Transformer|MLP/i.test(name);
      return {
        id: `mdl_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
        name,
        type: isDeep ? "deep-learning" : "classical-ml",
        accuracy: +((isDeep ? 0.92 : 0.87) + rng() * 0.06).toFixed(4),
        size_kb: Math.round((isDeep ? 4500 : 700) + rng() * 6000),
        created_at: new Date(now - i * 86400000 * 1.7).toISOString(),
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// WebSocket-stream mock — synthesizes ~20 frames/sec client-side.
// ---------------------------------------------------------------------------
export interface MockStreamHandle {
  stop: () => void;
}

export function startMockStream(
  params: Partial<SimulateRequest>,
  onFrame: (frame: WsStreamFrame) => void,
  hz = 20
): MockStreamHandle {
  const req = fillSimulateDefaults(params);
  const shaft = req.rpm / 60;
  const { gaussian } = makeRng({ ...req, tag: "stream" });
  let t = 0;
  const dt = 1 / hz;
  const cls = classificationFromKnownFailure(buildSimulateMeta(req), req.noise_level);

  const interval = setInterval(() => {
    t += dt;
    let value =
      Math.sin(2 * Math.PI * shaft * t) * (0.6 + req.load * 0.6) +
      req.severity * Math.sin(2 * Math.PI * shaft * 4 * t) * 0.5 +
      req.noise_level * gaussian() * 0.5;
    onFrame({
      t,
      value: +value.toFixed(4),
      prediction: cls.prediction,
      confidence: +Math.min(0.99, Math.max(0.3, cls.confidence + (gaussian() * 0.01))).toFixed(4),
    });
  }, 1000 / hz);

  return { stop: () => clearInterval(interval) };
}
