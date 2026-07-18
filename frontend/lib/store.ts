// ---------------------------------------------------------------------------
// Lightweight global UI state (zustand) — factory selector, sidebar collapse,
// and the last-known backend connectivity source (live vs mock) so the top
// bar health pill and any page can read/update it without prop drilling.
// ---------------------------------------------------------------------------
import { create } from "zustand";
import type { Factory } from "./types";

export const FACTORIES: Factory[] = [
  { id: "fac-01", name: "Batna Assembly Plant", location: "Batna, DZ" },
  { id: "fac-02", name: "Rotterdam Rolling Mill", location: "Rotterdam, NL" },
  { id: "fac-03", name: "Chonburi Powertrain Hub", location: "Chonburi, TH" },
];

interface AppState {
  factory: Factory;
  setFactory: (f: Factory) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  backendOnline: boolean | null; // null = checking
  setBackendOnline: (v: boolean | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  factory: FACTORIES[0],
  setFactory: (f) => set({ factory: f }),
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  backendOnline: null,
  setBackendOnline: (v) => set({ backendOnline: v }),
}));
