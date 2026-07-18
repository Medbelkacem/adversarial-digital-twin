"use client";

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  color?: string;
  formatValue?: (v: number) => string;
}

/** Labeled range slider with live monospace readout — used in the failure
 * selector control panel (severity, rpm, load, noise, temperature, etc). */
export default function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  color = "#22d3ee",
  formatValue,
}: SliderProps) {
  const display = formatValue ? formatValue(value) : `${value}${unit}`;
  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-between">
        <label className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</label>
        <span className="font-readout text-xs font-semibold" style={{ color }}>
          {display}
        </span>
      </div>
      <input
        type="range"
        className="neon-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{
          background: `linear-gradient(90deg, ${color}55 ${((value - min) / (max - min)) * 100}%, rgba(255,255,255,0.06) ${((value - min) / (max - min)) * 100}%)`,
        }}
      />
    </div>
  );
}
