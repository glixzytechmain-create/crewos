import { RefreshCw } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore } from '@/lib/store'
import { formatClockTime } from '@/lib/mockApi'

export default function ManagerAttendance() {
  const events = useCrewStore((s) => s.events)
  const employees = useCrewStore((s) => s.employees)
  const sites = useCrewStore((s) => s.sites)
  const syncOfflineQueue = useCrewStore((s) => s.syncOfflineQueue)

  const queuedCount = events.filter((e) => e.status === 'queued').length

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Manager"
        title="Attendance Timeline"
        meta={`${events.length} recorded events`}
        actions={
          queuedCount > 0 ? (
            <button
              type="button"
              onClick={() => syncOfflineQueue()}
              className="flex min-h-[40px] items-center gap-2 bg-orange px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-white"
            >
              <RefreshCw className="size-3.5" />
              Reconcile {queuedCount} offline
            </button>
          ) : null
        }
      />

      <SectionCard title="Live verification feed" eyebrow="Chronological">
        <ul className="divide-y divide-rule">
          {events.map((ev) => {
            const emp = employees.find((e) => e.id === ev.employeeId)
            const site = sites.find((s) => s.id === ev.siteId)
            return (
              <li key={ev.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="text-[14px] font-medium text-ink">
                    {emp?.name ?? ev.employeeId} · <span className="capitalize">{ev.type.replace('_', ' ')}</span>
                  </div>
                  <div className="font-mono text-[11px] text-muted">
                    {formatClockTime(ev.timestamp)} · {site?.name} · {ev.distanceMeters}m (±{ev.gpsAccuracyMeters}m) · {ev.id}
                  </div>
                  {ev.flagReason && <div className="mt-1 text-[12px] text-red">{ev.flagReason}</div>}
                </div>
                <Tag
                  tone={
                    ev.status === 'verified'
                      ? 'green'
                      : ev.status === 'queued'
                      ? 'amber'
                      : 'red'
                  }
                >
                  {ev.status}
                </Tag>
              </li>
            )
          })}
        </ul>
      </SectionCard>
    </div>
  )
}
