# Adversarial Digital Twin — Frontend

Synthetic Failure Generator for Predictive Maintenance. A dark, futuristic
industrial control-room dashboard built with Next.js 14 (App Router),
TypeScript, Tailwind CSS, Framer Motion, Recharts, and Three.js
(`@react-three/fiber` / `@react-three/drei`).

## Getting started

```bash
npm install
cp .env.local.example .env.local   # point NEXT_PUBLIC_API_URL at your backend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The app works fully **offline** — if `NEXT_PUBLIC_API_URL` is unreachable,
every page transparently falls back to a bundled physics-based synthetic
data engine (`lib/mock.ts`), so the whole product is demoable with the
backend down. A status pill in the top bar shows whether you're on the
live backend or the offline mock engine.

## Scripts

| Command         | Description                        |
| ---------------- | ----------------------------------- |
| `npm run dev`     | Start the dev server (localhost:3000) |
| `npm run build`   | Production build                    |
| `npm run start`   | Start the production server         |
| `npm run lint`    | Run ESLint                          |

## Environment variables

Copy `.env.local.example` to `.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

All backend calls are made to `${NEXT_PUBLIC_API_URL}/api/v1/*`.

## Project structure

```
app/            Route segments (App Router) — one folder per page
components/     Reusable UI components (glass cards, gauges, charts, 3D motor, ...)
lib/            api.ts (typed client), mock.ts (offline engine), types.ts,
                failures.ts (taxonomy + colors), theme.ts, store.ts (zustand)
```

## Pages

- `/` — Landing / hero
- `/dashboard` — Live control room (failure selector, 3D twin, spectral viewers, AI verdict)
- `/demo` — Jury demo mode (sub-10-second guided diagnosis)
- `/datasets` — Synthetic dataset generator + explorer
- `/training` — Model training dashboard (ROC/PR curves, confusion matrix, embeddings)
- `/inference` — Ad-hoc inference on simulated or uploaded signals
- `/models` — Model registry with export actions

## Docker

```bash
docker build -t adversarial-digital-twin-frontend .
docker run -p 3000:3000 -e NEXT_PUBLIC_API_URL=http://backend:8000 adversarial-digital-twin-frontend
```
