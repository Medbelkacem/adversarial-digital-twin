import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        base: {
          950: "#050810",
          900: "#070b14",
          800: "#0b1220",
          700: "#111a2c",
          600: "#182338",
        },
        neon: {
          cyan: "#22d3ee",
          violet: "#8b5cf6",
          emerald: "#34d399",
          amber: "#f59e0b",
          red: "#ef4444",
        },
      },
      fontFamily: {
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Consolas",
          "Liberation Mono",
          "monospace",
        ],
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      backgroundImage: {
        "grid-pattern":
          "linear-gradient(rgba(34,211,238,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.06) 1px, transparent 1px)",
        "radial-fade":
          "radial-gradient(ellipse at center, rgba(34,211,238,0.12) 0%, rgba(7,11,20,0) 70%)",
      },
      boxShadow: {
        "glow-cyan": "0 0 20px rgba(34,211,238,0.35), 0 0 60px rgba(34,211,238,0.08)",
        "glow-violet": "0 0 20px rgba(139,92,246,0.35), 0 0 60px rgba(139,92,246,0.08)",
        "glow-emerald": "0 0 20px rgba(52,211,153,0.35), 0 0 60px rgba(52,211,153,0.08)",
        "glow-amber": "0 0 20px rgba(245,158,11,0.35), 0 0 60px rgba(245,158,11,0.08)",
        "glow-red": "0 0 20px rgba(239,68,68,0.35), 0 0 60px rgba(239,68,68,0.08)",
        glass: "0 8px 32px rgba(0,0,0,0.35)",
      },
      animation: {
        "grid-pan": "grid-pan 40s linear infinite",
        scanline: "scanline 6s linear infinite",
        "pulse-slow": "pulse-slow 3s ease-in-out infinite",
        "border-flow": "border-flow 6s linear infinite",
        float: "float 6s ease-in-out infinite",
        "spin-slow": "spin 12s linear infinite",
      },
      keyframes: {
        "grid-pan": {
          "0%": { backgroundPosition: "0 0" },
          "100%": { backgroundPosition: "80px 80px" },
        },
        scanline: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100%)" },
        },
        "pulse-slow": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
        "border-flow": {
          "0%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
          "100%": { backgroundPosition: "0% 50%" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
