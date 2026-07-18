"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Database, Wand2, CheckSquare, Square, Info } from "lucide-react";
import clsx from "clsx";

import GlassCard from "@/components/GlassCard";
import NeonButton from "@/components/NeonButton";
import Section from "@/components/Section";
import Slider from "@/components/Slider";
import Sparkline from "@/components/Sparkline";
import FailureBadge from "@/components/FailureBadge";
import LoadingPulse from "@/components/LoadingPulse";
import StatPill from "@/components/StatPill";

import { simulate, train } from "@/lib/api";
import { prettyModel } from "@/lib/models";
import { FAILURES, FAILURE_COLORS, FAILURE_MAP } from "@/lib/failures";
import type { FailureId, TrainResponse } from "@/lib/types";

interface RandomizationToggle {
  key: string;
  label: string;
  hint: string;
}

const TOGGLES: RandomizationToggle[] = [
  { key: "gaussianNoise", label: "Gaussian Noise", hint: "Adds broadband measurement noise to every sample." },
  { key: "temperatureDrift", label: "Temperature Drift", hint: "Randomizes ambient/bearing temperature per sample." },
  { key: "aging", label: "Component Aging", hint: "Slowly increases severity across the synthetic sample sequence." },
  { key: "speedVariation", label: "Speed Variation", hint: "Jitters RPM ±5% to emulate load-driven speed changes." },
  { key: "samplingJitter", label: "Sampling Jitter", hint: "Perturbs the effective sampling rate slightly per capture." },
  { key: "missingSamples", label: "Missing Samples", hint: "Randomly drops a small fraction of samples (sensor dropout)." },
  { key: "sensorOffset", label: "Sensor Offset", hint: "Adds a small DC bias to emulate sensor mounting offset." },
];

// Backend model ids (not display names) so the live /train call returns real
// metrics. Kept small + fast for an inline sanity-check preview.
const PREVIEW_MODELS = ["random_forest", "gradient_boosting", "logistic_regression"];
const PREVIEW_MAX_SAMPLES = 40;

