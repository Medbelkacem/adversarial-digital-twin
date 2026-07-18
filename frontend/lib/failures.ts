// ---------------------------------------------------------------------------
// Static failure-mode taxonomy. This mirrors what the backend's /failures
// endpoint should return, but lives here too so every screen renders
// immediately (colors, labels, physics blurbs) even before the network
// round-trip resolves — and works fully offline via lib/mock.ts.
// ---------------------------------------------------------------------------
import type { FailureId, FailureMeta, MachineId, MachineMeta, SeverityBand } from "./types";

export interface FailureColor {
  base: string; // hex
  glow: string; // tailwind glow-shadow class
  text: string; // tailwind text color class
  bg: string; // tailwind bg color class (low opacity)
  border: string;
}

export const FAILURE_COLORS: Record<FailureId, FailureColor> = {
  healthy: {
    base: "#34d399",
    glow: "shadow-glow-emerald",
    text: "text-neon-emerald",
    bg: "bg-neon-emerald/10",
    border: "border-neon-emerald/40",
  },
  bearing_defect: {
    base: "#ef4444",
    glow: "shadow-glow-red",
    text: "text-neon-red",
    bg: "bg-neon-red/10",
    border: "border-neon-red/40",
  },
  rotor_imbalance: {
    base: "#f59e0b",
    glow: "shadow-glow-amber",
    text: "text-neon-amber",
    bg: "bg-neon-amber/10",
    border: "border-neon-amber/40",
  },
  shaft_misalignment: {
    base: "#8b5cf6",
    glow: "shadow-glow-violet",
    text: "text-neon-violet",
    bg: "bg-neon-violet/10",
    border: "border-neon-violet/40",
  },
  broken_gear_tooth: {
    base: "#fb7185",
    glow: "shadow-glow-red",
    text: "text-rose-400",
    bg: "bg-rose-400/10",
    border: "border-rose-400/40",
  },
  cavitation: {
    base: "#22d3ee",
    glow: "shadow-glow-cyan",
    text: "text-neon-cyan",
    bg: "bg-neon-cyan/10",
    border: "border-neon-cyan/40",
  },
  looseness: {
    base: "#f97316",
    glow: "shadow-glow-amber",
    text: "text-orange-400",
    bg: "bg-orange-400/10",
    border: "border-orange-400/40",
  },
  bent_shaft: {
    base: "#a78bfa",
    glow: "shadow-glow-violet",
    text: "text-violet-400",
    bg: "bg-violet-400/10",
    border: "border-violet-400/40",
  },
  lubrication_degradation: {
    base: "#eab308",
    glow: "shadow-glow-amber",
    text: "text-yellow-400",
    bg: "bg-yellow-400/10",
    border: "border-yellow-400/40",
  },
  rotor_rub: {
    base: "#f43f5e",
    glow: "shadow-glow-red",
    text: "text-red-400",
    bg: "bg-red-400/10",
    border: "border-red-400/40",
  },
  electrical_imbalance: {
    base: "#38bdf8",
    glow: "shadow-glow-cyan",
    text: "text-sky-400",
    bg: "bg-sky-400/10",
    border: "border-sky-400/40",
  },
};

