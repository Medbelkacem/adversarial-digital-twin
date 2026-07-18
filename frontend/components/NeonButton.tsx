"use client";

import { ReactNode } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import clsx from "clsx";

// Extend framer-motion's own button prop type (not React.ButtonHTMLAttributes)
// to avoid an onDrag/HTMLMotionProps type conflict between native DOM drag
// events and framer-motion's pan/drag gesture handlers.
interface NeonButtonProps extends HTMLMotionProps<"button"> {
  children: ReactNode;
  variant?: "cyan" | "violet" | "emerald" | "amber" | "red" | "ghost";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<string, string> = {
  cyan: "bg-neon-cyan/15 border-neon-cyan/50 text-neon-cyan hover:bg-neon-cyan/25 hover:shadow-glow-cyan",
  violet: "bg-neon-violet/15 border-neon-violet/50 text-neon-violet hover:bg-neon-violet/25 hover:shadow-glow-violet",
  emerald: "bg-neon-emerald/15 border-neon-emerald/50 text-neon-emerald hover:bg-neon-emerald/25 hover:shadow-glow-emerald",
  amber: "bg-neon-amber/15 border-neon-amber/50 text-neon-amber hover:bg-neon-amber/25 hover:shadow-glow-amber",
  red: "bg-neon-red/15 border-neon-red/50 text-neon-red hover:bg-neon-red/25 hover:shadow-glow-red",
  ghost: "bg-white/5 border-white/10 text-slate-200 hover:bg-white/10",
};

const SIZE_CLASSES: Record<string, string> = {
  sm: "text-xs px-3 py-1.5 gap-1.5",
  md: "text-sm px-4 py-2.5 gap-2",
  lg: "text-base px-6 py-3.5 gap-2.5",
};

/** Primary CTA button with neon border glow + press animation. */
export default function NeonButton({
  children,
  variant = "cyan",
  size = "md",
  icon,
  loading,
  className,
  disabled,
  ...rest
}: NeonButtonProps) {
  return (
    <motion.button
      whileHover={{ scale: disabled ? 1 : 1.02 }}
      whileTap={{ scale: disabled ? 1 : 0.97 }}
      disabled={disabled || loading}
      className={clsx(
        "inline-flex items-center justify-center rounded-xl border font-medium backdrop-blur-md transition-all duration-200",
        "disabled:cursor-not-allowed disabled:opacity-40",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...rest}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon
      )}
      {children}
    </motion.button>
  );
}
