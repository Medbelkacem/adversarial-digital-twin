"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Thermometer,
  AlertTriangle,
  Activity,
  Waves,
  BarChart3,
  Radar,
  ChevronDown,
  Cpu,
  ShieldAlert,
} from "lucide-react";
import clsx from "clsx";

import Motor3D from "@/components/Motor3DClient";
import LiveFeed from "@/components/LiveFeed";
import GlassCard from "@/components/GlassCard";
import NeonButton from "@/components/NeonButton";
import Section from "@/components/Section";
import Slider from "@/components/Slider";
import FailureBadge from "@/components/FailureBadge";
import MachineIcon from "@/components/MachineIcon";
import Gauge from "@/components/Gauge";
import ConfidenceMeter from "@/components/ConfidenceMeter";
import VibrationChart from "@/components/VibrationChart";
import FFTChart from "@/components/FFTChart";
import EnvelopeChart from "@/components/EnvelopeChart";
import SpectrogramHeatmap from "@/components/SpectrogramHeatmap";
import Tabs from "@/components/Tabs";
import LoadingPulse from "@/components/LoadingPulse";
import StatPill from "@/components/StatPill";

import { simulateFeatures, infer } from "@/lib/api";
import { FAILURES, MACHINES, severityToColor, riskLevelColor } from "@/lib/failures";
import { tempColor, riskColor } from "@/lib/theme";
import type { FailureId, InferResponse, MachineId, SimulateFeaturesResponse, SimulateRequest, SensorPlacement, OperatingMode } from "@/lib/types";

const DEFAULT_PARAMS: SimulateRequest = {
  machine_type: "motor",
  failure_mode: "healthy",
  severity: 0.4,
  rpm: 1780,
  load: 0.5,
  noise_level: 0.15,
  temperature_ambient: 25,
  sampling_rate: 10000,
  duration: 1.0,
  sensor_placement: "drive_end_radial",
  operating_mode: "nominal",
};

const SENSOR_PLACEMENTS: SensorPlacement[] = ["drive_end_radial", "non_drive_end_radial", "axial", "casing", "base"];
const OPERATING_MODES: OperatingMode[] = ["idle", "nominal", "full_load", "startup", "overload"];

