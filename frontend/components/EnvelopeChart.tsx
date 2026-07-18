"use client";

import { useMemo } from "react";
import FFTChart from "./FFTChart";
import { CHART_SERIES_COLORS } from "@/lib/theme";

interface EnvelopeChartProps {
  freq: number[];
  magnitude: number[];
  defectMarkers: Record<string, number>;
  height?: number;
}

const MARKER_LABELS: Record<string, string> = {
  shaft: "1x",
  "2x_shaft": "2x",
  bpfo: "BPFO",
  bpfi: "BPFI",
  bsf: "BSF",
  ftf: "FTF",
  gmf: "GMF",
};

/** Envelope (demodulated) spectrum with bearing/gear defect-frequency markers. */
export default function EnvelopeChart({ freq, magnitude, defectMarkers, height = 260 }: EnvelopeChartProps) {
  const markers = useMemo(
    () =>
      Object.entries(defectMarkers).map(([key, f], i) => ({
        label: MARKER_LABELS[key] ?? key,
        freq: f,
        color: CHART_SERIES_COLORS[i % CHART_SERIES_COLORS.length],
      })),
    [defectMarkers]
  );

  return <FFTChart freq={freq} magnitude={magnitude} color="#34d399" height={height} markers={markers} />;
}
