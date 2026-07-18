"use client";

import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ZAxis } from "recharts";
import { useMemo } from "react";
import type { EmbeddingPoint } from "@/lib/types";
import { FAILURE_COLORS, FAILURE_MAP } from "@/lib/failures";
import type { FailureId } from "@/lib/types";

interface EmbeddingScatterProps {
  points: EmbeddingPoint[];
  method?: string;
  height?: number;
}

/** 2D latent-embedding scatter (t-SNE/UMAP style), one series per class. */
export default function EmbeddingScatter({ points, method = "t-SNE", height = 380 }: EmbeddingScatterProps) {
  const byLabel = useMemo(() => {
    const map = new Map<string, EmbeddingPoint[]>();
    points.forEach((p) => {
      if (!map.has(p.label)) map.set(p.label, []);
      map.get(p.label)!.push(p);
    });
    return Array.from(map.entries());
  }, [points]);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 8, right: 20, left: -2, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.1)" />
        <XAxis
          type="number"
          dataKey="x"
          name={`${method}-1`}
          tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
          axisLine={{ stroke: "rgba(148,163,184,0.15)" }}
          tickLine={false}
        />
        <YAxis
          type="number"
          dataKey="y"
          name={`${method}-2`}
          tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
          axisLine={false}
          tickLine={false}
        />
        <ZAxis range={[36, 36]} />
        <Tooltip
          cursor={{ strokeDasharray: "3 3" }}
          contentStyle={{
            background: "rgba(11,18,32,0.92)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 10,
            fontSize: 11,
            fontFamily: "monospace",
          }}
          formatter={(value: number, name: string) => [value.toFixed(2), name]}
          labelFormatter={() => ""}
        />
        <Legend wrapperStyle={{ fontSize: 10 }} />
        {byLabel.map(([label, pts]) => {
          const colors = FAILURE_COLORS[label as FailureId] ?? FAILURE_COLORS.healthy;
          return (
            <Scatter
              key={label}
              name={FAILURE_MAP[label as FailureId]?.name ?? label}
              data={pts}
              fill={colors.base}
              fillOpacity={0.75}
              isAnimationActive={false}
            />
          );
        })}
      </ScatterChart>
    </ResponsiveContainer>
  );
}
