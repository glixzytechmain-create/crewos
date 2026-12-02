import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore, getShiftStatus, TODAY_STR } from '@/lib/store'

export default function ManagerShifts() {
  const shifts = useCrewStore((s) => s.shifts)
  const events = useCrewStore((s) => s.events)
  const employees = useCrewStore((s) => s.employees)
  const sites = useCrewStore((s) => s.sites)
  const clockMs = useCrewStore((s) => s.clockMs)

  const todayShifts = shifts.filter((s) => s.date === TODAY_STR)

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Manager" title="Shift Roster" meta={`${todayShifts.length} shifts scheduled today`} />

      <SectionCard title="Today's grid" eyebrow="Single source of truth">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {todayShifts.map((sh) => {
            const emp = employees.find((e) => e.id === sh.employeeId)
            const site = sites.find((s) => s.id === sh.siteId)
            const status = getShiftStatus(sh, events, clockMs)
            return (
              <div key={sh.id} className="border border-rule bg-paper p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-medium text-ink">{emp?.name}</div>
                    <div className="text-[12px] text-muted">{sh.roleLabel}</div>
                  </div>
                  <Tag
                    tone={
                      status === 'on_shift'
                        ? 'green'
                        : status === 'late'
                        ? 'red'
                        : 'muted'
                    }
                  >
                    {status.replace('_', ' ')}
                  </Tag>
                </div>
                <div className="flex items-center justify-between border-t border-rule pt-2 font-mono text-[11px] text-muted">
                  <span>{sh.startTime}–{sh.endTime}</span>
                  <span>{site?.code}</span>
                </div>
              </div>
            )
          })}
        </div>
      </SectionCard>
    </div>
  )
}
