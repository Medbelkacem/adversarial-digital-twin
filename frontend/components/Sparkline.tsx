"use client";

import { LineChart, Line, ResponsiveContainer } from "recharts";
import { useMemo } from "react";

interface SparklineProps {
  values: number[];
  color?: string;
  height?: number;
}

/** Minimal axis-free line sparkline for compact previews (dataset gallery, tables). */
export default function Sparkline({ values, color = "#22d3ee", height = 48 }: SparklineProps) {
  const data = useMemo(() => values.map((v, i) => ({ i, v })), [values]);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
        <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.4} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
