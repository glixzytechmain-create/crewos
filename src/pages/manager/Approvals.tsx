import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { PageHeader, SectionCard, Stat } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { APPROVALS } from '@/lib/data'
import { toast } from 'sonner'

type Decision = 'pending' | 'approved' | 'denied'

export default function Approvals() {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})

  function decide(id: string, name: string, d: 'approved' | 'denied') {
    setDecisions((s) => ({ ...s, [id]: d }))
    if (d === 'approved') toast.success('Request approved', { description: name })
    else toast.error('Request denied', { description: name })
  }

  const pending = APPROVALS.filter((a) => (decisions[a.id] ?? 'pending') === 'pending').length

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Approvals"
        title="Requests"
        meta="Leave and shift swaps · newest first"
        actions={<Tag tone="orange">{pending} pending</Tag>}
      />

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Pending" value={pending} tone="orange" />
        <Stat label="Approved today" value="4" tone="green" />
        <Stat label="Median wait" value="3h" sub="last 7 days" />
      </div>

      <SectionCard title="Open requests" bodyClassName="divide-y divide-rule">
        {APPROVALS.map((a) => {
          const d = decisions[a.id] ?? 'pending'
          return (
            <div key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="flex size-8 items-center justify-center bg-paper-2 font-mono text-[9px]">
                {a.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] text-ink">
                  {a.name} <span className="text-muted">· {a.kind}</span>
                </div>
                <div className="font-mono text-[10px] text-muted">
                  {a.detail} · waiting {a.waiting}
                </div>
              </div>

              {d === 'pending' ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => decide(a.id, a.name, 'denied')}
                    className="inline-flex h-8 items-center gap-1 border border-rule-2 bg-white px-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted transition-colors hover:border-red hover:text-red active:translate-y-px"
                  >
                    <X className="size-3" /> Deny
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(a.id, a.name, 'approved')}
                    className="inline-flex h-8 items-center gap-1 bg-ink px-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-paper transition-colors hover:bg-green active:translate-y-px"
                  >
                    <Check className="size-3" /> Approve
                  </button>
                </div>
              ) : (
                <Tag tone={d === 'approved' ? 'green' : 'red'}>{d}</Tag>
              )}
            </div>
          )
        })}
      </SectionCard>

      <SectionCard title="History" bodyClassName="divide-y divide-rule">
        {[
          ['Lena Fischer', 'Leave · Fri 29 Nov', 'Approved', 'green'],
          ['Devon Clarke', 'Swap · Thu 28 Nov', 'Approved', 'green'],
          ['Marco Torres', 'Leave · Wed 27 Nov', 'Denied', 'red'],
        ].map(([n, d, s, tone]) => (
          <div key={n + d} className="flex items-center justify-between px-4 py-3">
            <div>
              <div className="text-[13px] text-ink">{n}</div>
              <div className="font-mono text-[10px] text-muted">{d}</div>
            </div>
            <Tag tone={tone as 'green' | 'red'}>{s}</Tag>
          </div>
        ))}
      </SectionCard>
    </div>
  )
}
