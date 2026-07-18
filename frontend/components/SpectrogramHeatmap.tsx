"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

interface SpectrogramHeatmapProps {
  freq: number[];
  time: number[];
  power: number[][]; // power[freqIndex][timeIndex]
  height?: number;
}

// Neon thermal colormap: deep navy -> cyan -> violet -> amber -> red
const STOPS: Array<{ t: number; c: [number, number, number] }> = [
  { t: 0.0, c: [5, 8, 16] },
  { t: 0.22, c: [8, 47, 73] },
  { t: 0.42, c: [34, 211, 238] },
  { t: 0.65, c: [139, 92, 246] },
  { t: 0.85, c: [245, 158, 11] },
  { t: 1.0, c: [239, 68, 68] },
];

function heatColor(t: number): [number, number, number] {
  const clamped = Math.min(1, Math.max(0, t));
  for (let i = 0; i < STOPS.length - 1; i++) {
    const a = STOPS[i];
    const b = STOPS[i + 1];
    if (clamped >= a.t && clamped <= b.t) {
      const localT = (clamped - a.t) / (b.t - a.t || 1);
      return [
        Math.round(a.c[0] + (b.c[0] - a.c[0]) * localT),
        Math.round(a.c[1] + (b.c[1] - a.c[1]) * localT),
        Math.round(a.c[2] + (b.c[2] - a.c[2]) * localT),
      ];
    }
  }
  return STOPS[STOPS.length - 1].c;
}

/** Canvas-rendered spectrogram heatmap (freq x time power matrix). */
export default function SpectrogramHeatmap({ freq, time, power, height = 280 }: SpectrogramHeatmapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ f: number; t: number; p: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !power.length || !power[0]?.length) return;
    const rows = power.length; // freq bins
    const cols = power[0].length; // time bins
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let max = 0;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) if (power[i][j] > max) max = power[i][j];
    max = max || 1e-9;

    const img = ctx.createImageData(cols, rows);
    for (let i = 0; i < rows; i++) {
      const destRow = rows - 1 - i; // low freq at bottom
      for (let j = 0; j < cols; j++) {
        const norm = Math.pow(Math.min(1, power[i][j] / max), 0.45);
        const [r, g, b] = heatColor(norm);
        const idx = (destRow * cols + j) * 4;
        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [power]);

  const freqMax = freq[freq.length - 1] ?? 0;
  const timeMax = time[time.length - 1] ?? 0;
  const timeMin = time[0] ?? 0;

  function handleMove(e: MouseEvent<HTMLDivElement>) {
    if (!containerRef.current || !power.length) return;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const cols = power[0]?.length ?? 1;
    const rows = power.length;
    const j = Math.min(cols - 1, Math.max(0, Math.floor(relX * cols)));
    const i = Math.min(rows - 1, Math.max(0, Math.floor((1 - relY) * rows)));
    setHover({
      f: freq[i] ?? 0,
      t: time[j] ?? 0,
      p: power[i]?.[j] ?? 0,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  }

  return (
    <div>
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-xl border border-white/8"
        style={{ height }}
        onMouseMove={handleMove}
        onMouseLeave={() => setHover(null)}
      >
        <canvas ref={canvasRef} className="h-full w-full" style={{ imageRendering: "auto" }} />
        {/* Axis labels */}
        <div className="pointer-events-none absolute bottom-1 left-2 font-readout text-[10px] text-slate-400">
          {timeMin.toFixed(2)}s
        </div>
        <div className="pointer-events-none absolute bottom-1 right-2 font-readout text-[10px] text-slate-400">
          {timeMax.toFixed(2)}s
        </div>
        <div className="pointer-events-none absolute left-2 top-1 font-readout text-[10px] text-slate-400">
          {freqMax.toFixed(0)}Hz
        </div>
        <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 font-readout text-[10px] text-slate-500">
          time →
        </div>
        {hover && (
          <div
            className="glass-strong pointer-events-none absolute z-10 rounded-lg border border-white/15 px-2.5 py-1.5 font-readout text-[10px] text-slate-200 shadow-glass"
            style={{
              left: Math.min(hover.x + 10, (containerRef.current?.clientWidth ?? 200) - 130),
              top: Math.max(hover.y - 44, 0),
            }}
          >
            <div>freq: {hover.f.toFixed(1)} Hz</div>
            <div>time: {hover.t.toFixed(3)} s</div>
            <div>power: {hover.p.toFixed(4)}</div>
          </div>
        )}
      </div>
      {/* Colorbar legend */}
      <div className="mt-2 flex items-center gap-2">
        <span className="text-[10px] text-slate-500">low</span>
        <div
          className="h-2 flex-1 rounded-full"
          style={{
            background: `linear-gradient(90deg, ${STOPS.map((s) => `rgb(${s.c.join(",")})`).join(",")})`,
          }}
        />
        <span className="text-[10px] text-slate-500">high power</span>
      </div>
    </div>
  );
}
