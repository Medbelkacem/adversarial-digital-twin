"use client";

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { useMemo } from "react";
import type { ModelResult } from "@/lib/types";
import { CHART_SERIES_COLORS } from "@/lib/theme";

interface PrChartProps {
  results: ModelResult[];
  height?: number;
}

/** Multi-line Precision-Recall curve comparison across trained models. */
export default function PrChart({ results, height = 320 }: PrChartProps) {
  const plottable = useMemo(
    () => results.filter((r) => Array.isArray(r.pr?.precision) && r.pr!.precision!.length > 0),
    [results]
  );

  const data = useMemo(() => {
    const points = 21;
    return Array.from({ length: points }, (_, i) => {
      const row: Record<string, number> = { recall: +(i / (points - 1)).toFixed(3) };
      plottable.forEach((r) => {
        row[r.model] = r.pr!.precision![i] ?? 0;
      });
      return row;
    });
  }, [plottable]);

  if (plottable.length === 0) {
    return (
      <div className="flex items-center justify-center py-16 text-xs text-slate-500" style={{ height }}>
        No precision-recall curves available for the selected models.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 20, left: -2, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.1)" />
        <XAxis
          dataKey="recall"
          type="number"
          domain={[0, 1]}
          tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
          axisLine={{ stroke: "rgba(148,163,184,0.15)" }}
          tickLine={false}
          label={{ value: "Recall", position: "insideBottom", offset: -2, fill: "#475569", fontSize: 10 }}
        />
        <YAxis
          domain={[0, 1]}
          tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
          axisLine={false}
          tickLine={false}
          label={{ value: "Precision", angle: -90, position: "insideLeft", fill: "#475569", fontSize: 10 }}
        />
        <Tooltip
          contentStyle={{
            background: "rgba(11,18,32,0.92)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 10,
            fontSize: 11,
            fontFamily: "monospace",
          }}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {plottable.map((r, i) => (
          <Line
            key={r.model}
            dataKey={r.model}
            name={`${r.model} (AP ${(r.pr?.ap ?? 0).toFixed(3)})`}
            stroke={CHART_SERIES_COLORS[i % CHART_SERIES_COLORS.length]}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
