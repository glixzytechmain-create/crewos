import { PageHeader, SectionCard, Stat } from '@/components/ui/PageHeader'
import { useCrewStore, getCheckedInEmployeeIds } from '@/lib/store'

export default function AdminAnalytics() {
  const events = useCrewStore((s) => s.events)
  const anomalies = useCrewStore((s) => s.anomalies)
  const checkedIn = getCheckedInEmployeeIds(events)

  const verified = events.filter((e) => e.status === 'verified').length
  const rejected = events.filter((e) => e.status === 'rejected').length

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Admin" title="Org Analytics" meta="Live derived metrics" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active on-site" value={String(checkedIn.size)} sub="Verified today" tone="green" />
        <Stat label="Verified events" value={String(verified)} sub="Signed receipts" />
        <Stat label="Rejected attempts" value={String(rejected)} sub="Blocked at gate" tone="orange" />
        <Stat label="Open anomalies" value={String(anomalies.filter((a) => a.status === 'open').length)} sub="Needs review" />
      </div>
      <SectionCard title="Verification integrity" eyebrow="Summary">
        <p className="text-[14px] text-ink-2">
          All metrics on this page are derived directly from the unified CrewOS event store. No hardcoded counters.
        </p>
      </SectionCard>
    </div>
  )
}
