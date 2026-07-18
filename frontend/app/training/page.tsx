"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { GraduationCap, Cpu, CheckSquare, Square, PlayCircle, Grid3x3, TrendingUp, Layers } from "lucide-react";

import GlassCard from "@/components/GlassCard";
import NeonButton from "@/components/NeonButton";
import Section from "@/components/Section";
import Slider from "@/components/Slider";
import ModelComparisonTable from "@/components/ModelComparisonTable";
import ConfusionMatrix from "@/components/ConfusionMatrix";
import RocChart from "@/components/RocChart";
import PrChart from "@/components/PrChart";
import EmbeddingScatter from "@/components/EmbeddingScatter";
import LoadingPulse from "@/components/LoadingPulse";
import StatPill from "@/components/StatPill";

import { train } from "@/lib/api";
import { CHART_SERIES_COLORS } from "@/lib/theme";
import { MODEL_CATALOG, DEFAULT_TRAIN_MODEL_IDS, prettyModel } from "@/lib/models";
import type { TrainResponse } from "@/lib/types";

export default function TrainingPage() {
  const [nSamples, setNSamples] = useState(40);
  const [selectedModels, setSelectedModels] = useState<Set<string>>(new Set(DEFAULT_TRAIN_MODEL_IDS));
  const [training, setTraining] = useState(false);
  const [progress, setProgress] = useState(0);
  const [cycleIdx, setCycleIdx] = useState(0);
  const [result, setResult] = useState<TrainResponse | null>(null);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [skippedNote, setSkippedNote] = useState<string | null>(null);
  const progressTimer = useRef<ReturnType<typeof setInterval>>();
  const cycleTimer = useRef<ReturnType<typeof setInterval>>();

  useEffect(
    () => () => {
      if (progressTimer.current) clearInterval(progressTimer.current);
      if (cycleTimer.current) clearInterval(cycleTimer.current);
    },
    []
  );

  function toggleModel(m: string) {
    setSelectedModels((prev) => {
      const next = new Set(prev);
      if (next.has(m)) next.delete(m);
      else next.add(m);
      return next;
    });
  }

  async function startTraining() {
    const models = Array.from(selectedModels);
    if (models.length === 0) return;
    setTraining(true);
    setResult(null);
    setSkippedNote(null);
    setProgress(4);
    setCycleIdx(0);

    progressTimer.current = setInterval(() => {
      setProgress((p) => Math.min(93, p + Math.random() * 9));
    }, 240);
    cycleTimer.current = setInterval(() => {
      setCycleIdx((i) => (i + 1) % models.length);
    }, 380);

    const res = await train({ n_samples_per_class: nSamples, models });

    if (progressTimer.current) clearInterval(progressTimer.current);
    if (cycleTimer.current) clearInterval(cycleTimer.current);

    // Normalize the response so live and mock render identically:
    //  - drop models the backend couldn't run (deep nets without PyTorch come
    //    back available:false with an empty roc/pr, which would crash the charts)
    //  - map backend ids → display labels
    const raw = res.data;
    const usable = raw.results.filter((r) => r.available !== false && Array.isArray(r.roc?.tpr));
    const kept = usable.length ? usable : raw.results;
    const skipped = raw.results.length - kept.length;
    const normalized: TrainResponse = {
      ...raw,
      best_model: prettyModel(raw.best_model),
      results: kept.map((r) => ({ ...r, model: prettyModel(r.model) })),
    };

    setProgress(100);
    setResult(normalized);
    setSelectedModel(normalized.best_model);
    setSkippedNote(
      skipped > 0 ? `${skipped} model${skipped > 1 ? "s" : ""} skipped — require the optional PyTorch stack.` : null
    );
    setTimeout(() => setTraining(false), 500);
  }

  const barData =
    result?.results.map((r) => ({
      model: r.model.length > 14 ? r.model.slice(0, 13) + "…" : r.model,
      Accuracy: +(r.accuracy * 100).toFixed(2),
      Precision: +(r.precision * 100).toFixed(2),
      Recall: +(r.recall * 100).toFixed(2),
      F1: +(r.f1 * 100).toFixed(2),
    })) ?? [];

  const selectedResult = result?.results.find((r) => r.model === selectedModel) ?? result?.results[0];
  const modelsArr = Array.from(selectedModels);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">Training Dashboard</h1>
          <p className="text-sm text-slate-500">Benchmark classical ML and deep-learning models on synthetic failure data.</p>
        </div>
        {result && (
          <StatPill label="run" value={result.run_id} color="slate" />
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
        {/* ---------------- Config ---------------- */}
        <GlassCard className="flex h-fit flex-col gap-5 p-5">
          <Slider label="Samples per Class" value={nSamples} min={20} max={400} step={20} color="#22d3ee" onChange={setNSamples} />
          <div>
            <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-400">
              Models ({selectedModels.size}/{MODEL_CATALOG.length})
            </label>
            <div className="flex flex-col gap-1">
              {MODEL_CATALOG.map((m) => {
                const active = selectedModels.has(m.id);
                return (
                  <button
                    key={m.id}
                    onClick={() => toggleModel(m.id)}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-300 transition-colors hover:bg-white/5"
                  >
                    {active ? <CheckSquare className="h-3.5 w-3.5 text-neon-cyan" /> : <Square className="h-3.5 w-3.5 text-slate-600" />}
                    <span className="flex-1">{m.label}</span>
                    {m.needsTorch && (
                      <span className="rounded bg-neon-violet/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide text-neon-violet">
                        gpu
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <NeonButton
            variant="cyan"
            icon={<PlayCircle className="h-4 w-4" />}
            loading={training}
            disabled={selectedModels.size === 0}
            onClick={startTraining}
            className="w-full"
          >
            {training ? "Training..." : "Start Training"}
          </NeonButton>

          {training && (
            <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
              <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-violet"
                  animate={{ width: `${progress}%` }}
                  transition={{ ease: "easeOut" }}
                />
              </div>
              <p className="font-readout text-[11px] text-slate-400">
                training {prettyModel(modelsArr[cycleIdx] ?? "") || "…"} · {Math.round(progress)}%
              </p>
            </div>
          )}
        </GlassCard>

        {/* ---------------- Results ---------------- */}
        <div className="flex flex-col gap-6">
          {!result && !training && (
            <GlassCard className="flex flex-col items-center gap-3 p-12 text-center">
              <GraduationCap className="h-8 w-8 text-slate-600" />
              <p className="text-sm text-slate-500">Configure your run and click &ldquo;Start Training&rdquo; to benchmark models.</p>
            </GlassCard>
          )}

          {training && !result && (
            <GlassCard className="flex h-56 flex-col items-center justify-center gap-3 p-8">
              <Cpu className="h-8 w-8 animate-pulse-slow text-neon-cyan" />
              <LoadingPulse label={`Training ${modelsArr.length} models on ${nSamples * modelsArr.length > 0 ? nSamples : 0} samples/class...`} />
            </GlassCard>
          )}

          {result && (
            <>
              {skippedNote && (
                <div className="rounded-xl border border-neon-violet/20 bg-neon-violet/[0.06] px-4 py-2.5 text-xs text-slate-300">
                  {skippedNote}
                </div>
              )}
              <Section title="Model Comparison" icon={<Layers className="h-4 w-4" />} subtitle="Click a row to inspect its confusion matrix below">
                <ModelComparisonTable
                  results={result.results}
                  bestModel={result.best_model}
                  selected={selectedModel ?? undefined}
                  onSelect={setSelectedModel}
                />
              </Section>

              <Section title="Metric Comparison" icon={<TrendingUp className="h-4 w-4" />}>
                <GlassCard className="p-5">
                  <ResponsiveContainer width="100%" height={320}>
                    <BarChart data={barData} margin={{ top: 8, right: 12, left: -2, bottom: 40 }}>
                      <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.1)" vertical={false} />
                      <XAxis
                        dataKey="model"
                        tick={{ fill: "#64748b", fontSize: 9, fontFamily: "monospace" }}
                        axisLine={{ stroke: "rgba(148,163,184,0.15)" }}
                        tickLine={false}
                        angle={-35}
                        textAnchor="end"
                        interval={0}
                      />
                      <YAxis domain={[0, 100]} tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ background: "rgba(11,18,32,0.92)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, fontSize: 11 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="Accuracy" fill={CHART_SERIES_COLORS[0]} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Precision" fill={CHART_SERIES_COLORS[1]} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Recall" fill={CHART_SERIES_COLORS[2]} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="F1" fill={CHART_SERIES_COLORS[3]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </GlassCard>
              </Section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Section title="ROC Curves">
                  <GlassCard className="p-5">
                    <RocChart results={result.results} />
                  </GlassCard>
                </Section>
                <Section title="Precision-Recall Curves">
                  <GlassCard className="p-5">
                    <PrChart results={result.results} />
                  </GlassCard>
                </Section>
              </div>

              {selectedResult && (
                <Section title={`Confusion Matrix — ${selectedResult.model}`} icon={<Grid3x3 className="h-4 w-4" />}>
                  <GlassCard className="p-5">
                    <ConfusionMatrix matrix={selectedResult.confusion_matrix} labels={selectedResult.labels} />
                  </GlassCard>
                </Section>
              )}

              <Section title="Latent Embedding Space" subtitle={`Projection method: ${result.embeddings.method}`}>
                <GlassCard className="p-5">
                  <EmbeddingScatter points={result.embeddings.points} method={result.embeddings.method} />
                </GlassCard>
              </Section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
