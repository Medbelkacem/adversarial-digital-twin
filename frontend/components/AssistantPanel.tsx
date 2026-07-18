"use client";

import { motion } from "framer-motion";
import { Sparkles, Activity, Wrench, Clock, ShieldAlert } from "lucide-react";
import type { AssistantExplanation } from "@/lib/types";
import GlassCard from "./GlassCard";

interface AssistantPanelProps {
  assistant: AssistantExplanation;
  delay?: number;
}

const ROWS = [
  { key: "explanation" as const, icon: Sparkles, label: "AI Explanation", color: "text-neon-cyan" },
  { key: "physical_interpretation" as const, icon: Activity, label: "Physical Interpretation", color: "text-neon-violet" },
  { key: "maintenance" as const, icon: Wrench, label: "Recommended Maintenance", color: "text-neon-amber" },
  { key: "rul_text" as const, icon: Clock, label: "Remaining Useful Life", color: "text-neon-emerald" },
  { key: "risk_text" as const, icon: ShieldAlert, label: "Operational Risk", color: "text-neon-red" },
];

/** Plain-language AI assistant explanation panel (explanation / physics /
 * maintenance / RUL / risk), used on the demo and inference pages. */
export default function AssistantPanel({ assistant, delay = 0 }: AssistantPanelProps) {
  return (
    <GlassCard glow="cyan" delay={delay} className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-neon-cyan" />
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">AI Maintenance Assistant</h3>
      </div>
      <div className="flex flex-col gap-4">
        {ROWS.map((row, i) => {
          const Icon = row.icon;
          const text = assistant[row.key];
          if (!text) return null;
          return (
            <motion.div
              key={row.key}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35, delay: delay + i * 0.08 }}
              className="flex gap-3"
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${row.color}`} />
              <div>
                <p className={`text-[11px] font-semibold uppercase tracking-wide ${row.color}`}>{row.label}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-slate-300">{text}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </GlassCard>
  );
}
