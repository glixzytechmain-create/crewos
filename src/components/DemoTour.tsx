import { useNavigate } from 'react-router'
import { ArrowRight, X } from 'lucide-react'
import { useCrewStore } from '@/lib/store'

const STEPS = [
  {
    title: '1. Mobile-first Employee Check-In',
    body: 'Amara is already verified at 07:58. Open Employee Attendance to test the 60s ManagerKey countdown, geofence check, and signed proof-of-presence receipt.',
    route: '/app/attendance',
  },
  {
    title: '2. Issue a 60s ManagerKey',
    body: 'Switch to ManagerKey to issue a one-time 6-digit PIN bound to one crew member and one site, with a live 60-second countdown.',
    route: '/manager/key',
  },
  {
    title: '3. Try to Fake It (Anti-Fraud)',
    body: 'On Manager Overview, click "Try to fake it" to simulate GPS spoofing, key reuse, or buddy punching—and watch CrewOS catch it.',
    route: '/manager/overview',
  },
  {
    title: '4. Grounded AI Shift Brief & Copilot',
    body: 'Inspect the AI Shift Brief with inline record citations and permission boundaries, or ask Crew Copilot a question.',
    route: '/manager/copilot',
  },
  {
    title: '5. Audit Trail & CSV Export',
    body: 'Export verified attendance to CSV on Reports or inspect the immutable-style audit log in Admin.',
    route: '/manager/reports',
  },
]

export default function DemoTour() {
  const tourOpen = useCrewStore((s) => s.tourOpen)
  const tourStep = useCrewStore((s) => s.tourStep)
  const setTour = useCrewStore((s) => s.setTour)
  const navigate = useNavigate()

  if (!tourOpen) return null
  const current = STEPS[tourStep] ?? STEPS[0]

  const goStep = (idx: number) => {
    if (idx >= STEPS.length) {
      setTour(false, 0)
      return
    }
    setTour(true, idx)
    navigate(STEPS[idx].route)
  }

  return (
    <div
      role="dialog"
      aria-label="Guided demo tour"
      className="fixed bottom-20 right-4 z-50 w-[min(360px,calc(100vw-2rem))] border border-ink bg-paper p-4 shadow-lg md:bottom-6 md:right-6"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="mono-label text-orange-2">
          Guided Tour · {tourStep + 1}/{STEPS.length}
        </span>
        <button
          type="button"
          onClick={() => setTour(false, 0)}
          className="p-1 text-muted hover:text-ink"
          aria-label="Close tour"
        >
          <X className="size-4" />
        </button>
      </div>
      <h3 className="mt-1.5 font-display text-[16px] font-semibold text-ink">{current.title}</h3>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{current.body}</p>
      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setTour(false, 0)}
          className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted hover:text-ink"
        >
          Skip tour
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(current.route)}
            className="border border-rule bg-white px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink hover:bg-paper-2"
          >
            Open page
          </button>
          <button
            type="button"
            onClick={() => goStep(tourStep + 1)}
            className="flex items-center gap-1 bg-ink px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-paper hover:bg-ink-2"
          >
            {tourStep === STEPS.length - 1 ? 'Finish' : 'Next'}
            <ArrowRight className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
