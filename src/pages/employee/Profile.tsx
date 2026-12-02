import { Smartphone } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore } from '@/lib/store'

export default function EmployeeProfile() {
  const employees = useCrewStore((s) => s.employees)
  const sites = useCrewStore((s) => s.sites)
  const me = employees.find((e) => e.id === 'emp-1') ?? employees[0]
  const site = sites.find((s) => s.id === me.siteId) ?? sites[0]

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Employee" title="Profile & Device" meta={me.roleTitle} />

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Crew member details" eyebrow="Identity">
          <dl className="space-y-3 text-[14px]">
            <div className="flex justify-between border-b border-rule pb-2">
              <dt className="text-muted">Full name</dt>
              <dd className="font-medium text-ink">{me.name}</dd>
            </div>
            <div className="flex justify-between border-b border-rule pb-2">
              <dt className="text-muted">Primary site</dt>
              <dd className="font-medium text-ink">{site.name}</dd>
            </div>
            <div className="flex justify-between border-b border-rule pb-2">
              <dt className="text-muted">Phone</dt>
              <dd className="font-mono text-[13px] text-ink">{me.phone}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Hourly rate</dt>
              <dd className="font-mono text-[13px] text-ink">${me.hourlyRate}/hr</dd>
            </div>
          </dl>
        </SectionCard>

        <SectionCard title="Bound device" eyebrow="Anti-fraud">
          <div className="flex items-start gap-3 border border-rule bg-paper p-3">
            <Smartphone className="size-5 shrink-0 text-green mt-0.5" />
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[13px] font-medium text-ink">{me.deviceFingerprint}</span>
                <Tag tone="green">Verified</Tag>
              </div>
              <p className="text-[12px] text-muted">
                ManagerKey check-ins from an unrecognized device automatically flag an anomaly for manager review.
              </p>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  )
}
