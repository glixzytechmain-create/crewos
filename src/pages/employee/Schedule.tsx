import { PageHeader, SectionCard, Stat } from '@/components/ui/PageHeader'
import { StatusDot } from '@/components/ui/StatusDot'
import { cn } from '@/lib/utils'

const WEEK = [
  { day: 'Mon', date: '02', today: true, shifts: [{ time: '08:00–16:00', role: 'Line cook', site: 'Downtown' }] },
  { day: 'Tue', date: '03', shifts: [{ time: '08:00–16:00', role: 'Line cook', site: 'Downtown' }] },
  { day: 'Wed', date: '04', shifts: [{ time: '12:00–20:00', role: 'Line cook', site: 'Downtown' }] },
  { day: 'Thu', date: '05', shifts: [] },
  { day: 'Fri', date: '06', shifts: [{ time: '08:00–16:00', role: 'Line cook', site: 'Downtown' }] },
  { day: 'Sat', date: '07', shifts: [{ time: '09:00–17:00', role: 'Host', site: 'Riverside' }] },
  { day: 'Sun', date: '08', shifts: [] },
]

export default function Schedule() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Schedule"
        title="This week"
        meta="Mon 02 – Sun 08 Dec · 5 shifts · 40h"
        actions={
          <div className="flex border border-rule">
            {['Week', 'Month'].map((v, i) => (
              <span
                key={v}
                className={cn(
                  'px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em]',
                  i === 0 ? 'bg-ink text-paper' : 'text-muted',
                )}
              >
                {v}
              </span>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Scheduled" value="40h" sub="5 shifts" />
        <Stat label="Confirmed" value="5/5" tone="green" />
        <Stat label="Open shifts" value="0" sub="Nothing to pick up" />
        <Stat label="Leave left" value="6d" tone="orange" />
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
        {WEEK.map((d) => (
          <div
            key={d.day}
            className={cn('border bg-white', d.today ? 'border-ink' : 'border-rule')}
          >
            <div
              className={cn(
                'flex items-center justify-between border-b px-3 py-2',
                d.today ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper-2',
              )}
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.12em]">{d.day}</span>
              <span className={cn('font-display text-sm font-bold', d.today ? 'text-paper' : 'text-ink')}>
                {d.date}
              </span>
            </div>
            <div className="space-y-1.5 p-2">
              {d.shifts.length ? (
                d.shifts.map((s) => (
                  <div key={s.time} className="border border-rule bg-paper p-2">
                    <div className="font-mono text-[10px] text-ink">{s.time}</div>
                    <div className="mt-1 text-[12px] text-ink-2">{s.role}</div>
                    <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{s.site}</div>
                  </div>
                ))
              ) : (
                <div className="flex h-16 items-center justify-center border border-dashed border-rule font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                  Off
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <SectionCard title="Upcoming" bodyClassName="divide-y divide-rule">
        {[
          ['Mon 02 Dec', '08:00–16:00', 'Line cook', 'Downtown', 'green'],
          ['Tue 03 Dec', '08:00–16:00', 'Line cook', 'Downtown', 'green'],
          ['Wed 04 Dec', '12:00–20:00', 'Line cook', 'Downtown', 'amber'],
          ['Fri 06 Dec', '08:00–16:00', 'Line cook', 'Downtown', 'green'],
          ['Sat 07 Dec', '09:00–17:00', 'Host', 'Riverside', 'green'],
        ].map(([date, time, role, site, tone]) => (
          <div key={date} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-24 font-mono text-[11px] text-ink">{date}</span>
            <span className="font-mono text-[11px] text-muted">{time}</span>
            <span className="flex-1 text-[13px] text-ink-2">{role}</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{site}</span>
            <StatusDot tone={tone as 'green' | 'amber'} />
          </div>
        ))}
      </SectionCard>
    </div>
  )
}
