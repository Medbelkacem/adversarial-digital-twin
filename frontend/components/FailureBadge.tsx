"use client";

import clsx from "clsx";
import { FAILURE_COLORS, FAILURE_MAP } from "@/lib/failures";
import type { FailureId } from "@/lib/types";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

interface FailureBadgeProps {
  failureId: FailureId | string;
  size?: "sm" | "md" | "lg";
  showIcon?: boolean;
  className?: string;
}

/** Color-coded badge for a failure mode, used across tables/cards/charts. */
export default function FailureBadge({ failureId, size = "md", showIcon = true, className }: FailureBadgeProps) {
  const meta = FAILURE_MAP[failureId as FailureId];
  const colors = FAILURE_COLORS[failureId as FailureId] ?? FAILURE_COLORS.healthy;
  const name = meta?.name ?? failureId;
  const isHealthy = failureId === "healthy";

  const sizeClasses = size === "sm" ? "text-[10px] px-2 py-0.5" : size === "lg" ? "text-sm px-3.5 py-1.5" : "text-xs px-2.5 py-1";

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border font-medium",
        colors.bg,
        colors.border,
        colors.text,
        sizeClasses,
        className
      )}
    >
      {showIcon &&
        (isHealthy ? (
          <CheckCircle2 className="h-3 w-3 shrink-0" />
        ) : (
          <AlertTriangle className="h-3 w-3 shrink-0" />
        ))}
      {name}
    </span>
  );
}
