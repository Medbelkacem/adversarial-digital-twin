"use client";

import { Fragment, useMemo, useState } from "react";
import { FAILURE_MAP } from "@/lib/failures";
import type { FailureId } from "@/lib/types";

interface ConfusionMatrixProps {
  matrix: number[][];
  labels: string[];
}

/** Confusion-matrix heatmap grid, cyan intensity scaled by cell value. */
export default function ConfusionMatrix({ matrix, labels }: ConfusionMatrixProps) {
  const [hoverCell, setHoverCell] = useState<{ i: number; j: number } | null>(null);
  const max = useMemo(() => Math.max(...matrix.flat(), 1), [matrix]);

  const shortLabel = (id: string) => {
    const name = FAILURE_MAP[id as FailureId]?.name ?? id;
    return name.length > 12 ? name.slice(0, 11) + "…" : name;
  };

  return (
    <div className="overflow-x-auto">
      <div className="inline-block min-w-full">
        <div
          className="grid gap-[3px]"
          style={{ gridTemplateColumns: `120px repeat(${labels.length}, minmax(38px, 1fr))` }}
        >
          <div />
          {labels.map((l, j) => (
            <div key={j} className="flex h-16 items-end justify-center pb-1 text-center text-[9px] text-slate-500">
              <span className="origin-bottom -rotate-45 whitespace-nowrap">{shortLabel(l)}</span>
            </div>
          ))}
          {matrix.map((row, i) => (
            <Fragment key={i}>
              <div className="flex items-center truncate pr-2 text-right text-[10px] text-slate-400">
                {shortLabel(labels[i])}
              </div>
              {row.map((v, j) => {
                const intensity = v / max;
                const isDiagonal = i === j;
                const isHover = hoverCell?.i === i && hoverCell?.j === j;
                return (
                  <div
                    key={`${i}-${j}`}
                    onMouseEnter={() => setHoverCell({ i, j })}
                    onMouseLeave={() => setHoverCell(null)}
                    className="relative flex aspect-square min-w-[38px] items-center justify-center rounded-[4px] text-[10px] font-readout transition-transform"
                    style={{
                      background: isDiagonal
                        ? `rgba(34,211,238,${0.12 + intensity * 0.75})`
                        : `rgba(239,68,68,${intensity * 0.55})`,
                      color: intensity > 0.5 ? "#f8fafc" : "#94a3b8",
                      transform: isHover ? "scale(1.12)" : "scale(1)",
                      outline: isHover ? "1px solid rgba(255,255,255,0.4)" : "none",
                      zIndex: isHover ? 10 : 1,
                    }}
                    title={`${labels[i]} → ${labels[j]}: ${v}`}
                  >
                    {v}
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <p className="mt-3 text-[11px] text-slate-500">Rows = actual class · Columns = predicted class · diagonal = correct</p>
    </div>
  );
}