export default function DatasetsPage() {
  const [nSamples, setNSamples] = useState(200);
  const [selected, setSelected] = useState<Set<FailureId>>(new Set(FAILURES.map((f) => f.id as FailureId)));
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    gaussianNoise: true,
    temperatureDrift: true,
    aging: false,
    speedVariation: true,
    samplingJitter: false,
    missingSamples: false,
    sensorOffset: false,
  });
  const [generating, setGenerating] = useState(false);
  const [gallery, setGallery] = useState<Record<string, { time: number[]; signal: number[] }>>({});
  const [trainPreview, setTrainPreview] = useState<TrainResponse | null>(null);
  const [runOnce, setRunOnce] = useState(false);

  function toggleClass(id: FailureId) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleFlag(key: string) {
    setToggles((t) => ({ ...t, [key]: !t[key] }));
  }

  async function handleGenerate() {
    setGenerating(true);
    setRunOnce(true);
    const classes = Array.from(selected);
    try {
      const galleryEntries = await Promise.all(
        classes.map(async (id) => {
          const severity = toggles.aging ? 0.85 : 0.55 + Math.random() * 0.25;
          const rpm = 1780 * (toggles.speedVariation ? 1 + (Math.random() - 0.5) * 0.1 : 1);
          const noise_level = toggles.gaussianNoise ? 0.2 : 0.05;
          const temperature_ambient = toggles.temperatureDrift ? 15 + Math.random() * 30 : 25;
          const res = await simulate({
            machine_type: "motor",
            failure_mode: id,
            severity,
            rpm: Math.round(rpm),
            load: 0.5,
            noise_level,
            temperature_ambient,
            sampling_rate: 4000,
            duration: 0.25,
            sensor_placement: toggles.sensorOffset ? "casing" : "drive_end_radial",
            operating_mode: "nominal",
          });
          return [id, { time: res.data.time, signal: res.data.signal }] as const;
        })
      );
      setGallery(Object.fromEntries(galleryEntries));

      const trainRes = await train({
        n_samples_per_class: Math.min(nSamples, PREVIEW_MAX_SAMPLES),
        models: PREVIEW_MODELS,
      });
      setTrainPreview(trainRes.data);
    } finally {
      setGenerating(false);
    }
  }

  const distribution = Array.from(selected).map((id) => {
    const drop = toggles.missingSamples ? Math.random() * 0.08 : 0;
    return {
      id,
      name: FAILURE_MAP[id].name,
      count: Math.round(nSamples * (1 - drop)),
      color: FAILURE_COLORS[id].base,
    };
  });

  const bestPreview = trainPreview?.results.find((r) => r.model === trainPreview.best_model);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 pb-16">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-50">Synthetic Dataset Generator</h1>
        <p className="text-sm text-slate-500">Configure class balance and randomization, then generate a physics-based training set.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">
        {/* ---------------- Config panel ---------------- */}
        <GlassCard className="flex h-fit flex-col gap-5 p-5">
          <Slider
            label="Samples per Class"
            value={nSamples}
            min={20}
            max={2000}
            step={20}
            color="#22d3ee"
            onChange={setNSamples}
          />

          <div>
            <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-400">
              Failure Classes ({selected.size}/{FAILURES.length})
            </label>
            <div className="flex flex-col gap-1">
              {FAILURES.map((f) => {
                const active = selected.has(f.id as FailureId);
                return (
                  <button
                    key={f.id}
                    onClick={() => toggleClass(f.id as FailureId)}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-300 transition-colors hover:bg-white/5"
                  >
                    {active ? <CheckSquare className="h-3.5 w-3.5 text-neon-cyan" /> : <Square className="h-3.5 w-3.5 text-slate-600" />}
                    {f.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-white/8 pt-4">
            <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-400">Randomization</label>
            <div className="flex flex-col gap-1">
              {TOGGLES.map((t) => (
                <button
                  key={t.key}
                  onClick={() => toggleFlag(t.key)}
                  title={t.hint}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-300 transition-colors hover:bg-white/5"
                >
                  <span className="flex items-center gap-2">
                    {toggles[t.key] ? <CheckSquare className="h-3.5 w-3.5 text-neon-violet" /> : <Square className="h-3.5 w-3.5 text-slate-600" />}
                    {t.label}
                  </span>
                  <Info className="h-3 w-3 text-slate-600" />
                </button>
              ))}
            </div>
          </div>

          <NeonButton
            variant="cyan"
            icon={<Wand2 className="h-4 w-4" />}
            loading={generating}
            disabled={selected.size === 0}
            onClick={handleGenerate}
            className="mt-2 w-full"
          >
            Generate Dataset
          </NeonButton>
        </GlassCard>

        {/* ---------------- Results ---------------- */}
        <div className="flex flex-col gap-6">
          <Section title="Class Distribution" icon={<Database className="h-4 w-4" />}>
            <GlassCard className="p-5">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={distribution} margin={{ top: 8, right: 12, left: -2, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.1)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#64748b", fontSize: 9, fontFamily: "monospace" }}
                    axisLine={{ stroke: "rgba(148,163,184,0.15)" }}
                    tickLine={false}
                    angle={-35}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: "rgba(11,18,32,0.92)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, fontSize: 12 }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {distribution.map((d) => (
                      <Cell key={d.id} fill={d.color} fillOpacity={0.85} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </GlassCard>
          </Section>

          <Section title="Sample Gallery" subtitle="One representative waveform per selected class">
            {generating && Object.keys(gallery).length === 0 ? (
              <GlassCard className="flex h-40 items-center justify-center p-5">
                <LoadingPulse label="Synthesizing samples..." />
              </GlassCard>
            ) : Object.keys(gallery).length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(gallery).map(([id, s]) => (
                  <GlassCard key={id} className="p-4">
                    <FailureBadge failureId={id} size="sm" />
                    <Sparkline values={s.signal} color={FAILURE_COLORS[id as FailureId].base} height={56} />
                  </GlassCard>
                ))}
              </div>
            ) : (
              <GlassCard className="p-8 text-center text-sm text-slate-500">
                Click &ldquo;Generate Dataset&rdquo; to synthesize a sample gallery.
              </GlassCard>
            )}
          </Section>

          <Section title="Data Table" subtitle="Per-class configuration summary">
            <GlassCard className="overflow-x-auto p-0">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/8 bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-4 py-3 font-medium">Class</th>
                    <th className="px-4 py-3 font-medium">Samples</th>
                    <th className="px-4 py-3 font-medium">Severity Band</th>
                    <th className="px-4 py-3 font-medium">Physics Signature</th>
                  </tr>
                </thead>
                <tbody>
                  {distribution.map((d) => (
                    <tr key={d.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.03]">
                      <td className="px-4 py-3">
                        <FailureBadge failureId={d.id as FailureId} size="sm" />
                      </td>
                      <td className="px-4 py-3 font-readout text-slate-300">{d.count}</td>
                      <td className="px-4 py-3 capitalize text-slate-400">{FAILURE_MAP[d.id as FailureId].severity_band}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{FAILURE_MAP[d.id as FailureId].physics}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </GlassCard>
          </Section>

          {runOnce && (
            <Section title="Baseline Training Preview" subtitle="Quick sanity-check run via /train on the generated configuration">
              {generating && !trainPreview ? (
                <GlassCard className="flex h-24 items-center justify-center p-5">
                  <LoadingPulse label="Running baseline models..." />
                </GlassCard>
              ) : trainPreview && bestPreview ? (
                <GlassCard className="flex flex-wrap items-center gap-4 p-5">
                  <StatPill label="run" value={trainPreview.run_id} color="slate" />
                  <StatPill label="best model" value={prettyModel(trainPreview.best_model)} color="emerald" pulse />
                  <StatPill label="accuracy" value={`${(bestPreview.accuracy * 100).toFixed(2)}%`} color="cyan" />
                  <StatPill label="f1" value={bestPreview.f1.toFixed(3)} color="violet" />
                  <motion.a
                    href="/training"
                    className="ml-auto text-xs font-medium text-neon-cyan hover:underline"
                    whileHover={{ x: 2 }}
                  >
                    View full training dashboard →
                  </motion.a>
                </GlassCard>
              ) : null}
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
