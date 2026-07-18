"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Factory as FactoryIcon, User, Wifi, WifiOff, LogOut, Settings, Menu } from "lucide-react";
import clsx from "clsx";
import { getHealth } from "@/lib/api";
import { FACTORIES, useAppStore } from "@/lib/store";
import type { Factory } from "@/lib/types";

const HEALTH_POLL_MS = 15000;

export default function TopBar() {
  const { factory, setFactory, backendOnline, setBackendOnline } = useAppStore();
  const [version, setVersion] = useState<string>("");
  const [modelReady, setModelReady] = useState<boolean | null>(null);
  const [factoryOpen, setFactoryOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const factoryRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mounted = true;
    async function poll() {
      const res = await getHealth();
      if (!mounted) return;
      setBackendOnline(res.source === "live");
      setVersion(res.data.version);
      // model_ready is only meaningful for the live backend; mock is always ready.
      setModelReady(res.data.model_ready ?? true);
    }
    poll();
    const id = setInterval(poll, HEALTH_POLL_MS);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, [setBackendOnline]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (factoryRef.current && !factoryRef.current.contains(e.target as Node)) setFactoryOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Live but the fast-inference model is still warm-training: warn the presenter
  // so a premature Jury-Demo click doesn't silently time out to the mock engine.
  const warming = backendOnline === true && modelReady === false;
  const statusLabel =
    backendOnline === null
      ? "Checking"
      : backendOnline === false
        ? "Offline · Mock Data"
        : warming
          ? "Warming model…"
          : "Live Backend";

  return (
    <header className="glass sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/8 px-4 md:px-6">
      <div className="flex items-center gap-3 md:hidden">
        <Menu className="h-5 w-5 text-slate-400" />
      </div>

      {/* Backend health pill */}
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
        <span
          className={clsx(
            "h-2 w-2 rounded-full",
            backendOnline === null && "bg-slate-500 animate-pulse",
            backendOnline === true && !warming && "bg-neon-emerald glow-pulse-emerald",
            warming && "bg-neon-amber glow-pulse-amber",
            backendOnline === false && "bg-neon-amber glow-pulse-amber"
          )}
        />
        {backendOnline ? (
          <Wifi className={clsx("h-3.5 w-3.5", warming ? "text-neon-amber" : "text-neon-emerald")} />
        ) : (
          <WifiOff className="h-3.5 w-3.5 text-neon-amber" />
        )}
        <span className="hidden font-readout text-xs text-slate-300 sm:inline">{statusLabel}</span>
        {version && <span className="hidden font-readout text-[10px] text-slate-600 lg:inline">v{version}</span>}
      </div>

      <div className="flex-1" />

      {/* Factory selector */}
      <div className="relative" ref={factoryRef}>
        <button
          onClick={() => setFactoryOpen((v) => !v)}
          className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 transition-colors hover:bg-white/10"
        >
          <FactoryIcon className="h-4 w-4 text-neon-violet" />
          <span className="hidden max-w-[140px] truncate sm:inline">{factory.name}</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
        </button>
        {factoryOpen && (
          <div className="glass-strong absolute right-0 top-full mt-2 w-64 overflow-hidden rounded-xl border border-white/10 py-1.5 shadow-glass">
            {FACTORIES.map((f: Factory) => (
              <button
                key={f.id}
                onClick={() => {
                  setFactory(f);
                  setFactoryOpen(false);
                }}
                className={clsx(
                  "flex w-full flex-col items-start gap-0.5 px-3.5 py-2 text-left text-sm transition-colors hover:bg-white/5",
                  f.id === factory.id ? "text-neon-cyan" : "text-slate-300"
                )}
              >
                <span className="font-medium">{f.name}</span>
                <span className="text-xs text-slate-500">{f.location}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* User avatar menu (mock auth) */}
      <div className="relative" ref={userRef}>
        <button
          onClick={() => setUserOpen((v) => !v)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-neon-cyan/30 to-neon-violet/30 ring-1 ring-white/15 transition-transform hover:scale-105"
        >
          <User className="h-4 w-4 text-slate-100" />
        </button>
        {userOpen && (
          <div className="glass-strong absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-xl border border-white/10 py-1.5 shadow-glass">
            <div className="border-b border-white/8 px-3.5 py-2.5">
              <p className="text-sm font-medium text-slate-200">Reliability Engineer</p>
              <p className="truncate text-xs text-slate-500">m.laouar@univ-batna2.dz</p>
            </div>
            <button className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-slate-300 hover:bg-white/5">
              <Settings className="h-4 w-4" /> Preferences
            </button>
            <button className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-slate-300 hover:bg-white/5">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
