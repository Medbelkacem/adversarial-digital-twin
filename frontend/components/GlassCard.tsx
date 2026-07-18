"use client";

import { motion, HTMLMotionProps } from "framer-motion";
import clsx from "clsx";
import { ReactNode } from "react";

interface GlassCardProps extends Omit<HTMLMotionProps<"div">, "children"> {
  children: ReactNode;
  className?: string;
  glow?: "cyan" | "violet" | "emerald" | "amber" | "red" | "none";
  hover?: boolean;
  delay?: number;
}

const GLOW_CLASS: Record<string, string> = {
  cyan: "hover:shadow-glow-cyan",
  violet: "hover:shadow-glow-violet",
  emerald: "hover:shadow-glow-emerald",
  amber: "hover:shadow-glow-amber",
  red: "hover:shadow-glow-red",
  none: "",
};

/** Standard glassmorphism panel used throughout the app. */
export default function GlassCard({
  children,
  className,
  glow = "none",
  hover = true,
  delay = 0,
  ...rest
}: GlassCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
      className={clsx(
        "glass rounded-2xl transition-shadow duration-300",
        hover && GLOW_CLASS[glow],
        className
      )}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
