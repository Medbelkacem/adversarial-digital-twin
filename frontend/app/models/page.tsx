"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Boxes, Download, ChevronDown, CheckCircle2, Cpu, Layers3 } from "lucide-react";
import clsx from "clsx";

import GlassCard from "@/components/GlassCard";
import Section from "@/components/Section";
import LoadingPulse from "@/components/LoadingPulse";
import StatPill from "@/components/StatPill";

import { getModels } from "@/lib/api";
import { familyLabel } from "@/lib/models";
import type { ModelRegistryEntry } from "@/lib/types";

const EXPORT_FORMATS = [
  { id: "onnx", label: "ONNX", ext: "onnx", mime: "application/octet-stream" },
  { id: "torchscript", label: "TorchScript", ext: "pt", mime: "application/octet-stream" },
  { id: "savedmodel", label: "SavedModel", ext: "pb", mime: "application/octet-stream" },
];

/** Deep-learning families across both backends (live `kind` + mock `type`). */
function isDeep(type: string) {
  return type === "deep" || type === "deep-learning";
}

function typeBadgeClass(type: string) {
  return isDeep(type)
    ? "border-neon-violet/40 bg-neon-violet/10 text-neon-violet"
    : "border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan";
}

function ExportMenu({ model }: { model: ModelRegistryEntry }) {
  const [open, setOpen] = useState(false);
  const [lastExport, setLastExport] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function doExport(fmt: (typeof EXPORT_FORMATS)[number]) {
    // Client-side stub export: generates a small descriptor file so the
    // button produces a real, working download in this offline-first demo.
    const payload = JSON.stringify(
      { model: model.name, id: model.id, format: fmt.label, accuracy: model.accuracy, exported_at: new Date().toISOString() },
      null,
      2
    );
    const blob = new Blob([payload], { type: fmt.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${model.id}.${fmt.ext}`;
    a.click();
    URL.revokeObjectURL(url);
    setLastExport(fmt.label);
    setOpen(false);
    setTimeout(() => setLastExport(null), 2500);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 transition-colors hover:bg-white/10"
      >
        <Download className="h-3.5 w-3.5" /> Export <ChevronDown className="h-3 w-3" />
      </button>
      {open && (
        <div className="glass-strong absolute right-0 top-full z-20 mt-1.5 w-40 overflow-hidden rounded-lg border border-white/10 py-1 shadow-glass">
          {EXPORT_FORMATS.map((fmt) => (
            <button
              key={fmt.id}
              onClick={() => doExport(fmt)}
              className="block w-full px-3 py-1.5 text-left text-xs text-slate-300 hover:bg-white/5"
            >
              {fmt.label}
            </button>
          ))}
        </div>
      )}
      {lastExport && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute right-0 top-full z-20 mt-1.5 flex items-center gap-1 whitespace-nowrap rounded-lg border border-neon-emerald/40 bg-neon-emerald/10 px-2.5 py-1 text-[11px] text-neon-emerald"
        >
          <CheckCircle2 className="h-3 w-3" /> Exported as {lastExport}
        </motion.div>
      )}
    </div>
  );
}

export default function ModelsPage() {
  const [models, setModels] = useState<ModelRegistryEntry[] | null>(null);
  const [source, setSource] = useState<"live" | "mock" | null>(null);

  useEffect(() => {
    getModels().then((res) => {
      setModels(res.data.models);
      setSource(res.source);
    });
  }, []);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">Model Registry</h1>
          <p className="text-sm text-slate-500">Versioned catalog of trained predictive-maintenance models.</p>
        </div>
        {source && <StatPill label="source" value={source === "live" ? "LIVE API" : "MOCK ENGINE"} color={source === "live" ? "emerald" : "amber"} pulse />}
      </div>

      <Section icon={<Boxes className="h-4 w-4" />} title={`${models?.length ?? "—"} Registered Models`}>
        {!models ? (
          <GlassCard className="flex h-40 items-center justify-center p-8">
            <LoadingPulse label="Loading registry..." />
          </GlassCard>
        ) : (
          <GlassCard className="overflow-x-auto p-0">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/8 bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-4 py-3 font-medium">Model</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Version</th>
                  <th className="px-4 py-3 font-medium">Accuracy</th>
                  <th className="px-4 py-3 font-medium">Size</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Export</th>
                </tr>
              </thead>
              <tbody>
                {models.map((m, i) => (
                  <tr key={m.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-medium text-slate-200">
                        {isDeep(m.type) ? <Layers3 className="h-4 w-4 text-neon-violet" /> : <Cpu className="h-4 w-4 text-neon-cyan" />}
                        {m.name}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={clsx("rounded-full border px-2 py-0.5 text-[10px] font-medium", typeBadgeClass(m.type))}>{familyLabel(m.type)}</span>
                    </td>
                    <td className="px-4 py-3 font-readout text-slate-400">v1.{models.length - i}.0</td>
                    <td className="px-4 py-3 font-readout text-slate-200">{(m.accuracy * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3 font-readout text-slate-400">{m.size_kb > 1024 ? `${(m.size_kb / 1024).toFixed(2)} MB` : `${m.size_kb.toFixed(0)} KB`}</td>
                    <td className="px-4 py-3 font-readout text-xs text-slate-500">{new Date(m.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <span
                        className={clsx(
                          "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                          i === 0 ? "border-neon-emerald/40 bg-neon-emerald/10 text-neon-emerald" : "border-white/10 bg-white/5 text-slate-400"
                        )}
                      >
                        {i === 0 ? "production" : "archived"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <ExportMenu model={m} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassCard>
        )}
      </Section>
    </div>
  );
}
