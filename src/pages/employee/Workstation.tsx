import { MapPin, ShieldAlert } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore } from '@/lib/store'

export default function EmployeeWorkstation() {
  const sites = useCrewStore((s) => s.sites)
  const site = sites[0]

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Employee" title="Workstation" meta={`${site.name} · ${site.code}`} />

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Active site perimeter" eyebrow="Geofence">
          <div className="space-y-3 text-[14px]">
            <div className="flex items-center justify-between border-b border-rule pb-2">
              <span className="text-muted">Address</span>
              <span className="font-medium text-ink">{site.address}</span>
            </div>
            <div className="flex items-center justify-between border-b border-rule pb-2">
              <span className="text-muted">Geofence radius</span>
              <Tag tone="green">
                <MapPin className="size-3" /> {site.radiusMeters}m
              </Tag>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Coordinates</span>
              <span className="font-mono text-[12px] text-ink">
                {site.lat.toFixed(4)}, {site.lng.toFixed(4)}
              </span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Site safety & emergency" eyebrow="Protocols">
          <div className="space-y-3 text-[13px] text-ink-2">
            <div className="flex items-start gap-2.5 border border-rule bg-paper p-3">
              <ShieldAlert className="size-4 shrink-0 text-orange mt-0.5" />
              <div>
                <div className="font-medium text-ink">Hard hat & hi-vis mandatory</div>
                <p className="text-muted">Required in Bay 1–4 and Perimeter Gate at all times.</p>
              </div>
            </div>
            <div className="flex items-center justify-between border-b border-rule pb-2">
              <span className="text-muted">Site Supervisor</span>
              <span className="font-medium text-ink">Marcus Vance · +1 (555) 201-1002</span>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  )
}
