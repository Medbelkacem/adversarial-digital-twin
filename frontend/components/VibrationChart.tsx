"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useMemo } from "react";

interface VibrationChartProps {
  time: number[];
  signal: number[];
  color?: string;
  height?: number;
  unit?: string;
  animated?: boolean;
}

/** Time-domain vibration waveform (area chart, glow fill). */
export default function VibrationChart({ time, signal, color = "#22d3ee", height = 260, unit = "mm/s", animated = false }: VibrationChartProps) {
  const data = useMemo(
    () => time.map((t, i) => ({ t: +t.toFixed(4), v: signal[i] ?? 0 })),
    [time, signal]
  );
  const gradId = useMemo(() => `vib-grad-${color.replace("#", "")}`, [color]);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: -2, bottom: 0 }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.45} />
            <stop offset="95%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.1)" vertical={false} />
        <XAxis
          dataKey="t"
          tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
          tickFormatter={(v) => `${v.toFixed(2)}s`}
          axisLine={{ stroke: "rgba(148,163,184,0.15)" }}
          tickLine={false}
          minTickGap={40}
        />
        <YAxis
          tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
          axisLine={false}
          tickLine={false}
          width={40}
        />
        <Tooltip
          contentStyle={{
            background: "rgba(11,18,32,0.92)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 10,
            fontSize: 12,
            fontFamily: "monospace",
          }}
          labelFormatter={(v) => `t = ${Number(v).toFixed(4)}s`}
          formatter={(v: number) => [`${v.toFixed(4)} ${unit}`, "amplitude"]}
        />
        <Area
          type="monotone"
          dataKey="v"
          stroke={color}
          strokeWidth={1.5}
          fill={`url(#${gradId})`}
          isAnimationActive={animated}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
