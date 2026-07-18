"use client";

import { useCallback, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ScanSearch, Upload, Sparkles, Activity, ChevronDown, Play, Radio } from "lucide-react";
import clsx from "clsx";

import GlassCard from "@/components/GlassCard";
import NeonButton from "@/components/NeonButton";
import Section from "@/components/Section";
import Slider from "@/components/Slider";
import FailureBadge from "@/components/FailureBadge";
import ConfidenceMeter from "@/components/ConfidenceMeter";
import ProbabilityBars from "@/components/ProbabilityBars";
import VibrationChart from "@/components/VibrationChart";
import FFTChart from "@/components/FFTChart";
import Gauge from "@/components/Gauge";
import AssistantPanel from "@/components/AssistantPanel";
import LoadingPulse from "@/components/LoadingPulse";
import MachineIcon from "@/components/MachineIcon";

import { infer, simulateFeatures, explainAssistant } from "@/lib/api";
import { computeFFTData } from "@/lib/mock";
import { FAILURES, MACHINES, severityToColor } from "@/lib/failures";
import { riskColor } from "@/lib/theme";
import type {
  AssistantExplanation,
  FailureId,
  FFTData,
  InferResponse,
  MachineId,
  SimulateFeaturesResponse,
  SimulateRequest,
} from "@/lib/types";

type Mode = "simulated" | "manual";

const DEFAULT_PARAMS: SimulateRequest = {
  machine_type: "motor",
  failure_mode: "bearing_defect",
  severity: 0.6,
  rpm: 1780,
  load: 0.5,
  noise_level: 0.15,
  temperature_ambient: 25,
  sampling_rate: 10000,
  duration: 1.0,
  sensor_placement: "drive_end_radial",
  operating_mode: "nominal",
};

function parseSignalText(text: string): number[] {
  return text
    .split(/[\s,;\n]+/)
    .map((s) => parseFloat(s))
    .filter((v) => Number.isFinite(v));
}

