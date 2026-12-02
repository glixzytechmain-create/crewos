import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore } from '@/lib/store'
import { formatClockSeconds } from '@/lib/mockApi'

export default function AdminAudit() {
  const auditTrail = useCrewStore((s) => s.auditTrail)

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Admin" title="Audit Trail" meta={`${auditTrail.length} immutable-style entries`} />
      <SectionCard title="System & AI audit log" eyebrow="Traceability">
        <ul className="divide-y divide-rule">
          {auditTrail.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <div className="font-mono text-[12px] font-medium text-ink">{a.action}</div>
                <div className="text-[13px] text-ink-2">{a.details}</div>
                <div className="font-mono text-[11px] text-muted">
                  {formatClockSeconds(a.timestamp)} · actor: {a.actorId} ({a.actorRole})
                </div>
              </div>
              <Tag tone={a.category === 'ai' ? 'orange' : 'muted'}>{a.category}</Tag>
            </li>
          ))}
        </ul>
      </SectionCard>
    </div>
  )
}
