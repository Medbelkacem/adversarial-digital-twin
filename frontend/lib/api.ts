// ---------------------------------------------------------------------------
// Typed API client for the Adversarial Digital Twin backend.
//
// Every exported call tries the live backend first (with a short timeout)
// and transparently falls back to the bundled offline synthetic-data engine
// (lib/mock.ts) on any network failure, non-2xx response, or timeout. This
// guarantees the whole product is demoable with the backend down.
// ---------------------------------------------------------------------------
import * as mock from "./mock";
import { prettyModel } from "./models";
import type {
  AssistantExplainRequest,
  AssistantExplanation,
  DemoRequest,
  DemoResponse,
  FailuresResponse,
  HealthResponse,
  InferRequest,
  InferResponse,
  MachinesResponse,
  ModelsResponse,
  SimulateFeaturesResponse,
  SimulateRequest,
  SimulateResponse,
  TrainRequest,
  TrainResponse,
  WsStreamFrame,
} from "./types";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const API_PREFIX = `${API_BASE}/api/v1`;
const DEFAULT_TIMEOUT_MS = 4500;

export type DataSource = "live" | "mock";

export interface ApiResult<T> {
  data: T;
  source: DataSource;
  error?: string;
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(id);
  }
}

async function call<T>(
  path: string,
  options: RequestInit,
  mockFn: () => Promise<T>,
  timeoutMs?: number
): Promise<ApiResult<T>> {
  try {
    const res = await fetchWithTimeout(`${API_PREFIX}${path}`, options, timeoutMs);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as T;
    return { data, source: "live" };
  } catch (err) {
    const data = await mockFn();
    return {
      data,
      source: "mock",
      error: err instanceof Error ? err.message : "network error",
    };
  }
}

const jsonHeaders = { "Content-Type": "application/json" };

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------
export async function getHealth(): Promise<ApiResult<HealthResponse>> {
  return call("/health", { method: "GET" }, mock.mockHealth, 2500);
}

// ---------------------------------------------------------------------------
// Catalogs
// ---------------------------------------------------------------------------
export async function getMachines(): Promise<ApiResult<MachinesResponse>> {
  return call("/machines", { method: "GET" }, mock.mockMachines);
}

export async function getFailures(): Promise<ApiResult<FailuresResponse>> {
  return call("/failures", { method: "GET" }, mock.mockFailures);
}

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------
export async function simulate(req: SimulateRequest): Promise<ApiResult<SimulateResponse>> {
  return call(
    "/simulate",
    { method: "POST", headers: jsonHeaders, body: JSON.stringify(req) },
    () => mock.mockSimulate(req)
  );
}

export async function simulateFeatures(req: SimulateRequest): Promise<ApiResult<SimulateFeaturesResponse>> {
  return call(
    "/simulate/features",
    { method: "POST", headers: jsonHeaders, body: JSON.stringify(req) },
    () => mock.mockSimulateFeatures(req)
  );
}

// ---------------------------------------------------------------------------
// Inference
// ---------------------------------------------------------------------------
export async function infer(req: InferRequest): Promise<ApiResult<InferResponse>> {
  return call(
    "/infer",
    { method: "POST", headers: jsonHeaders, body: JSON.stringify(req) },
    () => mock.mockInfer(req)
  );
}

// ---------------------------------------------------------------------------
// Jury demo mode
// ---------------------------------------------------------------------------
export async function runDemo(req: DemoRequest): Promise<ApiResult<DemoResponse>> {
  return call(
    "/demo",
    { method: "POST", headers: jsonHeaders, body: JSON.stringify(req) },
    () => mock.mockDemo(req),
    8000
  );
}

// ---------------------------------------------------------------------------
// Training
// ---------------------------------------------------------------------------
export async function train(req: TrainRequest): Promise<ApiResult<TrainResponse>> {
  return call(
    "/train",
    { method: "POST", headers: jsonHeaders, body: JSON.stringify(req) },
    () => mock.mockTrain(req),
    30000
  );
}

export async function getModels(): Promise<ApiResult<ModelsResponse>> {
  const res = await call("/models", { method: "GET" }, mock.mockModels);
  // Reconcile the two backends: the live registry serializes `kind` (classifier/
  // deep/anomaly/…) and keys models by snake_case id, while the mock uses `type`
  // and pretty names. Normalize both to a `type` token + display name.
  const models = res.data.models.map((m) => {
    const raw = m as ModelsResponse["models"][number] & { kind?: string };
    return { ...m, name: prettyModel(m.name), type: m.type ?? raw.kind ?? "classifier" };
  });
  return { ...res, data: { ...res.data, models } };
}

// ---------------------------------------------------------------------------
// AI Assistant
// ---------------------------------------------------------------------------
export async function explainAssistant(req: AssistantExplainRequest): Promise<ApiResult<AssistantExplanation>> {
  return call(
    "/assistant/explain",
    { method: "POST", headers: jsonHeaders, body: JSON.stringify(req) },
    () => mock.mockAssistantExplain(req)
  );
}

// ---------------------------------------------------------------------------
// WebSocket live stream — real WS if reachable, else client-side synth.
// ---------------------------------------------------------------------------
export interface StreamHandle {
  stop: () => void;
  source: DataSource;
}

export function connectStream(
  params: Partial<SimulateRequest>,
  onFrame: (frame: WsStreamFrame) => void,
  onSourceResolved?: (source: DataSource) => void
): StreamHandle {
  let stopped = false;
  let ws: WebSocket | null = null;
  let mockHandle: mock.MockStreamHandle | null = null;

  const startMock = () => {
    if (stopped) return;
    mockHandle = mock.startMockStream(params, onFrame);
    onSourceResolved?.("mock");
  };

  try {
    const wsBase = API_BASE.replace(/^http/, "ws");
    // Forward the current selection so the live stream reflects the UI controls
    // (the backend reads these from the query string; without them it defaults).
    const qs = new URLSearchParams();
    if (params.machine_type) qs.set("machine_type", params.machine_type);
    if (params.failure_mode) qs.set("failure_mode", params.failure_mode);
    if (params.severity != null) qs.set("severity", String(params.severity));
    if (params.rpm != null) qs.set("rpm", String(params.rpm));
    const query = qs.toString();
    ws = new WebSocket(`${wsBase}/api/v1/ws/stream${query ? `?${query}` : ""}`);
    const failTimer = setTimeout(() => {
      if (ws && ws.readyState !== WebSocket.OPEN) {
        ws.close();
        startMock();
      }
    }, 3000);

    ws.onopen = () => {
      clearTimeout(failTimer);
      onSourceResolved?.("live");
    };
    ws.onmessage = (evt) => {
      try {
        const frame = JSON.parse(evt.data) as WsStreamFrame;
        onFrame(frame);
      } catch {
        /* ignore malformed frame */
      }
    };
    ws.onerror = () => {
      clearTimeout(failTimer);
      startMock();
    };
    ws.onclose = () => {
      clearTimeout(failTimer);
      if (!mockHandle && !stopped) startMock();
    };
  } catch {
    startMock();
  }

  return {
    source: "mock",
    stop: () => {
      stopped = true;
      mockHandle?.stop();
      ws?.close();
    },
  };
}
