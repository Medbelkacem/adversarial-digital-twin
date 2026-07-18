"use client";

import { motion } from "framer-motion";
import { useMemo } from "react";

interface GaugeProps {
  value: number; // raw value
  min?: number;
  max?: number;
  label: string;
  unit?: string;
  color?: string; // hex
  size?: number;
  formatValue?: (v: number) => string;
  subtext?: string;
}

/** Radial SVG gauge (arc 0-270deg) used for confidence / temperature / risk. */
export default function Gauge({
  value,
  min = 0,
  max = 1,
  label,
  unit = "",
  color = "#22d3ee",
  size = 160,
  formatValue,
  subtext,
}: GaugeProps) {
  const clamped = Math.min(max, Math.max(min, value));
  const pct = (clamped - min) / (max - min || 1);

  const radius = size / 2 - 14;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.75; // 270 degrees of the circle used
  const arcLength = circumference * arcFraction;
  const gapLength = circumference - arcLength;
  const dashOffset = useMemo(() => arcLength * (1 - pct), [arcLength, pct]);

  const display = formatValue ? formatValue(value) : `${Math.round(pct * 100)}${unit}`;

  return (
    <div className="flex flex-col items-center" style={{ width: size }}>
      {/* Wrapper matches the SVG's full (unrotated) layout box exactly — a
          CSS rotation does not shrink an element's box for layout purposes,
          so sizing this any smaller than `size` let the arc bleed into the
          label below it. Centering the readout in this full box instead of
          bottom-anchoring it keeps it visually centered in the ring. */}
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="absolute left-0 top-0 -rotate-[135deg]"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={10}
            strokeDasharray={`${arcLength} ${gapLength}`}
            strokeLinecap="round"
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={10}
            strokeDasharray={`${arcLength} ${gapLength}`}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 6px ${color})` }}
            initial={{ strokeDashoffset: arcLength }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-readout text-2xl font-bold" style={{ color }}>
            {display}
          </span>
          {subtext && <span className="mt-0.5 text-[10px] text-slate-500">{subtext}</span>}
        </div>
      </div>
      <span className="-mt-2 text-xs uppercase tracking-wider text-slate-400">{label}</span>
    </div>
  );
}
