"use client";

// ---------------------------------------------------------------------------
// Static, dependency-free stand-in for the Three.js <Motor3D> twin.
//
// Rendered whenever WebGL is unavailable or the R3F canvas throws (e.g. no GPU
// context on a projector / VM / remote-desktop / hardware-acceleration-off
// browser). It is intentionally polished — an animated rotor schematic that
// reacts to severity — so a WebGL failure never white-screens the demo and
// still reads as a deliberate "twin" visual rather than an error state.
// ---------------------------------------------------------------------------
import { useMemo } from "react";
import clsx from "clsx";

interface Motor3DFallbackProps {
  rpm?: number;
  severity?: number; // 0-1 → red tint + faster wobble
  color?: string;
  className?: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const m = hex.replace("#", "");
  const v = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  const n = parseInt(v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Blend two hex colors; t in [0,1]. */
function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

export default function Motor3DFallback({
  rpm = 1780,
  severity = 0,
  color = "#22d3ee",
  className,
}: Motor3DFallbackProps) {
  const accent = useMemo(() => lerpHex(color, "#ef4444", Math.min(1, severity * 1.1)), [color, severity]);
  // Faster shaft spin at higher rpm; clamp for legibility.
  const shaftSpin = useMemo(() => Math.max(1.4, Math.min(6, 4200 / Math.max(rpm, 200))), [rpm]);
  const wobble = severity > 0.05;

  return (
    <div className={clsx("relative flex items-center justify-center overflow-hidden", className)}>
      {/* radial glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: `radial-gradient(ellipse at center, ${accent}22 0%, transparent 68%)` }}
      />

      <div
        className={clsx("relative", wobble && "animate-[float_2.4s_ease-in-out_infinite]")}
        style={{ width: "min(78%, 340px)", aspectRatio: "1 / 1" }}
      >
        <svg viewBox="0 0 200 200" className="h-full w-full" role="img" aria-label="Rotor schematic twin">
          <defs>
            <radialGradient id="hubGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.9" />
              <stop offset="100%" stopColor={accent} stopOpacity="0.15" />
            </radialGradient>
          </defs>

          {/* outer stator ring — slow rotation */}
          <g className="origin-center animate-[spin_18s_linear_infinite]" style={{ transformBox: "fill-box" }}>
            <circle cx="100" cy="100" r="86" fill="none" stroke={accent} strokeOpacity="0.28" strokeWidth="1.5" strokeDasharray="4 7" />
          </g>

          {/* mid ring — counter rotation */}
          <g className="origin-center animate-[spin_11s_linear_infinite_reverse]" style={{ transformBox: "fill-box" }}>
            <circle cx="100" cy="100" r="68" fill="none" stroke={accent} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="1 10" />
          </g>

          {/* housing */}
          <circle cx="100" cy="100" r="54" fill={accent} fillOpacity="0.05" stroke={accent} strokeOpacity="0.5" strokeWidth="1.5" />

          {/* rotating rotor + fan blades */}
          <g
            className="origin-center"
            style={{
              transformBox: "fill-box",
              animation: `spin ${shaftSpin}s linear infinite`,
            }}
          >
            {Array.from({ length: 8 }).map((_, i) => (
              <rect
                key={i}
                x="97"
                y="52"
                width="6"
                height="30"
                rx="3"
                fill={accent}
                fillOpacity="0.85"
                transform={`rotate(${i * 45} 100 100)`}
              />
            ))}
            <circle cx="100" cy="100" r="20" fill="url(#hubGrad)" stroke={accent} strokeWidth="1.5" />
            <circle cx="100" cy="100" r="6" fill={accent} />
          </g>

          {/* severity warning pulse */}
          {severity > 0.55 && (
            <circle cx="100" cy="100" r="54" fill="none" stroke="#ef4444" strokeWidth="2" className="animate-[pulse-slow_1.4s_ease-in-out_infinite]" strokeOpacity="0.7" />
          )}
        </svg>
      </div>

      {/* subtle corner label so it reads as intentional schematic */}
      <span className="pointer-events-none absolute right-3 top-3 rounded-md border border-white/10 bg-base-900/70 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-slate-400 backdrop-blur-sm">
        schematic view
      </span>
    </div>
  );
}
