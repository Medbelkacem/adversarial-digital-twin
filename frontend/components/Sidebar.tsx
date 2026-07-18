"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Sparkles,
  Database,
  GraduationCap,
  ScanSearch,
  Boxes,
  Home,
  ChevronsLeft,
  ChevronsRight,
  Radio,
} from "lucide-react";
import { useAppStore } from "@/lib/store";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/dashboard", label: "Control Room", icon: LayoutDashboard },
  { href: "/demo", label: "Jury Demo", icon: Sparkles },
  { href: "/datasets", label: "Datasets", icon: Database },
  { href: "/training", label: "Training", icon: GraduationCap },
  { href: "/inference", label: "Inference", icon: ScanSearch },
  { href: "/models", label: "Model Registry", icon: Boxes },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar } = useAppStore();

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 76 : 232 }}
      transition={{ duration: 0.25, ease: "easeInOut" }}
      className="glass sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r border-white/8 py-5 md:flex"
    >
      <div className="flex items-center gap-2.5 px-4">
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-neon-cyan/20 to-neon-violet/20 ring-1 ring-white/10">
          <Radio className="h-5 w-5 text-neon-cyan" />
          <span className="absolute inset-0 rounded-lg animate-pulse-slow ring-1 ring-neon-cyan/40" />
        </div>
        {!sidebarCollapsed && (
          <div className="overflow-hidden">
            <p className="whitespace-nowrap text-[13px] font-bold leading-tight tracking-tight text-slate-100">
              ADVERSARIAL
            </p>
            <p className="whitespace-nowrap text-[10px] font-medium tracking-widest text-neon-cyan">DIGITAL TWIN</p>
          </div>
        )}
      </div>

      <nav className="mt-8 flex flex-1 flex-col gap-1 px-3">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "bg-neon-cyan/10 text-neon-cyan" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              )}
              title={sidebarCollapsed ? item.label : undefined}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-active"
                  className="absolute inset-0 rounded-xl border border-neon-cyan/30"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <Icon className="relative z-10 h-[18px] w-[18px] shrink-0" />
              {!sidebarCollapsed && <span className="relative z-10 whitespace-nowrap">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <button
        onClick={toggleSidebar}
        className="mx-3 flex items-center justify-center gap-2 rounded-xl border border-white/8 py-2 text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-300"
      >
        {sidebarCollapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
      </button>
    </motion.aside>
  );
}