export default function DashboardPage() {
  const [params, setParams] = useState<SimulateRequest>(DEFAULT_PARAMS);
  const [features, setFeatures] = useState<SimulateFeaturesResponse | null>(null);
  const [inferResult, setInferResult] = useState<InferResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [dataSource, setDataSource] = useState<"live" | "mock" | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSimulation = useCallback(async (p: SimulateRequest) => {
    setLoading(true);
    try {
      const [featRes, inferRes] = await Promise.all([simulateFeatures(p), infer(p)]);
      setFeatures(featRes.data);
      setInferResult(inferRes.data);
      setDataSource(featRes.source === "live" && inferRes.source === "live" ? "live" : "mock");
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced auto-refresh whenever params change
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSimulation(params), 450);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function update<K extends keyof SimulateRequest>(key: K, value: SimulateRequest[K]) {
    setParams((p) => ({ ...p, [key]: value }));
  }

  function selectMachine(id: MachineId) {
    const machine = MACHINES.find((m) => m.id === id);
    setParams((p) => ({ ...p, machine_type: id, rpm: machine?.default_rpm ?? p.rpm }));
  }

  const activeFailure = FAILURES.find((f) => f.id === params.failure_mode);
  const severityColor = severityToColor(params.severity);

  return (
    <div className="mx-auto flex max-w-[1700px] flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">Control Room</h1>
          <p className="text-sm text-slate-500">Configure a machine + failure scenario and watch the AI diagnose it live.</p>
        </div>
        <div className="flex items-center gap-2">
          {dataSource && (
            <StatPill
              label="source"
              value={dataSource === "live" ? "LIVE API" : "MOCK ENGINE"}
              color={dataSource === "live" ? "emerald" : "amber"}
              pulse
            />
          )}
          <NeonButton variant="cyan" icon={<Play className="h-4 w-4" />} loading={loading} onClick={() => runSimulation(params)}>
            Run Inference
          </NeonButton>
        </div>
      </div>

      <GlassCard className="p-0" glow={params.severity > 0.6 ? "red" : "cyan"}>
        <LiveFeed
          machine_type={params.machine_type}
          failure_mode={params.failure_mode}
          severity={params.severity}
          rpm={params.rpm}
          className="pb-2"
        />
      </GlassCard>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_1fr_320px]">
        {/* ---------------- LEFT: Failure Selector ---------------- */}
        <GlassCard className="flex h-fit flex-col gap-5 p-5">
          <div>
            <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-400">Machine Type</label>
            <div className="grid grid-cols-1 gap-1.5">
              {MACHINES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => selectMachine(m.id)}
                  className={clsx(
                    "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                    params.machine_type === m.id
                      ? "border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan"
                      : "border-white/8 text-slate-400 hover:bg-white/5"
                  )}
                >
                  <MachineIcon icon={m.icon} className="h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate">{m.name}</span>
                  <span className="font-readout text-[10px] text-slate-500">{m.default_rpm} rpm</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-400">Failure Mode</label>
            <div className="grid grid-cols-2 gap-1.5">
              {FAILURES.map((f) => {
                const active = params.failure_mode === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => update("failure_mode", f.id as FailureId)}
                    title={f.description}
                    className={clsx(
                      "rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium leading-tight transition-colors",
                      active ? "border-neon-cyan/50 bg-neon-cyan/10 text-neon-cyan" : "border-white/8 text-slate-400 hover:bg-white/5"
                    )}
                  >
                    {f.name}
                  </button>
                );
              })}
            </div>
            {activeFailure && (
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{activeFailure.physics}</p>
            )}
          </div>

          <div className="flex flex-col gap-4 border-t border-white/8 pt-4">
            <Slider
              label="Severity"
              value={params.severity}
              min={0}
              max={1}
              step={0.01}
              color={severityColor}
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => update("severity", v)}
            />
            <Slider
              label="RPM"
              value={params.rpm}
              min={200}
              max={4000}
              step={10}
              color="#22d3ee"
              formatValue={(v) => `${v}`}
              onChange={(v) => update("rpm", v)}
            />
            <Slider
              label="Load"
              value={params.load}
              min={0}
              max={1}
              step={0.01}
              color="#8b5cf6"
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => update("load", v)}
            />
            <Slider
              label="Noise Level"
              value={params.noise_level}
              min={0}
              max={1}
              step={0.01}
              color="#f59e0b"
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => update("noise_level", v)}
            />
            <Slider
              label="Ambient Temp"
              value={params.temperature_ambient}
              min={-10}
              max={60}
              step={1}
              unit="°C"
              color="#f97316"
              onChange={(v) => update("temperature_ambient", v)}
            />
            <Slider
              label="Sampling Rate"
              value={params.sampling_rate}
              min={2000}
              max={20000}
              step={500}
              unit=" Hz"
              color="#34d399"
              onChange={(v) => update("sampling_rate", v)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-white/8 pt-4">
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-wide text-slate-500">Sensor Placement</label>
              <div className="relative">
                <select
                  value={params.sensor_placement}
                  onChange={(e) => update("sensor_placement", e.target.value as SensorPlacement)}
                  className="w-full appearance-none rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 outline-none focus:border-neon-cyan/50"
                >
                  {SENSOR_PLACEMENTS.map((s) => (
                    <option key={s} value={s} className="bg-base-800">
                      {s.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-wide text-slate-500">Operating Mode</label>
              <div className="relative">
                <select
                  value={params.operating_mode}
                  onChange={(e) => update("operating_mode", e.target.value as OperatingMode)}
                  className="w-full appearance-none rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 outline-none focus:border-neon-cyan/50"
                >
                  {OPERATING_MODES.map((s) => (
                    <option key={s} value={s} className="bg-base-800">
                      {s.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
              </div>
            </div>
          </div>
        </GlassCard>

        {/* ---------------- CENTER: 3D twin + vibration chart ---------------- */}
        <div className="flex flex-col gap-6">
          <GlassCard className="relative h-[320px] overflow-hidden p-0 sm:h-[360px]" glow={params.severity > 0.6 ? "red" : "cyan"}>
            <Motor3D rpm={params.rpm} severity={params.severity} color={severityColor} className="h-full w-full" />
            <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-1.5">
              <FailureBadge failureId={params.failure_mode} />
            </div>
            <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-base-900/60 px-4 py-2 backdrop-blur-md">
              <span className="font-readout text-xs text-slate-400">
                {MACHINES.find((m) => m.id === params.machine_type)?.name} · {params.rpm} RPM
              </span>
              <span className="font-readout text-xs" style={{ color: severityColor }}>
                SEVERITY {Math.round(params.severity * 100)}%
              </span>
            </div>
          </GlassCard>

          <GlassCard className="p-5">
            <Section title="Signal &amp; Spectral Viewers" icon={<Activity className="h-4 w-4" />}>
              {loading && !features ? (
                <div className="flex h-64 items-center justify-center">
                  <LoadingPulse label="Generating physics-based signal..." />
                </div>
              ) : features ? (
                <Tabs
                  items={[
                    { id: "time", label: "Time Series", icon: <Waves className="h-3.5 w-3.5" /> },
                    { id: "fft", label: "FFT", icon: <BarChart3 className="h-3.5 w-3.5" /> },
                    { id: "spectrogram", label: "Spectrogram", icon: <Radar className="h-3.5 w-3.5" /> },
                    { id: "envelope", label: "Envelope Spectrum", icon: <Activity className="h-3.5 w-3.5" /> },
                  ]}
                >
                  {(activeId) => (
                    <div className="relative">
                      {loading && (
                        <div className="absolute right-0 top-0 z-10">
                          <LoadingPulse label="refreshing" size="sm" />
                        </div>
                      )}
                      {activeId === "time" && (
                        <VibrationChart time={features.time.t} signal={features.time.signal} color={severityColor} />
                      )}
                      {activeId === "fft" && (
                        <FFTChart
                          freq={features.fft.freq}
                          magnitude={features.fft.magnitude}
                          maxFreq={features.meta.sampling_rate / 2}
                          markers={[
                            { label: "1x", freq: features.meta.shaft_freq, color: "#22d3ee" },
                            { label: "2x", freq: features.meta.shaft_freq * 2, color: "#8b5cf6" },
                          ]}
                        />
                      )}
                      {activeId === "spectrogram" && (
                        <SpectrogramHeatmap freq={features.spectrogram.freq} time={features.spectrogram.time} power={features.spectrogram.power} />
                      )}
                      {activeId === "envelope" && (
                        <EnvelopeChart freq={features.envelope.freq} magnitude={features.envelope.magnitude} defectMarkers={features.envelope.defect_markers} />
                      )}
                    </div>
                  )}
                </Tabs>
              ) : null}

              {features && (
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/8 pt-4 sm:grid-cols-4">
                  {Object.entries(features.stats).slice(0, 8).map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2">
                      <p className="text-[10px] uppercase tracking-wide text-slate-500">{k.replace(/_/g, " ")}</p>
                      <p className="font-readout text-sm text-slate-200">{v}</p>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          </GlassCard>
        </div>

        {/* ---------------- RIGHT: AI verdict panel ---------------- */}
        <div className="flex flex-col gap-6">
          <GlassCard className="flex flex-col items-center gap-4 p-5" glow="cyan">
            <div className="flex items-center gap-2 self-start text-xs font-semibold uppercase tracking-wide text-slate-400">
              <Cpu className="h-3.5 w-3.5 text-neon-cyan" /> AI Verdict
            </div>
            {inferResult ? (
              <>
                <FailureBadge failureId={inferResult.prediction} size="lg" />
                <ConfidenceMeter confidence={inferResult.confidence} size={150} />
                <div className="grid w-full grid-cols-2 gap-3">
                  <Gauge
                    value={features?.meta.temperature ?? params.temperature_ambient}
                    min={0}
                    max={120}
                    label="Temperature"
                    unit="°C"
                    size={120}
                    color={tempColor(features?.meta.temperature ?? params.temperature_ambient)}
                    formatValue={(v) => `${v.toFixed(0)}°`}
                  />
                  <Gauge
                    value={inferResult.risk.score}
                    min={0}
                    max={100}
                    label="Risk Score"
                    size={120}
                    color={riskColor(inferResult.risk.level)}
                    formatValue={(v) => `${v.toFixed(0)}`}
                    subtext={inferResult.risk.level}
                  />
                </div>
                <div className="w-full space-y-2 border-t border-white/8 pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <ShieldAlert className="h-3.5 w-3.5" /> Risk Level
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 font-readout text-[10px] font-semibold uppercase"
                      style={{ background: `${riskLevelColor(inferResult.risk.level)}22`, color: riskLevelColor(inferResult.risk.level) }}
                    >
                      {inferResult.risk.level}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">RUL Estimate</span>
                    <span className="font-readout text-slate-200">{inferResult.rul.estimated_hours}h</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Degradation Stage</span>
                    <span className="font-readout capitalize text-slate-200">{inferResult.rul.degradation_stage}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Latency</span>
                    <span className="font-readout text-slate-200">{inferResult.latency_ms}ms</span>
                  </div>
                </div>
                <div className="w-full rounded-xl border border-white/8 bg-white/[0.02] p-3">
                  <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-neon-amber">
                    <AlertTriangle className="h-3 w-3" /> Recommendation
                  </p>
                  <p className="text-xs leading-relaxed text-slate-300">{inferResult.recommendation}</p>
                </div>
              </>
            ) : (
              <div className="flex h-64 items-center justify-center">
                <LoadingPulse label="Awaiting inference..." />
              </div>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
