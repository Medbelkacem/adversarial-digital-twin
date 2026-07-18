// ---------------------------------------------------------------------------
// Central design-token registry so components/charts share one palette.
// ---------------------------------------------------------------------------

export const COLORS = {
  bg: {
    950: "#050810",
    900: "#070b14",
    800: "#0b1220",
    700: "#111a2c",
    600: "#182338",
  },
  neon: {
    cyan: "#22d3ee",
    violet: "#8b5cf6",
    emerald: "#34d399",
    amber: "#f59e0b",
    red: "#ef4444",
  },
  text: {
    primary: "#e5edf7",
    secondary: "#94a3b8",
    muted: "#64748b",
  },
  grid: "rgba(148,163,184,0.12)",
} as const;

export const CHART_SERIES_COLORS = [
  COLORS.neon.cyan,
  COLORS.neon.violet,
  COLORS.neon.emerald,
  COLORS.neon.amber,
  COLORS.neon.red,
  "#38bdf8",
  "#fb7185",
  "#a78bfa",
  "#facc15",
  "#4ade80",
  "#f472b6",
];

export function riskColor(level: string): string {
  switch (level) {
    case "low":
      return COLORS.neon.emerald;
    case "medium":
      return COLORS.neon.amber;
    case "high":
      return "#fb923c";
    case "critical":
      return COLORS.neon.red;
    default:
      return COLORS.neon.cyan;
  }
}

export function confidenceColor(conf: number): string {
  if (conf >= 0.85) return COLORS.neon.emerald;
  if (conf >= 0.6) return COLORS.neon.amber;
  return COLORS.neon.red;
}

export function tempColor(tempC: number): string {
  if (tempC < 55) return COLORS.neon.emerald;
  if (tempC < 75) return COLORS.neon.amber;
  return COLORS.neon.red;
}
