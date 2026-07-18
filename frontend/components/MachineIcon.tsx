"use client";

import { Cog, Droplets, Fan, Settings, Wind, type LucideProps } from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  cog: Cog,
  droplets: Droplets,
  fan: Fan,
  settings: Settings,
  wind: Wind,
};

interface MachineIconProps extends LucideProps {
  icon: string;
}

/** Maps a machine's `icon` string id (from lib/failures.ts) to a lucide icon. */
export default function MachineIcon({ icon, ...rest }: MachineIconProps) {
  const Icon = ICON_MAP[icon] ?? Cog;
  return <Icon {...rest} />;
}
