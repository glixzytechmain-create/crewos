# CrewOS — Workforce OS for Hourly Crews

> **Demo Mode Notice:** CrewOS is a frontend-only hackathon prototype. All crew data, GPS coordinates, ManagerKey PINs, and AI responses are simulated locally in the browser using a unified Zustand store (`src/lib/store.ts`) persisted to `localStorage` with a live simulated clock.

## Setup

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│  React 19 + Vite + Tailwind v4 (Lazy-loaded Routes)      │
│  ├── / (Landing)                                         │
│  ├── /app/* (Employee: Home, Attendance, Schedule, ...)  │
│  ├── /manager/* (Manager: Overview, Key, Copilot, ...)   │
│  └── /admin/* (Admin: Org, People, Policies, Audit)      │
└───────────────────────────┬──────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────┐
│  Unified Store & Simulated Clock (src/lib/store.ts)      │
│  • Single source of truth for all derived metrics        │
│  • 1s simulated clock + "+15m" / "Reset" controls        │
│  • Persisted in localStorage (crewoss-demo-store-v1)     │
└───────────────────────────┬──────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────┐
│  Mock API & Grounded AI Layer (src/lib/mockApi.ts)       │
│  • generateShiftBrief(): citations + confidence + scope  │
│  • queryCrewCopilot(): role-scoped permission boundaries │
│  • exportAttendanceCsv(): audit-backed CSV export        │
└──────────────────────────────────────────────────────────┘
```

## What is Simulated vs Real

| Capability | Status | Details |
| --- | --- | --- |
| UI, routing, responsive layout | **Real** | React 19, React Router v7, Tailwind v4, Recharts |
| State persistence & derived metrics | **Real (client-side)** | Zustand + `localStorage` (`src/lib/store.ts`) |
| CSV export | **Real (client-side)** | Generates downloadable `.csv` from live store events |
| ManagerKey 60s countdown & validation | **Simulated** | Driven by the client-side simulated clock |
| GPS geofence & device fingerprint | **Simulated** | Uses seeded site coordinates & simulated distances |
| AI Shift Brief & Crew Copilot | **Simulated (deterministic)** | Grounded in exact store record IDs with permission checks |
| Offline check-in queue | **Simulated** | Toggle "Offline" in sidebar to queue & reconcile tokens |

## AI Implementation & Responsible AI

- **Grounded Citations:** Every sentence in the Shift Brief links to exact record IDs (`ev-*`, `sh-*`, `anom-*`, `lv-*`).
- **Transparency:** Displays a "What I used / What I didn't" breakdown, freshness timestamp, and confidence level.
- **Permission Boundaries:** Crew Copilot enforces role scope (e.g., Employee role is denied access to crew-wide payroll/attendance queries).
- **Prompt-Injection Guard:** Unverified crew chat messages are explicitly excluded from the AI Copilot context.
- **Human-in-the-Loop:** AI-proposed actions (anomaly escalation, cover broadcasts) require explicit manager approval and write to the Audit Trail.
