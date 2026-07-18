"use client";

import { useState } from "react";
import { ArrowUpDown, Crown } from "lucide-react";
import clsx from "clsx";
import type { ModelResult } from "@/lib/types";

interface ModelComparisonTableProps {
  results: ModelResult[];
  bestModel?: string;
  selected?: string;
  onSelect?: (model: string) => void;
}

type SortKey = keyof Pick<ModelResult, "accuracy" | "precision" | "recall" | "f1" | "train_time_ms" | "model_size_kb" | "inference_ms">;

const COLUMNS: { key: SortKey; label: string; fmt: (v: number) => string }[] = [
  { key: "accuracy", label: "Accuracy", fmt: (v) => `${(v * 100).toFixed(2)}%` },
  { key: "precision", label: "Precision", fmt: (v) => `${(v * 100).toFixed(2)}%` },
  { key: "recall", label: "Recall", fmt: (v) => `${(v * 100).toFixed(2)}%` },
  { key: "f1", label: "F1", fmt: (v) => `${(v * 100).toFixed(2)}%` },
  { key: "inference_ms", label: "Latency", fmt: (v) => `${v.toFixed(2)}ms` },
  { key: "train_time_ms", label: "Train Time", fmt: (v) => `${(v / 1000).toFixed(2)}s` },
  { key: "model_size_kb", label: "Size", fmt: (v) => (v > 1024 ? `${(v / 1024).toFixed(2)}MB` : `${v.toFixed(0)}KB`) },
];

/** Sortable, selectable model-comparison table for the training dashboard. */
export default function ModelComparisonTable({ results, bestModel, selected, onSelect }: ModelComparisonTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("f1");
  const [asc, setAsc] = useState(false);

  const sorted = [...results].sort((a, b) => (asc ? a[sortKey] - b[sortKey] : b[sortKey] - a[sortKey]));

  return (
    <div className="overflow-x-auto rounded-xl border border-white/8">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="border-b border-white/8 bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
            <th className="px-4 py-3 font-medium">Model</th>
            {COLUMNS.map((col) => (
              <th key={col.key} className="px-4 py-3 font-medium">
                <button
                  className="flex items-center gap-1 hover:text-slate-200"
                  onClick={() => {
                    if (sortKey === col.key) setAsc(!asc);
                    else {
                      setSortKey(col.key);
                      setAsc(false);
                    }
                  }}
                >
                  {col.label}
                  <ArrowUpDown className="h-3 w-3 opacity-50" />
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const isBest = r.model === bestModel;
            const isSelected = r.model === selected;
            return (
              <tr
                key={r.model}
                onClick={() => onSelect?.(r.model)}
                className={clsx(
                  "cursor-pointer border-b border-white/5 transition-colors last:border-0 hover:bg-white/[0.04]",
                  isSelected && "bg-neon-cyan/5"
                )}
              >
                <td className="px-4 py-3 font-medium text-slate-200">
                  <div className="flex items-center gap-2">
                    {isBest && <Crown className="h-3.5 w-3.5 text-neon-amber" />}
                    {r.model}
                  </div>
                </td>
                {COLUMNS.map((col) => (
                  <td key={col.key} className="px-4 py-3 font-readout text-slate-300">
                    {col.fmt(r[col.key])}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
