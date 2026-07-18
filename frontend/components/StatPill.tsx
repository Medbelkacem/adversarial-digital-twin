"use client";

import clsx from "clsx";
import { ReactNode } from "react";

interface StatPillProps {
  label: string;
  value: ReactNode;
  color?: "cyan" | "violet" | "emerald" | "amber" | "red" | "slate";
  icon?: ReactNode;
  pulse?: boolean;
  className?: string;
}

const COLOR_CLASSES: Record<string, string> = {
  cyan: "bg-neon-cyan/10 border-neon-cyan/30 text-neon-cyan",
  violet: "bg-neon-violet/10 border-neon-violet/30 text-neon-violet",
  emerald: "bg-neon-emerald/10 border-neon-emerald/30 text-neon-emerald",
  amber: "bg-neon-amber/10 border-neon-amber/30 text-neon-amber",
  red: "bg-neon-red/10 border-neon-red/30 text-neon-red",
  slate: "bg-white/5 border-white/15 text-slate-300",
};

const PULSE_CLASSES: Record<string, string> = {
  cyan: "",
  violet: "",
  emerald: "glow-pulse-emerald",
  amber: "glow-pulse-amber",
  red: "glow-pulse-red",
  slate: "",
};

/** Small rounded status/metric pill with monospace value readout. */
export default function StatPill({ label, value, color = "cyan", icon, pulse, className }: StatPillProps) {
  return (
    <div
      className={clsx(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs",
        COLOR_CLASSES[color],
        pulse && PULSE_CLASSES[color],
        className
      )}
    >
      {icon}
      <span className="text-slate-400">{label}</span>
      <span className="font-readout font-semibold">{value}</span>
    </div>
  );
}
