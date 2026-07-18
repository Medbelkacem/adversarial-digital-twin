"use client";

import Gauge from "./Gauge";
import { confidenceColor } from "@/lib/theme";

interface ConfidenceMeterProps {
  confidence: number; // 0-1
  size?: number;
}

/** Radial confidence gauge with severity-aware coloring. */
export default function ConfidenceMeter({ confidence, size = 160 }: ConfidenceMeterProps) {
  const color = confidenceColor(confidence);
  return (
    <Gauge
      value={confidence}
      min={0}
      max={1}
      label="AI Confidence"
      color={color}
      size={size}
      formatValue={(v) => `${Math.round(v * 100)}%`}
      subtext={confidence >= 0.85 ? "high certainty" : confidence >= 0.6 ? "moderate" : "low certainty"}
    />
  );
}
