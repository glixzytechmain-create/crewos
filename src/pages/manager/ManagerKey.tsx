import { useEffect, useState } from 'react'
import { KeyRound, RefreshCw, ShieldCheck, Users } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { StatusDot, Tag } from '@/components/ui/StatusDot'
import { CREW } from '@/lib/data'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

const SITES = ['Downtown', 'Riverside']

type BatchKey = {
  id: string
  name: string
  role: string
  code: string
  expires: string
}

export default function ManagerKeyPage() {
  const [employee, setEmployee] = useState(CREW[0].name)
  const [site, setSite] = useState(SITES[0])
  const [code, setCode] = useState<string | null>(null)
  const [secs, setSecs] = useState(60)
  const [batchKeys, setBatchKeys] = useState<BatchKey[] | null>(null)

  useEffect(() => {
    if (!code) return
    setSecs(60)
    const id = window.setInterval(() => {
      setSecs((s) => {
        if (s <= 1) {
          window.clearInterval(id)
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [code])

  const expired = code !== null && secs === 0
  const pct = (secs / 60) * 100
  const fmt = (n: number) =>
    `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`

  function generate() {
    const digits = Array.from({ length: 6 }, () => Math.floor(Math.random() * 10)).join('')
    setCode(`${digits.slice(0, 3)} ${digits.slice(3)}`)
    toast.success('ManagerKey issued', {
      description: `${employee} · ${site} · 60-second window`,
    })
  }

  function generateBatch() {
    const siteCrew = CREW.filter((c) => c.site === site)
    const list: BatchKey[] = siteCrew.map((c) => {
      const d = Array.from({ length: 6 }, () => Math.floor(Math.random() * 10)).join('')
      return {
        id: c.id,
        name: c.name,
        role: c.role,
        code: `${d.slice(0, 3)} ${d.slice(3)}`,
        expires: '00:59',
      }
    })
    setBatchKeys(list)
    toast.success(`Issued ${list.length} keys for ${site}`, {
      description: 'Batch window active for 60 seconds',
    })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="ManagerKey"
        title="Issue a key"
        meta="Single use · expires in 60 seconds · signed by you"
        actions={
          <Tag tone="orange">
            <StatusDot tone="orange" pulse /> Issuing as J. Ruiz
          </Tag>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1fr]">
        <SectionCard title="New key" bodyClassName="p-5">
          <div className="space-y-4">
            <div>
              <label className="mono-label mb-1.5 block" htmlFor="employee">
                Employee
              </label>
              <select
                id="employee"
                value={employee}
                onChange={(e) => setEmployee(e.target.value)}
                className="h-10 w-full border border-rule bg-white px-3 text-[13px] text-ink outline-none focus:border-ink"
              >
                {CREW.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} · {c.role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mono-label mb-1.5 block" htmlFor="site">
                Site
              </label>
              <select
                id="site"
                value={site}
                onChange={(e) => setSite(e.target.value)}
                className="h-10 w-full border border-rule bg-white px-3 text-[13px] text-ink outline-none focus:border-ink"
              >
                {SITES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <span className="mono-label mb-1.5 block">Shift</span>
              <div className="border border-rule bg-paper-2 px-3 py-2 font-mono text-[11px] text-muted">
                08:00–16:00 · line cook
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={generate}
                className="inline-flex h-11 w-full items-center justify-center gap-2 bg-ink text-sm font-medium text-paper transition-colors hover:bg-orange active:translate-y-px"
              >
                <KeyRound className="size-4" /> Generate one-time key
              </button>
              <button
                type="button"
                onClick={generateBatch}
                className="inline-flex h-10 w-full items-center justify-center gap-2 border border-rule-2 bg-white text-sm font-medium text-ink transition-colors hover:border-ink active:translate-y-px"
              >
                <Users className="size-4 text-orange" /> Issue batch for whole shift ({site})
              </button>
            </div>

            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-orange" />
              Every key is written to the audit log with your name. Single-use and time-bound.
            </p>
          </div>
        </SectionCard>

        <div className="docket overflow-hidden">
          <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
            <span className="mono-label !text-ink">Live key</span>
            {code && (
              <span
                className={cn(
                  'flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em]',
                  expired ? 'text-red' : 'text-orange-2',
                )}
              >
                <StatusDot tone={expired ? 'red' : 'orange'} pulse={!expired} />
                {expired ? 'Expired' : 'Unused'}
              </span>
            )}
          </div>

          {code ? (
            <>
              <div className="p-5">
                <div className="flex items-end justify-between">
                  <div>
                    <div className="mono-label">One-time code</div>
                    <div
                      className={cn(
                        'mt-2 font-mono text-[34px] font-medium leading-none tracking-[0.16em]',
                        expired ? 'text-muted line-through' : 'text-ink',
                      )}
                    >
                      {code}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="mono-label">Expires in</div>
                    <div className={cn('mt-1 font-mono text-lg font-medium', expired ? 'text-red' : 'text-orange-2')}>
                      {fmt(secs)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 h-1 w-full bg-paper-3">
                  <div
                    className={cn('h-1 transition-[width] duration-1000 ease-linear', expired ? 'bg-red' : 'bg-orange')}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-muted">
                  <span>{employee} · {site}</span>
                  <span>1 use</span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-rule px-4 py-3">
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                  Signed by J. Ruiz
                </span>
                <button
                  type="button"
                  onClick={generate}
                  className="inline-flex items-center gap-1.5 border border-rule-2 bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2 transition-colors hover:border-ink hover:text-ink active:translate-y-px"
                >
                  <RefreshCw className="size-3" /> Reissue
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex size-12 items-center justify-center border border-rule bg-paper-2">
                <KeyRound className="size-5 text-muted" />
              </div>
              <p className="mt-4 max-w-[16rem] text-[13px] text-muted">
                No live key. Generate one or issue a batch for the shift.
              </p>
            </div>
          )}
        </div>
      </div>

      {batchKeys && (
        <SectionCard
          title={`Batch keys · ${site} · ${batchKeys.length} issued`}
          action={
            <button
              type="button"
              onClick={() => setBatchKeys(null)}
              className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted hover:text-ink"
            >
              Dismiss
            </button>
          }
          bodyClassName="divide-y divide-rule overflow-x-auto"
        >
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-rule bg-paper-2">
                {['Name', 'Role', 'Key code', 'Window', 'Status'].map((h) => (
                  <th key={h} className="px-4 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {batchKeys.map((bk) => (
                <tr key={bk.id} className="hover:bg-paper">
                  <td className="px-4 py-3 text-[13px] font-medium text-ink">{bk.name}</td>
                  <td className="px-4 py-3 text-[12px] text-muted">{bk.role}</td>
                  <td className="px-4 py-3 font-mono text-[13px] tracking-[0.12em] text-ink">{bk.code}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-muted">60s window</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-orange">
                      <StatusDot tone="orange" pulse /> Active
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </SectionCard>
      )}

      <SectionCard title="Recent keys" bodyClassName="divide-y divide-rule">
        {[
          ['Amara Okafor', 'Downtown', '07:57:06', 'Used'],
          ['Lena Fischer', 'Riverside', '08:51:44', 'Used'],
          ['Devon Clarke', 'Riverside', '08:56:12', 'Used'],
          ['Marco Torres', 'Downtown', '08:02:10', 'Expired'],
        ].map(([name, s, t, status]) => (
          <div key={name + t} className="flex items-center justify-between px-4 py-3">
            <div>
              <div className="text-[13px] text-ink">{name}</div>
              <div className="font-mono text-[10px] text-muted">{s} · {t}</div>
            </div>
            <span
              className={cn(
                'font-mono text-[9px] uppercase tracking-[0.12em]',
                status === 'Used' ? 'text-green' : 'text-red',
              )}
            >
              {status}
            </span>
          </div>
        ))}
      </SectionCard>
    </div>
  )
}
