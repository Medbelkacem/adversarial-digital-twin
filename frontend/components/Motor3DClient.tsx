"use client";

// ---------------------------------------------------------------------------
// Client-only entry point for the 3D twin.
//
// Three responsibilities, all in service of demo resilience:
//   1. Dynamically import the Three.js motor with ssr:false (react-three-fiber
//      touches window/canvas at module load).
//   2. Probe for WebGL support up front and skip the canvas entirely when it is
//      unavailable — avoids even attempting a renderer that will throw.
//   3. Wrap the canvas in an error boundary so a runtime WebGL failure (context
//      creation error, context loss, GPU reset) degrades to a polished static
//      fallback instead of white-screening the whole page.
// ---------------------------------------------------------------------------
import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import LoadingPulse from "./LoadingPulse";
import Motor3DFallback from "./Motor3DFallback";

interface Motor3DProps {
  rpm?: number;
  severity?: number;
  color?: string;
  interactive?: boolean;
  className?: string;
}

const Motor3D = dynamic(() => import("./Motor3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <LoadingPulse label="Rendering 3D twin..." />
    </div>
  ),
});

/** Best-effort probe: can this browser create a WebGL context at all? */
function detectWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    return !!gl;
  } catch {
    return false;
  }
}

// Error boundaries must be class components. This one catches errors thrown
// while mounting/committing the R3F canvas (e.g. "Error creating WebGL context")
// and swaps in the static schematic fallback.
class WebGLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // Swallow: the fallback UI is the recovery. Kept quiet so the demo console
    // stays clean; the visual fallback is the user-facing signal.
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Drop-in replacement for the raw <Motor3D> canvas that never crashes the page.
 * Same prop surface; renders the Three.js twin when WebGL is available and a
 * static animated schematic otherwise.
 */
export default function Motor3DSafe(props: Motor3DProps) {
  // null = still probing (client only); true/false = decided.
  const [webgl, setWebgl] = useState<boolean | null>(null);

  useEffect(() => {
    setWebgl(detectWebGL());
  }, []);

  const fallback = (
    <Motor3DFallback rpm={props.rpm} severity={props.severity} color={props.color} className={props.className} />
  );

  if (webgl === null) {
    return (
      <div className={props.className}>
        <div className="flex h-full w-full items-center justify-center">
          <LoadingPulse label="Rendering 3D twin..." />
        </div>
      </div>
    );
  }

  if (webgl === false) return fallback;

  return (
    <WebGLBoundary fallback={fallback}>
      <Motor3D {...props} />
    </WebGLBoundary>
  );
}
