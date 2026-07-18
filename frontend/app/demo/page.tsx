"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Timer, CheckCircle2, Zap, Disc3, Waves as WavesIcon, RadioTower, Cog } from "lucide-react";
import clsx from "clsx";

import GlassCard from "@/components/GlassCard";
import NeonButton from "@/components/NeonButton";
import FailureBadge from "@/components/FailureBadge";
import VibrationChart from "@/components/VibrationChart";
import FFTChart from "@/components/FFTChart";
import EnvelopeChart from "@/components/EnvelopeChart";
import ProbabilityBars from "@/components/ProbabilityBars";
import Gauge from "@/components/Gauge";
import AssistantPanel from "@/components/AssistantPanel";
import Motor3D from "@/components/Motor3DClient";

import { runDemo } from "@/lib/api";
import { FAILURE_COLORS, FAILURE_MAP, HEADLINE_DEMO_FAILURES, severityToColor } from "@/lib/failures";
import { riskColor } from "@/lib/theme";
import type { DemoResponse, FailureId } from "@/lib/types";

const HEADLINE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  bearing_defect: Disc3,
  rotor_imbalance: RadioTower,
  shaft_misalignment: WavesIcon,
  broken_gear_tooth: Cog,
};

type Status = "idle" | "loading" | "revealing" | "done";

