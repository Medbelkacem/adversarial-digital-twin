"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { useMemo } from "react";

interface FreqMarker {
  label: string;
  freq: number;
  color?: string;
}

interface FFTChartProps {
  freq: number[];
  magnitude: number[];
  color?: string;
  height?: number;
  markers?: FreqMarker[];
  maxFreq?: number;
}

/** Frequency-domain magnitude spectrum with optional dominant-frequency markers. */
export default function FFTChart({ freq, magnitude, color = "#8b5cf6", height = 260, markers = [], maxFreq }: FFTChartProps) {
  const data = useMemo(() => {
    const filtered = freq.map((f, i) => ({ f: +f.toFixed(2), m: magnitude[i] ?? 0 }));
    return maxFreq ? filtered.filter((d) => d.f <= maxFreq) : filtered;
  }, [freq, magnitude, maxFreq]);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: -2, bottom: 0 }}>
        <defs>
          <linearGradient id="fft-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.5} />
            <stop offset="95%" stopColor={color} stopOpacity={0.03} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.1)" vertical={false} />
        <XAxis
          dataKey="f"
          tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
          tickFormatter={(v) => `${v}Hz`}
          axisLine={{ stroke: "rgba(148,163,184,0.15)" }}
          tickLine={false}
          minTickGap={40}
        />
        <YAxis tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }} axisLine={false} tickLine={false} width={40} />
        <Tooltip
          contentStyle={{
            background: "rgba(11,18,32,0.92)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 10,
            fontSize: 12,
            fontFamily: "monospace",
          }}
          labelFormatter={(v) => `${Number(v).toFixed(1)} Hz`}
          formatter={(v: number) => [v.toFixed(4), "magnitude"]}
        />
        {markers.map((mk) => (
          <ReferenceLine
            key={mk.label}
            x={+mk.freq.toFixed(2)}
            stroke={mk.color ?? "#f59e0b"}
            strokeDasharray="4 3"
            label={{ value: mk.label, position: "top", fill: mk.color ?? "#f59e0b", fontSize: 10 }}
          />
        ))}
        <Area type="monotone" dataKey="m" stroke={color} strokeWidth={1.5} fill="url(#fft-grad)" dot={false} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
