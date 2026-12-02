import { useState } from 'react'
import { PageHeader, SectionCard, Stat } from '@/components/ui/PageHeader'
import { StatusDot } from '@/components/ui/StatusDot'
import { CREW, type ShiftStatus } from '@/lib/data'
import { cn } from '@/lib/utils'

const STATUS: Record<ShiftStatus, { label: string; tone: 'green' | 'amber' | 'red' | 'muted' }> = {
  'on-shift': { label: 'On shift', tone: 'green' },
  late: { label: 'Late', tone: 'amber' },
  'not-in': { label: 'Not in', tone: 'red' },
  leave: { label: 'Leave', tone: 'muted' },
  off: { label: 'Off', tone: 'muted' },
}

const SITES = ['All', 'Downtown', 'Riverside'] as const

export default function Team() {
  const [site, setSite] = useState<(typeof SITES)[number]>('All')
  const rows = CREW.filter((c) => site === 'All' || c.site === site)

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Team"
        title="Directory"
        meta="14 crew · 2 sites"
        actions={
          <div className="flex border border-rule">
            {SITES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSite(s)}
                className={cn(
                  'px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors',
                  site === s ? 'bg-ink text-paper' : 'text-muted hover:text-ink',
                )}
              >
                {s}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Headcount" value="14" sub="Across 2 sites" />
        <Stat label="On shift" value="12" tone="green" />
        <Stat label="Late" value="2" tone="amber" />
        <Stat label="On leave" value="1" />
      </div>

      <SectionCard title={`Crew · ${site}`} bodyClassName="overflow-x-auto">
        <table className="w-full min-w-[620px] text-left">
          <thead>
            <tr className="border-b border-rule bg-paper-2">
              {['Name', 'ID', 'Role', 'Site', 'Shift', 'Status', 'In', 'Key'].map((h) => (
                <th key={h} className="px-3 py-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {rows.map((c) => {
              const s = STATUS[c.status]
              return (
                <tr key={c.id} className="transition-colors hover:bg-paper">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="flex size-6 items-center justify-center bg-paper-2 font-mono text-[8px]">
                        {c.initials}
                      </div>
                      <span className="whitespace-nowrap text-[12px]">{c.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[10px] text-muted">{c.id}</td>
                  <td className="px-3 py-2.5 text-[12px] text-muted">{c.role}</td>
                  <td className="px-3 py-2.5 text-[12px] text-muted">{c.site}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[10px] text-muted">{c.shift}</td>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em]">
                      <StatusDot tone={s.tone} /> {s.label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[10px] text-muted">{c.checkIn ?? '—'}</td>
                  <td className="px-3 py-2.5 font-mono text-[10px] text-muted">
                    {c.status === 'on-shift' ? 'used' : c.status === 'late' ? 'live' : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </SectionCard>
    </div>
  )
}
