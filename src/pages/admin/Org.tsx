import { Building2, MapPin, ScrollText, ShieldCheck } from 'lucide-react'
import { PageHeader, SectionCard, Stat } from '@/components/ui/PageHeader'
import { StatusDot, Tag } from '@/components/ui/StatusDot'
import { cn } from '@/lib/utils'

const SITES = [
  { name: 'Downtown', manager: 'J. Ruiz', crew: 8, radius: '80 m', status: 'Live' },
  { name: 'Riverside', manager: 'L. Fischer', crew: 6, radius: '120 m', status: 'Live' },
  { name: 'Harbour', manager: '—', crew: 0, radius: '—', status: 'Draft' },
]

const POLICIES = [
  ['ManagerKey expiry', '60 seconds'],
  ['Default geofence', '80 m radius'],
  ['Location reads', 'Once, at check-in'],
  ['Retention', '24 months'],
]

const AUDIT = [
  ['J. Ruiz', 'Issued ManagerKey for Amara O.', '07:57:06'],
  ['Amara Okafor', 'Checked in · Downtown · 42 m', '07:58:03'],
  ['L. Fischer', 'Approved leave · Lena F.', '08:12:41'],
  ['System', 'Geofence policy read · 2 sites', '08:15:00'],
  ['J. Ruiz', 'Exported attendance · Nov', '08:20:19'],
]

export default function AdminOrg() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Admin"
        title="Organization"
        meta="CrewOS Demo Co · 2 live sites · 14 people"
        actions={<Tag tone="green"><StatusDot tone="green" pulse /> Owner</Tag>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Sites" value="2" sub="1 draft" />
        <Stat label="People" value="14" sub="2 supervisors" tone="green" />
        <Stat label="Policies" value="4" sub="All enforced" />
        <Stat label="Audit events" value="1,284" sub="Last 30 days" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_0.9fr]">
        <div className="space-y-5">
          <SectionCard title="Sites" bodyClassName="divide-y divide-rule">
            {SITES.map((s) => (
              <div key={s.name} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="flex size-9 items-center justify-center border border-rule bg-paper-2">
                  <MapPin className="size-4 text-orange" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-ink">{s.name}</div>
                  <div className="font-mono text-[10px] text-muted">
                    Manager {s.manager} · {s.crew} crew · {s.radius}
                  </div>
                </div>
                <Tag tone={s.status === 'Live' ? 'green' : 'muted'}>{s.status}</Tag>
              </div>
            ))}
          </SectionCard>

          <SectionCard title="Audit log" bodyClassName="divide-y divide-rule">
            {AUDIT.map(([actor, action, time]) => (
              <div key={time + action} className="flex items-center gap-3 px-4 py-2.5">
                <div className="flex size-6 items-center justify-center bg-paper-2 font-mono text-[8px] text-ink">
                  {actor.split(' ').map((p) => p[0]).join('').slice(0, 2)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] text-ink-2">{action}</div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{actor}</div>
                </div>
                <span className="font-mono text-[10px] text-muted">{time}</span>
              </div>
            ))}
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="Policies" bodyClassName="divide-y divide-rule">
            {POLICIES.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between px-4 py-3">
                <span className="flex items-center gap-2 text-[12px] text-ink-2">
                  <ScrollText className="size-3.5 text-muted" /> {k}
                </span>
                <span className="font-mono text-[10px] text-ink">{v}</span>
              </div>
            ))}
          </SectionCard>

          <div className="border border-rule bg-ink p-5 text-paper">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-orange" />
              <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-paper/50">Data boundary</span>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-paper/75">
              Crew Copilot only reads records for the sites a manager is assigned to. No cross-tenant access,
              no model training on customer data.
            </p>
            <div className="mt-4 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-paper/45">
              <Building2 className="size-3.5" /> Tenant-isolated by default
            </div>
          </div>

          <SectionCard title="Plan" bodyClassName="p-4">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-lg font-bold">Crew</span>
              <span className="font-mono text-[10px] text-muted">14 / 25 seats</span>
            </div>
            <div className="mt-2 h-1.5 w-full bg-paper-3">
              <div className={cn('h-1.5 bg-orange')} style={{ width: '56%' }} />
            </div>
            <p className="mt-2 font-mono text-[10px] text-muted">Next invoice · 01 Jan 2027</p>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
