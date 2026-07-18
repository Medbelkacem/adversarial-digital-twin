"use client";

import clsx from "clsx";

interface LoadingPulseProps {
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

/** Generic loading indicator — three pulsing neon dots + optional label. */
export default function LoadingPulse({ label = "Loading", className, size = "md" }: LoadingPulseProps) {
  const dotSize = size === "sm" ? "h-1.5 w-1.5" : size === "lg" ? "h-3 w-3" : "h-2 w-2";
  return (
    <div className={clsx("flex items-center gap-3 text-slate-400", className)}>
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={clsx(dotSize, "animate-pulse-slow rounded-full bg-neon-cyan")}
            style={{ animationDelay: `${i * 0.18}s` }}
          />
        ))}
      </div>
      {label && <span className="font-readout text-xs tracking-wide">{label}</span>}
    </div>
  );
}