export default function InferencePage() {
  const [mode, setMode] = useState<Mode>("simulated");
  const [params, setParams] = useState<SimulateRequest>(DEFAULT_PARAMS);
  const [manualText, setManualText] = useState("");
  const [manualFs, setManualFs] = useState(10000);
  const fileRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InferResponse | null>(null);
  const [assistant, setAssistant] = useState<AssistantExplanation | null>(null);
  const [chartData, setChartData] = useState<{ time: number[]; signal: number[]; fft: FFTData } | null>(null);

  function update<K extends keyof SimulateRequest>(key: K, value: SimulateRequest[K]) {
    setParams((p) => ({ ...p, [key]: value }));
  }

  function selectMachine(id: MachineId) {
    const machine = MACHINES.find((m) => m.id === id);
    setParams((p) => ({ ...p, machine_type: id, rpm: machine?.default_rpm ?? p.rpm }));
  }

  const handleFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => setManualText(String(reader.result ?? ""));
    reader.readAsText(file);
  }, []);

  async function runInference() {
    setLoading(true);
    setResult(null);
    setAssistant(null);
    setChartData(null);
    try {
      let inferRes: InferResponse;
      let machineType: MachineId = "motor";

      if (mode === "simulated") {
        const [featRes, infRes] = await Promise.all([simulateFeatures(params), infer(params)]);
        inferRes = infRes.data;
        machineType = params.machine_type;
        setChartData({ time: featRes.data.time.t, signal: featRes.data.time.signal, fft: featRes.data.fft });
      } else {
        const signal = parseSignalText(manualText);
        const infRes = await infer({ signal, sampling_rate: manualFs });
        inferRes = infRes.data;
        const fft = computeFFTData(signal, manualFs, 1200);
        setChartData({ time: signal.map((_, i) => i / manualFs), signal, fft });
      }

      setResult(inferRes);
      const assistRes = await explainAssistant({
        prediction: inferRes.prediction,
        confidence: inferRes.confidence,
        severity: inferRes.severity_estimate,
        machine_type: machineType,
      });
      setAssistant(assistRes.data);
    } finally {
      setLoading(false);
    }
  }

  const manualSignal = parseSignalText(manualText);
  const canRun = mode === "simulated" || manualSignal.length > 8;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 pb-16">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-50">Inference Dashboard</h1>
        <p className="text-sm text-slate-500">Run the classifier on a simulated scenario or your own uploaded vibration signal.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[380px_1fr]">
        {/* ---------------- Input panel ---------------- */}
        <GlassCard className="flex h-fit flex-col gap-5 p-5">
          <div className="flex gap-1.5 rounded-xl border border-white/8 bg-white/[0.03] p-1.5">
            {(["simulated", "manual"] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={clsx(
                  "flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                  mode === m ? "bg-neon-cyan text-base-900" : "text-slate-400 hover:text-slate-200"
                )}
              >
                {m === "simulated" ? "Simulated Signal" : "Upload / Paste"}
              </button>
            ))}
          </div>

          {mode === "simulated" ? (
            <>
              <div>
                <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-400">Machine Type</label>
                <div className="grid grid-cols-1 gap-1.5">
                  {MACHINES.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => selectMachine(m.id)}
                      className={clsx(
                        "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                        params.machine_type === m.id ? "border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan" : "border-white/8 text-slate-400 hover:bg-white/5"
                      )}
                    >
                      <MachineIcon icon={m.icon} className="h-4 w-4 shrink-0" />
                      <span className="flex-1 truncate">{m.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-400">Failure Mode</label>
                <div className="relative">
                  <select
                    value={params.failure_mode}
                    onChange={(e) => update("failure_mode", e.target.value as FailureId)}
                    className="w-full appearance-none rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 outline-none focus:border-neon-cyan/50"
                  >
                    {FAILURES.map((f) => (
                      <option key={f.id} value={f.id} className="bg-base-800">
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <Slider label="Severity" value={params.severity} min={0} max={1} step={0.01} color={severityToColor(params.severity)} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => update("severity", v)} />
              <Slider label="RPM" value={params.rpm} min={200} max={4000} step={10} color="#22d3ee" onChange={(v) => update("rpm", v)} />
              <Slider label="Noise Level" value={params.noise_level} min={0} max={1} step={0.01} color="#f59e0b" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => update("noise_level", v)} />
            </>
          ) : (
            <>
              <div>
                <label className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-400">
                  Signal Values (CSV / whitespace separated)
                  <button onClick={() => fileRef.current?.click()} className="flex items-center gap-1 text-neon-cyan hover:underline">
                    <Upload className="h-3 w-3" /> upload file
                  </button>
                </label>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                />
                <textarea
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="0.12, 0.08, -0.15, 0.22, ..."
                  rows={8}
                  className="w-full resize-none rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-readout text-xs text-slate-200 outline-none focus:border-neon-cyan/50"
                />
                <p className="mt-1 text-[10px] text-slate-500">{manualSignal.length} numeric samples parsed</p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">Sampling Rate (Hz)</label>
                <input
                  type="number"
                  value={manualFs}
                  onChange={(e) => setManualFs(parseInt(e.target.value) || 1000)}
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-readout text-sm text-slate-200 outline-none focus:border-neon-cyan/50"
                />
              </div>
            </>
          )}

          <NeonButton variant="cyan" icon={<Play className="h-4 w-4" />} loading={loading} disabled={!canRun} onClick={runInference} className="w-full">
            Run Inference
          </NeonButton>
        </GlassCard>

        {/* ---------------- Results ---------------- */}
        <div className="flex flex-col gap-6">
          {!result && !loading && (
            <GlassCard className="flex flex-col items-center gap-3 p-14 text-center">
              <ScanSearch className="h-8 w-8 text-slate-600" />
              <p className="text-sm text-slate-500">Configure an input and run inference to see the AI verdict.</p>
            </GlassCard>
          )}

          {loading && (
            <GlassCard className="flex h-56 items-center justify-center p-8">
              <LoadingPulse label="Running classifier..." />
            </GlassCard>
          )}

          {result && chartData && (
            <>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <GlassCard className="p-5">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Time-Domain Signal</p>
                  <VibrationChart time={chartData.time} signal={chartData.signal} color={severityToColor(result.severity_estimate)} height={220} />
                </GlassCard>
                <GlassCard className="p-5">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">FFT Spectrum</p>
                  <FFTChart
                    freq={chartData.fft.freq}
                    magnitude={chartData.fft.magnitude}
                    markers={result.physics.dominant_frequencies.slice(0, 3).map((f, i) => ({
                      label: `f${i + 1}`,
                      freq: f,
                      color: ["#22d3ee", "#8b5cf6", "#f59e0b"][i % 3],
                    }))}
                    height={220}
                  />
                </GlassCard>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <GlassCard glow="cyan" className="flex flex-col items-center gap-3 p-5">
                  <p className="self-start text-xs font-semibold uppercase tracking-wide text-slate-400">Prediction</p>
                  <FailureBadge failureId={result.prediction} size="lg" />
                  <ConfidenceMeter confidence={result.confidence} size={140} />
                </GlassCard>

                <GlassCard className="flex flex-col gap-3 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Class Probabilities</p>
                  <ProbabilityBars probabilities={result.probabilities} topN={6} />
                </GlassCard>

                <GlassCard className="flex flex-col items-center gap-3 p-5">
                  <p className="self-start text-xs font-semibold uppercase tracking-wide text-slate-400">Risk &amp; RUL</p>
                  <Gauge value={result.risk.score} min={0} max={100} label="Risk Score" size={130} color={riskColor(result.risk.level)} subtext={result.risk.level} />
                  <div className="grid w-full grid-cols-2 gap-2 border-t border-white/8 pt-3 text-center">
                    <div>
                      <p className="text-[10px] uppercase text-slate-500">RUL</p>
                      <p className="font-readout text-sm text-slate-200">{result.rul.estimated_hours}h</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-slate-500">Stage</p>
                      <p className="font-readout text-sm capitalize text-slate-200">{result.rul.degradation_stage}</p>
                    </div>
                  </div>
                </GlassCard>
              </div>

              <GlassCard className="p-5">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Activity className="h-3.5 w-3.5 text-neon-violet" /> Physics Interpretation
                </p>
                <p className="text-sm leading-relaxed text-slate-300">{result.physics.interpretation}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.physics.matched_signatures.map((sig, i) => (
                    <span key={i} className="rounded-full border border-neon-violet/30 bg-neon-violet/10 px-2.5 py-1 text-[11px] text-neon-violet">
                      {sig}
                    </span>
                  ))}
                  {result.physics.dominant_frequencies.map((f, i) => (
                    <span key={`f-${i}`} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-readout text-[11px] text-slate-300">
                      {f.toFixed(1)} Hz
                    </span>
                  ))}
                </div>
              </GlassCard>

              {assistant && <AssistantPanel assistant={assistant} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
