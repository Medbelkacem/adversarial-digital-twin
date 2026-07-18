"use client";

// ---------------------------------------------------------------------------
// Live machine heartbeat — a continuously scrolling vibration trace fed by the
// backend WebSocket (/ws/stream), with a rolling AI verdict. Falls back to a
// client-side synthetic stream when the socket is unreachable, so it always
// animates. Reconnects (debounced) when the selected machine / fault / severity
// changes, so dragging the dashboard controls visibly moves the live signal.
// ---------------------------------------------------------------------------
import { useEffect, useRef, useState } from "react";
import { Radio, Activity } from "lucide-react";
import clsx from "clsx";

import { connectStream, type DataSource } from "@/lib/api";
import { severityToColor } from "@/lib/failures";
import FailureBadge from "@/components/FailureBadge";
import type { FailureId, MachineId, WsStreamFrame } from "@/lib/types";

interface LiveFeedProps {
  machine_type: MachineId;
  failure_mode: FailureId;
  severity: number;
  rpm: number;
  className?: string;
}

const BUFFER = 180; // points held in the scrolling window

export default function LiveFeed({ machine_type, failure_mode, severity, rpm, className }: LiveFeedProps) {
  const [values, setValues] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<{ prediction: string; confidence: number } | null>(null);
  const [source, setSource] = useState<DataSource | null>(null);
  const bufRef = useRef<number[]>([]);

  // (Re)connect when the selection settles. Bucketing severity/rpm avoids
  // thrashing the socket on every drag tick.
  const sevBucket = Math.round(severity * 10) / 10;
  const rpmBucket = Math.round(rpm / 50) * 50;

  useEffect(() => {
    let handle: { stop: () => void } | null = null;
    const timer = setTimeout(() => {
      bufRef.current = [];
      setValues([]);
      handle = connectStream(
        { machine_type, failure_mode, severity: sevBucket, rpm: rpmBucket },
        (frame: WsStreamFrame) => {
          const buf = bufRef.current;
          buf.push(frame.value);
          if (buf.length > BUFFER) buf.splice(0, buf.length - BUFFER);
          setValues([...buf]);
          setVerdict({ prediction: frame.prediction, confidence: frame.confidence });
        },
        (src) => setSource(src)
      );
    }, 350);

    return () => {
      clearTimeout(timer);
      handle?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [machine_type, failure_mode, sevBucket, rpmBucket]);

  const color = severityToColor(severity);

  // Build an auto-scaled SVG polyline across a 1000x100 viewBox.
  const W = 1000;
  const H = 100;
  const peak = Math.max(0.4, ...values.map((v) => Math.abs(v)));
  const points =
    values.length > 1
      ? values
          .map((v, i) => {
            const x = (i / (BUFFER - 1)) * W;
            const y = H / 2 - (v / peak) * (H / 2 - 6);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(" ")
      : "";

  return (
    <div className={clsx("relative overflow-hidden rounded-2xl", className)}>
      <div className="flex items-center justify-between gap-3 px-4 pt-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
          <Activity className="h-3.5 w-3.5 text-neon-cyan" />
          Live Machine Feed
        </div>
        <div className="flex items-center gap-3">
          {verdict && (
            <div className="flex items-center gap-2">
              <FailureBadge failureId={verdict.prediction} size="sm" />
              <span className="font-readout text-[11px] text-slate-400">{Math.round(verdict.confidence * 100)}%</span>
            </div>
          )}
          <span
            className={clsx(
              "flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-readout text-[10px] uppercase tracking-wide",
              source === "live"
                ? "border-neon-emerald/40 bg-neon-emerald/10 text-neon-emerald"
                : "border-neon-amber/40 bg-neon-amber/10 text-neon-amber"
            )}
          >
            <Radio className="h-3 w-3 animate-pulse-slow" />
            {source === "live" ? "live ws" : source === "mock" ? "synth" : "…"}
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-2 h-20 w-full">
        <defs>
          <linearGradient id="livefeed-fade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={color} stopOpacity="0" />
            <stop offset="12%" stopColor={color} stopOpacity="1" />
            <stop offset="100%" stopColor={color} stopOpacity="1" />
          </linearGradient>
        </defs>
        <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
        {points && (
          <polyline
            points={points}
            fill="none"
            stroke="url(#livefeed-fade)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
}
