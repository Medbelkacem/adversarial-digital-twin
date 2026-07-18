"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, FlaskConical, ShieldCheck, Zap, Gauge as GaugeIcon, Boxes, Radio } from "lucide-react";
import Motor3D from "@/components/Motor3DClient";
import GlassCard from "@/components/GlassCard";
import NeonButton from "@/components/NeonButton";
import AnimatedCounter from "@/components/AnimatedCounter";
import Section from "@/components/Section";

const ICON_WRAP_CLASS: Record<"cyan" | "violet" | "emerald", string> = {
  cyan: "bg-neon-cyan/10",
  violet: "bg-neon-violet/10",
  emerald: "bg-neon-emerald/10",
};
const ICON_CLASS: Record<"cyan" | "violet" | "emerald", string> = {
  cyan: "text-neon-cyan",
  violet: "text-neon-violet",
  emerald: "text-neon-emerald",
};

const VALUE_PROPS = [
  {
    icon: FlaskConical,
    color: "cyan" as const,
    title: "Factories rarely have failure data",
    body: "Real-world machines run healthy for years. Waiting for an actual bearing spall or gear fracture to train your model means waiting for costly, unplanned downtime.",
  },
  {
    icon: Zap,
    color: "violet" as const,
    title: "Physics-based synthetic failures",
    body: "We generate vibration signatures grounded in rotordynamics — bearing defect frequencies, gear mesh harmonics, imbalance and misalignment physics — not generic noise.",
  },
  {
    icon: ShieldCheck,
    color: "emerald" as const,
    title: "Train before failure occurs",
    body: "Ship a predictive-maintenance model on day one, calibrated against failure modes your fleet hasn't experienced yet, and keep improving it as real data arrives.",
  },
];

interface StatItem {
  icon: typeof Boxes;
  value: number;
  prefix?: string;
  suffix?: string;
  label: string;
  color: string;
}

const STATS: StatItem[] = [
  { icon: Boxes, value: 10, suffix: "", label: "Failure Modes", color: "text-neon-cyan" },
  { icon: GaugeIcon, value: 5, suffix: "", label: "Machine Types", color: "text-neon-violet" },
  { icon: Sparkles, value: 11, suffix: "", label: "ML Models Benchmarked", color: "text-neon-emerald" },
  { icon: Zap, value: 10, prefix: "<", suffix: "s", label: "Jury Demo Runtime", color: "text-neon-amber" },
];

export default function LandingPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-24 pb-20">
      {/* ---------------- Hero ---------------- */}
      <section className="grid grid-cols-1 items-center gap-10 pt-6 lg:grid-cols-2 lg:pt-14">
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-3.5 py-1.5 text-xs font-medium text-neon-cyan">
            <Radio className="h-3.5 w-3.5 animate-pulse-slow" />
            SYNTHETIC FAILURE GENERATOR · PREDICTIVE MAINTENANCE
          </div>
          <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-slate-50 sm:text-5xl lg:text-6xl">
            Adversarial{" "}
            <span className="text-glow-cyan bg-gradient-to-r from-neon-cyan to-neon-violet bg-clip-text text-transparent">
              Digital Twin
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-lg font-medium text-slate-300">
            Train AI on failures that never happened.
          </p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400">
            A physics-grounded synthetic-data engine that manufactures realistic vibration signatures for ten
            distinct failure modes across five machine types — so your predictive-maintenance model learns to
            recognize catastrophic failure before your fleet ever produces one.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/dashboard">
              <NeonButton variant="cyan" size="lg" icon={<GaugeIcon className="h-5 w-5" />}>
                Open Control Room
                <ArrowRight className="ml-1 h-4 w-4" />
              </NeonButton>
            </Link>
            <Link href="/demo">
              <NeonButton variant="violet" size="lg" icon={<Sparkles className="h-5 w-5" />}>
                Jury Demo Mode
              </NeonButton>
            </Link>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          className="glass gradient-border relative h-[340px] rounded-2xl sm:h-[420px] lg:h-[480px]"
        >
          <Motor3D rpm={1780} severity={0.15} color="#22d3ee" className="h-full w-full" />
          <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-xl border border-white/10 bg-base-900/60 px-4 py-2.5 backdrop-blur-md">
            <span className="font-readout text-xs text-slate-400">MOTOR-01 · DRIVE END</span>
            <span className="flex items-center gap-1.5 font-readout text-xs text-neon-emerald">
              <span className="h-1.5 w-1.5 rounded-full bg-neon-emerald glow-pulse-emerald" />
              NOMINAL
            </span>
          </div>
        </motion.div>
      </section>

      {/* ---------------- Value props ---------------- */}
      <Section
        title="Why synthetic failures?"
        subtitle="The core problem every predictive-maintenance team faces — and how we solve it."
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {VALUE_PROPS.map((vp, i) => {
            const Icon = vp.icon;
            return (
              <GlassCard key={vp.title} glow={vp.color} delay={i * 0.1} className="p-6">
                <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl ${ICON_WRAP_CLASS[vp.color]}`}>
                  <Icon className={`h-5 w-5 ${ICON_CLASS[vp.color]}`} />
                </div>
                <h3 className="mb-2 text-base font-semibold text-slate-100">{vp.title}</h3>
                <p className="text-sm leading-relaxed text-slate-400">{vp.body}</p>
              </GlassCard>
            );
          })}
        </div>
      </Section>

      {/* ---------------- Stats ---------------- */}
      <Section>
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {STATS.map((s, i) => {
            const Icon = s.icon;
            return (
              <GlassCard key={s.label} delay={i * 0.08} className="flex flex-col items-center gap-2 p-6 text-center">
                <Icon className={`h-6 w-6 ${s.color}`} />
                <div className={`text-3xl font-bold ${s.color}`}>
                  <AnimatedCounter value={s.value} prefix={s.prefix} suffix={s.suffix} />
                </div>
                <p className="text-xs uppercase tracking-wide text-slate-500">{s.label}</p>
              </GlassCard>
            );
          })}
        </div>
      </Section>

      {/* ---------------- Closing CTA ---------------- */}
      <Section>
        <GlassCard glow="violet" className="flex flex-col items-center gap-5 p-10 text-center sm:p-14">
          <h2 className="text-2xl font-bold text-slate-50 sm:text-3xl">Ready to see it fail — safely?</h2>
          <p className="max-w-xl text-sm text-slate-400">
            Jump into the control room to sweep through every failure mode live, or run the jury demo for a
            full sub-10-second, end-to-end verdict: signal → spectrum → AI diagnosis → maintenance recommendation.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/dashboard">
              <NeonButton variant="cyan" size="lg">
                Launch Control Room <ArrowRight className="ml-1 h-4 w-4" />
              </NeonButton>
            </Link>
            <Link href="/demo">
              <NeonButton variant="ghost" size="lg">
                Try Jury Demo
              </NeonButton>
            </Link>
          </div>
        </GlassCard>
      </Section>
    </div>
  );
}
