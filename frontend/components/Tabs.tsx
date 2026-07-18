"use client";

import { ReactNode, useState } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";

export interface TabItem {
  id: string;
  label: string;
  icon?: ReactNode;
}

interface TabsProps {
  items: TabItem[];
  defaultId?: string;
  onChange?: (id: string) => void;
  children: (activeId: string) => ReactNode;
  className?: string;
}

/** Simple pill-style tab switcher with animated active indicator. */
export default function Tabs({ items, defaultId, onChange, children, className }: TabsProps) {
  const [active, setActive] = useState(defaultId ?? items[0]?.id);

  return (
    <div className={className}>
      <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto rounded-xl border border-white/8 bg-white/[0.03] p-1.5">
        {items.map((item) => {
          const isActive = item.id === active;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActive(item.id);
                onChange?.(item.id);
              }}
              className={clsx(
                "relative flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors",
                isActive ? "text-base-900" : "text-slate-400 hover:text-slate-200"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="tabs-active-pill"
                  className="absolute inset-0 rounded-lg bg-neon-cyan"
                  transition={{ type: "spring", stiffness: 500, damping: 34 }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                {item.icon}
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
      {children(active)}
    </div>
  );
}