export const FAILURES: FailureMeta[] = [
  {
    id: "healthy",
    name: "Healthy Baseline",
    description: "Machine operating within normal tolerances — no defect signature present.",
    physics: "Pure 1x rotational harmonic with low-amplitude broadband noise floor.",
    severity_band: "none",
  },
  {
    id: "bearing_defect",
    name: "Bearing Defect",
    description: "Localized spall on the outer/inner race or rolling element.",
    physics: "Impulsive energy at BPFO/BPFI/BSF with harmonic sidebands modulated by shaft speed.",
    severity_band: "high",
  },
  {
    id: "rotor_imbalance",
    name: "Rotor Imbalance",
    description: "Uneven mass distribution causing centrifugal excitation once per revolution.",
    physics: "Dominant 1x shaft-frequency peak, amplitude scales with the square of rotational speed.",
    severity_band: "medium",
  },
  {
    id: "shaft_misalignment",
    name: "Shaft Misalignment",
    description: "Angular or parallel offset between coupled shafts.",
    physics: "Strong 2x harmonic (and often 3x) with high axial vibration component.",
    severity_band: "medium",
  },
  {
    id: "broken_gear_tooth",
    name: "Broken Gear Tooth",
    description: "Fractured or chipped tooth on a meshing gear.",
    physics: "Impulsive transient once per revolution of the damaged gear, sidebands around GMF.",
    severity_band: "critical",
  },
  {
    id: "cavitation",
    name: "Cavitation",
    description: "Vapor bubble formation and collapse in pump flow path.",
    physics: "Broadband high-frequency random noise, often 2-20 kHz, non-harmonic.",
    severity_band: "high",
  },
  {
    id: "looseness",
    name: "Mechanical Looseness",
    description: "Loose foundation bolts or excessive bearing clearance.",
    physics: "Rich harmonic series (1x-5x+) with truncated/clipped waveform asymmetry.",
    severity_band: "medium",
  },
  {
    id: "bent_shaft",
    name: "Bent Shaft",
    description: "Permanent shaft bow from thermal or mechanical overload.",
    physics: "Elevated 1x with strong axial signature, phase shift across bearings.",
    severity_band: "medium",
  },
  {
    id: "lubrication_degradation",
    name: "Lubrication Degradation",
    description: "Insufficient or contaminated lubricant film in bearing interface.",
    physics: "Rising high-frequency noise floor and friction-induced broadband energy.",
    severity_band: "low",
  },
  {
    id: "rotor_rub",
    name: "Rotor Rub",
    description: "Rotor contacting stator or seal, generating rubbing friction.",
    physics: "Sub- and super-harmonics of 1x with sudden impact transients and chaotic content.",
    severity_band: "critical",
  },
  {
    id: "electrical_imbalance",
    name: "Electrical Imbalance",
    description: "Unequal phase voltages/currents in the driving motor.",
    physics: "Sidebands around line frequency and 2x line frequency, twice-slip modulation.",
    severity_band: "medium",
  },
];

export const FAILURE_MAP: Record<FailureId, FailureMeta> = FAILURES.reduce(
  (acc, f) => ({ ...acc, [f.id]: f }),
  {} as Record<FailureId, FailureMeta>
);

export const MACHINES: MachineMeta[] = [
  { id: "motor", name: "Induction Motor", description: "3-phase AC induction motor, drive-end bearing monitored.", default_rpm: 1780, icon: "cog" },
  { id: "pump", name: "Centrifugal Pump", description: "Single-stage centrifugal pump on flooded suction.", default_rpm: 2950, icon: "droplets" },
  { id: "fan", name: "Industrial Fan", description: "Belt-driven axial fan, large overhung rotor mass.", default_rpm: 1450, icon: "fan" },
  { id: "gearbox", name: "Reduction Gearbox", description: "Two-stage helical gearbox, 4.2:1 ratio.", default_rpm: 1180, icon: "settings" },
  { id: "compressor", name: "Reciprocating Compressor", description: "Two-cylinder reciprocating air compressor.", default_rpm: 890, icon: "wind" },
];

export const MACHINE_MAP: Record<MachineId, MachineMeta> = MACHINES.reduce(
  (acc, m) => ({ ...acc, [m.id]: m }),
  {} as Record<MachineId, MachineMeta>
);

export const SEVERITY_BAND_COLOR: Record<SeverityBand, string> = {
  none: "#34d399",
  low: "#a3e635",
  medium: "#f59e0b",
  high: "#fb923c",
  critical: "#ef4444",
};

export function severityToColor(sev: number): string {
  if (sev < 0.2) return "#34d399";
  if (sev < 0.4) return "#a3e635";
  if (sev < 0.6) return "#f59e0b";
  if (sev < 0.8) return "#fb923c";
  return "#ef4444";
}

export function riskLevelColor(level: string): string {
  switch (level) {
    case "low":
      return "#34d399";
    case "medium":
      return "#f59e0b";
    case "high":
      return "#fb923c";
    case "critical":
      return "#ef4444";
    default:
      return "#22d3ee";
  }
}

export const HEADLINE_DEMO_FAILURES: FailureId[] = [
  "bearing_defect",
  "rotor_imbalance",
  "shaft_misalignment",
  "broken_gear_tooth",
];
