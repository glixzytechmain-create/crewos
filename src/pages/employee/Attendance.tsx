import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, ArrowRight, Check, Delete, Lock, MapPin, ShieldCheck } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag, StatusDot } from '@/components/ui/StatusDot'
import { PinCells } from '@/components/product/PinCells'
import { GeofenceMap } from '@/components/product/GeofenceMap'
import { DEMO } from '@/lib/data'
import { cn } from '@/lib/utils'

type Step = 'pin' | 'verify' | 'done'

const STEPS = [
  { id: 'pin', n: '01', label: 'ManagerKey' },
  { id: 'verify', n: '02', label: 'Location' },
  { id: 'done', n: '03', label: 'Confirm' },
] as const

const CORRECT_PIN = '482906'

export default function Attendance() {
  const [searchParams] = useSearchParams()
  const replay = searchParams.get('replay')

  const [pin, setPin] = useState('')
  const [step, setStep] = useState<Step>(replay ? 'pin' : 'done')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempts, setAttempts] = useState(0)
  const [lockedLeft, setLockedLeft] = useState(0)

  useEffect(() => {
    if (replay) setStep('pin')
  }, [replay])

  useEffect(() => {
    if (lockedLeft <= 0) return
    const t = setInterval(() => setLockedLeft((l) => Math.max(0, l - 1)), 1000)
    return () => clearInterval(t)
  }, [lockedLeft])

  const stepIndex = STEPS.findIndex((s) => s.id === step)

  function press(d: string) {
    if (lockedLeft > 0) return
    setError(null)
    setPin((p) => (p.length < 6 ? p + d : p))
  }
  function backspace() {
    if (lockedLeft > 0) return
    setPin((p) => p.slice(0, -1))
  }
  function verify() {
    if (lockedLeft > 0) return
    if (pin.length < 6) {
      setError('Enter all six digits.')
      return
    }
    if (pin !== CORRECT_PIN) {
      const nextAtt = attempts + 1
      setAttempts(nextAtt)
      if (nextAtt >= 3) {
        setLockedLeft(30)
        setError('Incorrect PIN. Locked out for 30s.')
      } else {
        setError(`Incorrect ManagerKey. (${3 - nextAtt} attempts left) · try 482906`)
      }
      return
    }
    setStep('verify')
    setChecking(true)
    window.setTimeout(() => setChecking(false), 1000)
  }
  function reset() {
    setPin('')
    setStep('pin')
    setChecking(false)
    setError(null)
    setAttempts(0)
    setLockedLeft(0)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Attendance"
        title="Check in"
        meta={`${DEMO.day} · Downtown site · 08:00–16:00`}
        actions={
          <Tag tone="green">
            <StatusDot tone="green" pulse /> Gate open
          </Tag>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_336px]">
        <div className="docket overflow-hidden">
          <div className="grid grid-cols-3 divide-x divide-rule border-b border-rule bg-paper-2">
            {STEPS.map((s, i) => {
              const active = s.id === step
              const done = stepIndex > i
              return (
                <div key={s.id} className="flex items-center gap-2 px-3 py-2.5">
                  <span
                    className={cn(
                      'flex size-5 items-center justify-center border font-mono text-[9px]',
                      done
                        ? 'border-green bg-green text-white'
                        : active
                          ? 'border-orange bg-orange text-white'
                          : 'border-rule-2 bg-white text-muted',
                    )}
                  >
                    {done ? <Check className="size-3" /> : s.n}
                  </span>
                  <span
                    className={cn(
                      'font-mono text-[10px] uppercase tracking-[0.1em]',
                      active || done ? 'text-ink' : 'text-muted',
                    )}
                  >
                    {s.label}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between border-b border-rule pb-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center bg-ink font-mono text-[11px] text-paper">AO</div>
                <div>
                  <div className="font-display text-sm font-bold">Amara Okafor</div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                    EMP-1042 · Line cook
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="mono-label !text-[9px]">Shift</div>
                <div className="font-mono text-[11px] text-ink">08:00–16:00</div>
              </div>
            </div>

            {step === 'pin' && (
              <div className="mx-auto mt-5 max-w-[380px]">
                <div className="flex items-center justify-between">
                  <span className="mono-label">Enter ManagerKey</span>
                  <span className="font-mono text-[10px] text-muted">demo 4829 06</span>
                </div>
                <PinCells value={pin} className="mt-2.5" state={error ? 'error' : 'idle'} />
                {error && <p className="mt-2 font-mono text-[10px] text-red">{error}</p>}
                {lockedLeft > 0 && (
                  <p className="mt-1 font-mono text-[10px] text-amber">
                    Rate-limited: retry in {lockedLeft}s
                  </p>
                )}

                <div className="mt-4 grid grid-cols-3 gap-1.5">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={lockedLeft > 0}
                      onClick={() => press(d)}
                      className="h-11 border border-rule bg-white font-mono text-lg text-ink transition-colors hover:bg-paper-2 active:translate-y-px disabled:opacity-50"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={lockedLeft > 0}
                    onClick={() => setPin('')}
                    className="h-11 border border-rule bg-paper-2 font-mono text-[10px] uppercase tracking-[0.1em] text-muted transition-colors hover:text-ink active:translate-y-px"
                  >
                    Clear
                  </button>
                  <button
                    key="0"
                    type="button"
                    disabled={lockedLeft > 0}
                    onClick={() => press('0')}
                    className="h-11 border border-rule bg-white font-mono text-lg text-ink transition-colors hover:bg-paper-2 active:translate-y-px"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    disabled={lockedLeft > 0}
                    onClick={backspace}
                    aria-label="Delete digit"
                    className="flex h-11 items-center justify-center border border-rule bg-white text-ink transition-colors hover:bg-paper-2 active:translate-y-px"
                  >
                    <Delete className="size-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={verify}
                  disabled={pin.length < 6 || lockedLeft > 0}
                  className={cn(
                    'mt-4 inline-flex h-11 w-full items-center justify-center gap-2 text-sm font-medium transition-colors',
                    pin.length === 6 && lockedLeft === 0
                      ? 'bg-ink text-paper hover:bg-orange'
                      : 'cursor-not-allowed bg-paper-3 text-muted',
                  )}
                >
                  Verify location <ArrowRight className="size-4" />
                </button>
                <p className="mt-2 flex items-center justify-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                  <Lock className="size-3" /> Single use · 60-second window · 3 attempts max
                </p>
              </div>
            )}

            {step === 'verify' && (
              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <span className="mono-label">Verify location</span>
                  <span className="font-mono text-[10px] text-muted">read once</span>
                </div>
                <GeofenceMap state="inside" distance="42 m" className="mt-2.5 h-[180px]" />
                <div className="mt-4 border border-rule bg-paper-2 p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[13px] text-ink-2">
                      <MapPin className="size-4 text-green" /> Inside Downtown site
                    </span>
                    <span
                      className={cn(
                        'font-mono text-[10px] uppercase tracking-[0.1em]',
                        checking ? 'text-amber' : 'text-green',
                      )}
                    >
                      {checking ? 'Checking…' : 'Verified'}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-muted">42 m from centre · mock-location check passed</div>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep('pin')}
                    className="inline-flex h-11 items-center gap-1.5 border border-rule-2 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-ink"
                  >
                    <ArrowLeft className="size-4" /> Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('done')}
                    disabled={checking}
                    className={cn(
                      'inline-flex h-11 flex-1 items-center justify-center gap-2 text-sm font-medium transition-colors',
                      checking ? 'cursor-wait bg-paper-3 text-muted' : 'bg-ink text-paper hover:bg-orange',
                    )}
                  >
                    Confirm check-in <ArrowRight className="size-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 'done' && (
              <div className="mt-5 flex flex-col items-center border border-green/30 bg-green/5 px-6 py-8 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-green text-white">
                  <Check className="size-6" />
                </div>
                <h2 className="mt-4 font-display text-xl font-extrabold">Checked in at 07:58</h2>
                <p className="mt-1 max-w-xs text-[13px] text-muted">
                  Signed by J. Ruiz. Your shift starts at 08:00. Location was read once and attached to the
                  event.
                </p>
                <div className="mt-4 grid w-full max-w-xs grid-cols-2 gap-px border border-rule bg-rule">
                  {[
                    ['Event', 'EVT-9F2A'],
                    ['Site', 'Downtown'],
                    ['Issuer', 'J. Ruiz'],
                    ['Location', '42 m'],
                  ].map(([k, v]) => (
                    <div key={k} className="bg-white px-3 py-2 text-left">
                      <div className="mono-label !text-[9px]">{k}</div>
                      <div className="font-mono text-[11px] text-ink">{v}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    onClick={reset}
                    className="inline-flex h-10 items-center border border-rule-2 bg-white px-4 text-[13px] font-medium text-ink hover:border-ink"
                  >
                    Check in again (replay)
                  </button>
                  <Link
                    to="/app/home"
                    className="inline-flex h-10 items-center gap-1.5 bg-ink px-4 text-[13px] font-medium text-paper hover:bg-orange"
                  >
                    Today's tasks <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <SectionCard title="Shift" bodyClassName="divide-y divide-rule">
            {[
              ['Site', 'Downtown'],
              ['Role', 'Line cook'],
              ['Shift', '08:00–16:00'],
              ['Break', '30 min · 12:00'],
              ['Supervisor', 'J. Ruiz'],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between px-4 py-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{k}</span>
                <span className="text-[13px] text-ink">{v}</span>
              </div>
            ))}
          </SectionCard>

          <SectionCard title="Audit trail" bodyClassName="p-4">
            <ol className="space-y-3">
              {[
                ['07:57:06', 'ManagerKey issued by J. Ruiz'],
                ['07:58:02', 'PIN entered (single use)'],
                ['07:58:03', 'Geofence verified · 42 m'],
                ['07:58:03', 'Check-in event signed'],
              ].map(([t, d], i) => (
                <li key={d} className="flex gap-3">
                  <span className={cn('mt-1 size-1.5 shrink-0 rounded-full', i === 3 ? 'bg-orange' : 'bg-rule-2')} />
                  <div>
                    <div className="font-mono text-[10px] text-muted">{t}</div>
                    <div className="text-[12px] text-ink-2">{d}</div>
                  </div>
                </li>
              ))}
            </ol>
          </SectionCard>

          <div className="border border-rule bg-white p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-orange" />
              <span className="mono-label !text-ink">Privacy</span>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              Location is read once, at check-in. CrewOS does not track movement before or after the shift.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