export default function DemoPage() {
  const [status, setStatus] = useState<Status>("idle");
  const [activeFailure, setActiveFailure] = useState<FailureId | null>(null);
  const [demo, setDemo] = useState<DemoResponse | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startRef = useRef(0);
  const rafRef = useRef<number>();
  const revealTimerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    };
  }, []);

  function tickStopwatch() {
    setElapsedMs(performance.now() - startRef.current);
    rafRef.current = requestAnimationFrame(tickStopwatch);
  }

  async function runHeadline(failureId: FailureId) {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    setDemo(null);
    setActiveFailure(failureId);
    setStatus("loading");
    startRef.current = performance.now();
    tickStopwatch();

    const res = await runDemo({ failure_mode: failureId, severity: 0.78 });
    setDemo(res.data);
    setStatus("revealing");

    // Freeze the stopwatch once the staged reveal has fully materialized.
    revealTimerRef.current = setTimeout(() => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setElapsedMs(performance.now() - startRef.current);
      setStatus("done");
    }, 1700);
  }

  const seconds = (elapsedMs / 1000).toFixed(2);
  const under10 = elapsedMs > 0 && elapsedMs < 10000;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 pb-16">
      <div className="text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-neon-violet/30 bg-neon-violet/10 px-3.5 py-1.5 text-xs font-medium text-neon-violet">
          <Zap className="h-3.5 w-3.5" /> JURY DEMO MODE
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl">Sub-10-Second Diagnosis</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
          Pick a headline failure. We generate a physics-based signal, extract its spectral fingerprint, and return
          a full AI verdict — end to end, live, in front of you.
        </p>
      </div>

      {/* Headline failure buttons */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {HEADLINE_DEMO_FAILURES.map((id, i) => {
          const meta = FAILURE_MAP[id];
          const colors = FAILURE_COLORS[id];
          const Icon = HEADLINE_ICONS[id] ?? Zap;
          const isActive = activeFailure === id;
          return (
            <motion.button
              key={id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => runHeadline(id)}
              disabled={status === "loading"}
              className={clsx(
                "glass flex flex-col items-start gap-3 rounded-2xl border p-5 text-left transition-all disabled:cursor-wait",
                isActive ? `${colors.border} ${colors.bg} ${colors.glow}` : "border-white/8 hover:border-white/20"
              )}
            >
              <div className={clsx("flex h-11 w-11 items-center justify-center rounded-xl", colors.bg)}>
                <Icon className={clsx("h-5 w-5", colors.text)} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">{meta.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{meta.description}</p>
              </div>
              {isActive && status === "loading" && (
                <span className="font-readout text-[10px] text-slate-400">generating…</span>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Stopwatch */}
      <GlassCard className="flex flex-wrap items-center justify-center gap-6 p-5" glow={under10 ? "emerald" : "cyan"}>
        <div className="flex items-center gap-2.5">
          <Timer className={clsx("h-5 w-5", status === "loading" || status === "revealing" ? "animate-pulse-slow text-neon-cyan" : "text-slate-500")} />
          <span className="font-readout text-3xl font-bold text-slate-100">{seconds}s</span>
        </div>
        {status === "done" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className={clsx(
              "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
              under10 ? "border-neon-emerald/40 bg-neon-emerald/10 text-neon-emerald" : "border-neon-amber/40 bg-neon-amber/10 text-neon-amber"
            )}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {under10 ? "Verified under 10 seconds" : "Completed"}
          </motion.div>
        )}
        {demo && <span className="font-readout text-xs text-slate-500">server compute: {demo.elapsed_ms}ms</span>}
      </GlassCard>

      {/* Reveal sequence */}
      <AnimatePresence>
        {demo && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-6">
            {/* Stage 1: signal + 3D twin */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
              <GlassCard delay={0} className="p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Raw Vibration Signal</p>
                <VibrationChart time={demo.time} signal={demo.signal} color={severityToColor(demo.severity_estimate)} height={220} />
              </GlassCard>
              <GlassCard delay={0.1} className="relative h-[220px] overflow-hidden p-0 sm:h-auto">
                <Motor3D rpm={demo.meta.rpm} severity={demo.severity_estimate} color={severityToColor(demo.severity_estimate)} className="h-full w-full" interactive={false} />
              </GlassCard>
            </div>

            {/* Stage 2: FFT + envelope */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <GlassCard delay={0.3} className="p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">FFT Spectrum</p>
                <FFTChart freq={demo.fft.freq} magnitude={demo.fft.magnitude} maxFreq={demo.meta.sampling_rate / 2} height={220} />
              </GlassCard>
              <GlassCard delay={0.4} className="p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Envelope Spectrum</p>
                <EnvelopeChart freq={demo.envelope.freq} magnitude={demo.envelope.magnitude} defectMarkers={demo.envelope.defect_markers} height={220} />
              </GlassCard>
            </div>

            {/* Stage 3: AI verdict flip card */}
            <motion.div
              initial={{ opacity: 0, rotateY: -90 }}
              animate={{ opacity: 1, rotateY: 0 }}
              transition={{ delay: 0.65, duration: 0.6, ease: "easeOut" }}
              style={{ transformPerspective: 1200 }}
            >
              <GlassCard glow="cyan" hover={false} delay={0} className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-3">
                <div className="flex flex-col items-center gap-3 lg:items-start">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">AI Verdict</p>
                  <FailureBadge failureId={demo.prediction} size="lg" />
                  <div className="w-full">
                    <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                      <span>Severity Estimate</span>
                      <span className="font-readout font-semibold text-slate-200">{Math.round(demo.severity_estimate * 100)}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/5">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${demo.severity_estimate * 100}%` }}
                        transition={{ delay: 0.9, duration: 0.7 }}
                        className="h-full rounded-full"
                        style={{ background: severityToColor(demo.severity_estimate) }}
                      />
                    </div>
                  </div>
                  <Gauge
                    value={demo.risk.score}
                    min={0}
                    max={100}
                    label="Risk Score"
                    size={130}
                    color={riskColor(demo.risk.level)}
                    subtext={demo.risk.level}
                  />
                </div>

                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Class Probabilities</p>
                  <ProbabilityBars probabilities={demo.probabilities} topN={5} />
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2">
                      <p className="text-[10px] uppercase text-slate-500">RUL</p>
                      <p className="font-readout text-sm text-slate-200">{demo.rul.estimated_hours}h</p>
                    </div>
                    <div className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2">
                      <p className="text-[10px] uppercase text-slate-500">Stage</p>
                      <p className="font-readout text-sm capitalize text-slate-200">{demo.rul.degradation_stage}</p>
                    </div>
                  </div>
                </div>

                <AssistantPanel assistant={demo.assistant} delay={0} />
              </GlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
