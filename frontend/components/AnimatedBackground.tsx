"use client";

// Subtle animated grid + scanline + radial glow backdrop used behind every
// page. Pure CSS/SVG — no external assets, CSP-safe.
export default function AnimatedBackground() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden bg-base-900">
      <div className="absolute inset-0 bg-grid bg-grid-animated opacity-60" />
      <div className="absolute inset-0 bg-radial-fade" />
      <div className="scanline-overlay" />
      {/* Corner glows */}
      <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-neon-cyan/10 blur-[120px]" />
      <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-neon-violet/10 blur-[120px]" />
      <div className="absolute top-1/2 left-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neon-emerald/5 blur-[140px]" />
      {/* Vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-base-900/80" />
    </div>
  );
}
