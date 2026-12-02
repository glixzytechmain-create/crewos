import { MapPin } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore, getCheckedInEmployeeIds } from '@/lib/store'

export default function AdminWorkspaces() {
  const sites = useCrewStore((s) => s.sites)
  const employees = useCrewStore((s) => s.employees)
  const events = useCrewStore((s) => s.events)
  const checkedIn = getCheckedInEmployeeIds(events)

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Admin" title="Sites & Geofences" meta={`${sites.length} active sites`} />
      <div className="grid gap-4 md:grid-cols-3">
        {sites.map((site) => {
          const onSite = employees.filter((e) => e.siteId === site.id && checkedIn.has(e.id)).length
          return (
            <SectionCard key={site.id} title={site.name} eyebrow={site.code}>
              <div className="space-y-2 text-[13px]">
                <p className="text-muted">{site.address}</p>
                <div className="flex items-center justify-between pt-2 border-t border-rule">
                  <span className="text-muted">Geofence</span>
                  <Tag tone="green">
                    <MapPin className="size-3" /> {site.radiusMeters}m
                  </Tag>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">On-site</span>
                  <span className="font-mono font-medium text-ink">
                    {onSite}/{site.activeCrewTarget}
                  </span>
                </div>
              </div>
            </SectionCard>
          )
        })}
      </div>
    </div>
  )
}
