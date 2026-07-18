// ---------------------------------------------------------------------------
// Shared TypeScript contracts mirroring the backend API (/api/v1/*).
// Keep these in sync with the FastAPI schemas on the backend team's side.
// ---------------------------------------------------------------------------

export type MachineId = "motor" | "pump" | "fan" | "gearbox" | "compressor";

export type FailureId =
  | "healthy"
  | "bearing_defect"
  | "rotor_imbalance"
  | "shaft_misalignment"
  | "broken_gear_tooth"
  | "cavitation"
  | "looseness"
  | "bent_shaft"
  | "lubrication_degradation"
  | "rotor_rub"
  | "electrical_imbalance";

export type SeverityBand = "none" | "low" | "medium" | "high" | "critical";
export type RiskLevel = "low" | "medium" | "high" | "critical";
// These MUST match backend vocabulary (app/core/constants.py) or the twin
// silently falls back to default gain/mode and the controls appear inert.
export type OperatingMode = "idle" | "nominal" | "full_load" | "startup" | "overload";
export type SensorPlacement = "drive_end_radial" | "non_drive_end_radial" | "axial" | "casing" | "base";

export interface HealthResponse {
  status: "ok" | string;
  version: string;
  model_ready?: boolean;
  torch?: boolean;
}

export interface MachineMeta {
  id: MachineId;
  name: string;
  description: string;
  default_rpm: number;
  icon: string;
}

export interface MachinesResponse {
  machines: MachineMeta[];
}

export interface FailureMeta {
  id: FailureId;
  name: string;
  description: string;
  physics: string;
  severity_band: SeverityBand;
}

export interface FailuresResponse {
  failures: FailureMeta[];
}

export interface SimulateRequest {
  machine_type: MachineId;
  failure_mode: FailureId;
  severity: number; // 0-1
  rpm: number;
  load: number; // 0-1
  noise_level: number; // 0-1
  temperature_ambient: number;
  sampling_rate: number;
  duration: number;
  sensor_placement: SensorPlacement;
  operating_mode: OperatingMode;
}

export interface BearingFrequencies {
  bpfo: number;
  bpfi: number;
  bsf: number;
  ftf: number;
}

export interface SimulateMeta {
  machine_type: MachineId;
  failure_mode: FailureId;
  severity: number;
  rpm: number;
  shaft_freq: number;
  sampling_rate: number;
  duration: number;
  n_samples: number;
  temperature: number;
  bearing_frequencies: BearingFrequencies;
  gmf: number;
}

export interface SimulateResponse {
  meta: SimulateMeta;
  time: number[];
  signal: number[];
  units: string;
}

export interface FFTData {
  freq: number[];
  magnitude: number[];
}

export interface EnvelopeData {
  freq: number[];
  magnitude: number[];
  defect_markers: Record<string, number>;
}

export interface SpectrogramData {
  freq: number[];
  time: number[];
  power: number[][];
}

export interface SimulateFeaturesResponse {
  meta: SimulateMeta;
  time: { t: number[]; signal: number[] };
  fft: FFTData;
  envelope: EnvelopeData;
  spectrogram: SpectrogramData;
  stats: Record<string, number>;
}

export interface InferRequest extends Partial<SimulateRequest> {
  signal?: number[];
  sampling_rate?: number;
}

export interface PhysicsInterpretation {
  dominant_frequencies: number[];
  interpretation: string;
  matched_signatures: string[];
}

export interface RulEstimate {
  estimated_hours: number;
  confidence_interval: [number, number];
  degradation_stage: string;
}

export interface RiskAssessment {
  score: number;
  level: RiskLevel;
}

export interface InferResponse {
  prediction: FailureId | string;
  confidence: number;
  probabilities: Record<string, number>;
  severity_estimate: number;
  physics: PhysicsInterpretation;
  rul: RulEstimate;
  risk: RiskAssessment;
  recommendation: string;
  latency_ms: number;
}

export interface AssistantExplanation {
  explanation: string;
  physical_interpretation: string;
  maintenance: string;
  rul_text: string;
  risk_text: string;
}

export interface DemoRequest {
  failure_mode?: FailureId;
  severity?: number;
}

export interface DemoResponse {
  meta: SimulateMeta;
  time: number[];
  signal: number[];
  fft: FFTData;
  envelope: EnvelopeData;
  prediction: FailureId | string;
  confidence: number;
  probabilities: Record<string, number>;
  severity_estimate: number;
  physics: PhysicsInterpretation;
  rul: RulEstimate;
  risk: RiskAssessment;
  recommendation: string;
  assistant: AssistantExplanation;
  elapsed_ms: number;
}

export interface TrainRequest {
  n_samples_per_class: number;
  models: string[];
}

export interface RocCurve {
  fpr: number[];
  tpr: number[];
  auc: number;
}

export interface PrCurve {
  precision: number[];
  recall: number[];
  ap: number;
}

export interface ModelResult {
  model: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  train_time_ms: number;
  model_size_kb: number;
  inference_ms: number;
  confusion_matrix: number[][];
  labels: string[];
  roc: Partial<RocCurve>;
  pr: Partial<PrCurve>;
  kind?: string;
  available?: boolean;
  note?: string;
}

export interface EmbeddingPoint {
  x: number;
  y: number;
  label: string;
}

export interface TrainResponse {
  run_id: string;
  results: ModelResult[];
  best_model: string;
  embeddings: { method: string; points: EmbeddingPoint[] };
}

export interface ModelRegistryEntry {
  id: string;
  name: string;
  type: string;
  accuracy: number;
  size_kb: number;
  created_at: string;
  kind?: string;
  f1?: number;
  version?: number;
}

export interface ModelsResponse {
  models: ModelRegistryEntry[];
}

export interface AssistantExplainRequest {
  prediction: string;
  confidence: number;
  severity: number;
  machine_type: MachineId;
}

export interface WsStreamFrame {
  t: number;
  value: number;
  prediction: string;
  confidence: number;
}

// UI-only helper types --------------------------------------------------

export interface Factory {
  id: string;
  name: string;
  location: string;
}

export type ConnectionStatus = "online" | "offline" | "checking";
