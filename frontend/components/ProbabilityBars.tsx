"use client";

import { motion } from "framer-motion";
import { FAILURE_COLORS, FAILURE_MAP } from "@/lib/failures";
import type { FailureId } from "@/lib/types";

interface ProbabilityBarsProps {
  probabilities: Record<string, number>;
  topN?: number;
}

/** Horizontal ranked probability bars for classifier output. */
export default function ProbabilityBars({ probabilities, topN = 6 }: ProbabilityBarsProps) {
  const sorted = Object.entries(probabilities)
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN);

  return (
    <div className="flex flex-col gap-2.5">
      {sorted.map(([id, p], i) => {
        const meta = FAILURE_MAP[id as FailureId];
        const colors = FAILURE_COLORS[id as FailureId] ?? FAILURE_COLORS.healthy;
        return (
          <div key={id}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-slate-300">{meta?.name ?? id}</span>
              <span className={`font-readout font-semibold ${colors.text}`}>{(p * 100).toFixed(1)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${p * 100}%` }}
                transition={{ duration: 0.6, delay: i * 0.05, ease: "easeOut" }}
                className="h-full rounded-full"
                style={{ background: colors.base, boxShadow: `0 0 8px ${colors.base}88` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
