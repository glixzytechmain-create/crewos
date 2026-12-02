import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  Download,
  FileText,
  LayoutGrid,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  Users,
} from 'lucide-react'
import { PageHeader, SectionCard, Stat } from '@/components/ui/PageHeader'
import { StatusDot, Tag } from '@/components/ui/StatusDot'
import {
  CREW,
  MESSAGES,
  SHIFTS,
  TASKS,
  type ShiftStatus,
} from '@/lib/data'
import { cn } from '@/lib/utils'

const STATUS: Record<ShiftStatus, { label: string; tone: 'green' | 'amber' | 'red' | 'muted' }> = {
  'on-shift': { label: 'On shift', tone: 'green' },
  late: { label: 'Late', tone: 'amber' },
  'not-in': { label: 'Not in', tone: 'red' },
  leave: { label: 'Leave', tone: 'muted' },
  off: { label: 'Off', tone: 'muted' },
}

const EVENTS = [
  { time: '07:57:06', actor: 'J. Ruiz', action: 'Issued ManagerKey for Amara O.', site: 'Downtown' },
  { time: '07:58:02', actor: 'Amara Okafor', action: 'PIN entered · single use', site: 'Downtown' },
  { time: '07:58:03', actor: 'Amara Okafor', action: 'Geofence verified · 42 m', site: 'Downtown' },
  { time: '07:58:03', actor: 'Amara Okafor', action: 'Check-in event signed', site: 'Downtown' },
  { time: '08:12:41', actor: 'L. Fischer', action: 'Approved leave · Lena F.', site: 'Riverside' },
  { time: '08:15:00', actor: 'System', action: 'Geofence policy read · 2 sites', site: '—' },
  { time: '08:20:19', actor: 'J. Ruiz', action: 'Exported attendance · Nov', site: 'Downtown' },
]

const SITES = [
  { name: 'Downtown', manager: 'J. Ruiz', crew: 8, radius: '80 m', status: 'Live' },
  { name: 'Riverside', manager: 'L. Fischer', crew: 6, radius: '120 m', status: 'Live' },
  { name: 'Harbour', manager: '—', crew: 0, radius: '—', status: 'Draft' },
]

const POLICIES = [
  { name: 'ManagerKey expiry', value: '60 seconds', detail: 'Single-use codes expire 60s after issue.' },
  { name: 'Default geofence', value: '80 m radius', detail: 'Site boundary used for check-in verification.' },
  { name: 'Location reads', value: 'Once, at check-in', detail: 'No background or continuous tracking.' },
  { name: 'Retention', value: '24 months', detail: 'Attendance events kept, then purged.' },
]

const CHANNELS = [
  { name: '# Downtown', members: 6, last: 'J. Ruiz · new ManagerKey goes out at 07:57', unread: 0 },
  { name: '# Riverside', members: 5, last: 'Lena Fischer · short one host tonight', unread: 3 },
  { name: '# Managers', members: 3, last: 'J. Ruiz · coverage at 96% for lunch', unread: 0 },
]

const REPORTS = [
  { name: 'Attendance', period: 'November 2026', rows: '1,284 events', desc: 'Every signed check-in and ManagerKey event.' },
  { name: 'Coverage', period: 'Last 30 days', rows: '2 sites', desc: 'Planned vs actual coverage by shift.' },
  { name: 'Overtime', period: 'Last 30 days', rows: '6h 20m', desc: 'Approved and unapproved overtime by person.' },
]

const WEEK = [
  { d: 'Mon', v: 96 },
  { d: 'Tue', v: 92 },
  { d: 'Wed', v: 88 },
  { d: 'Thu', v: 94 },
  { d: 'Fri', v: 99 },
  { d: 'Sat', v: 85 },
  { d: 'Sun', v: 78 },
]

function ModShell({
  eyebrow,
  title,
  meta,
  stats,
  actions,
  children,
}: {
  eyebrow: string
  title: string
  meta: string
  stats?: Array<{ label: string; value: ReactNode; sub?: string; tone?: 'ink' | 'orange' | 'green' | 'red' | 'amber' }>
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="space-y-5">
      <PageHeader eyebrow={eyebrow} title={title} meta={meta} actions={actions} />
      {stats && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <Stat key={s.label} label={s.label} value={s.value} sub={s.sub} tone={s.tone} />
          ))}
        </div>
      )}
      {children}
    </div>
  )
}

function StatusTag({ status }: { status: ShiftStatus }) {
  const s = STATUS[status]
  return (
    <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
      <StatusDot tone={s.tone} /> {s.label}
    </span>
  )
}

function TasksChecklist() {
  const [done, setDone] = useState(() => new Set(TASKS.map((t, i) => (t.done ? i : -1)).filter((i) => i >= 0)))
  const toggle = (i: number) =>
    setDone((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  return (
    <SectionCard title="Today’s tasks" bodyClassName="divide-y divide-rule">
      {TASKS.map((t, i) => {
        const isDone = done.has(i)
        return (
          <button
            key={t.title}
            type="button"
            onClick={() => toggle(i)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-paper"
          >
            <span
              className={cn(
                'flex size-5 shrink-0 items-center justify-center border',
                isDone ? 'border-green bg-green text-white' : 'border-rule-2 bg-white',
              )}
            >
              {isDone && <Check className="size-3.5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block text-[13px]', isDone ? 'text-muted line-through' : 'text-ink')}>
                {t.title}
              </span>
              <span className="font-mono text-[10px] text-muted">{t.meta}</span>
            </span>
            {t.priority === 'high' && <Tag tone="orange">High</Tag>}
          </button>
        )
      })}
    </SectionCard>
  )
}

export default function Placeholder({ title, eyebrow = 'Surface' }: { title: string; eyebrow?: string }) {
  if (title === 'Leave') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Leave"
        meta="Balance, requests and approvals"
        stats={[
          { label: 'Balance', value: '12d', sub: 'Annual leave', tone: 'green' },
          { label: 'Pending', value: '1', sub: 'Awaiting approval', tone: 'orange' },
          { label: 'Taken', value: '4d', sub: 'This year' },
          { label: 'Next', value: '24 Dec', sub: 'Booked' },
        ]}
      >
        <SectionCard title="Your requests" bodyClassName="divide-y divide-rule">
          {[
            { id: 'LV-244', kind: 'Annual leave', detail: 'Thu 24 – Sun 27 Dec · 4 days', status: 'Approved' as const },
            { id: 'LV-247', kind: 'Half day', detail: 'Fri 13 Dec · 0.5 day', status: 'Pending' as const },
          ].map((a) => (
            <div key={a.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex size-8 items-center justify-center bg-paper-2 font-mono text-[9px]">AO</div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] text-ink">{a.kind}</div>
                <div className="font-mono text-[10px] text-muted">{a.detail}</div>
              </div>
              <Tag tone={a.status === 'Approved' ? 'green' : 'amber'}>{a.status}</Tag>
            </div>
          ))}
        </SectionCard>
        <div className="flex flex-col items-start gap-3 border border-rule bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-display text-base font-bold">Need another day off?</div>
            <div className="mt-1 text-[12px] text-muted">Requests route to your supervisor and appear in Approvals.</div>
          </div>
          <button className="inline-flex h-10 items-center gap-1.5 bg-ink px-4 text-[13px] font-medium text-paper transition-colors hover:bg-orange active:translate-y-px">
            <Plus className="size-3.5" /> Request time off
          </button>
        </div>
      </ModShell>
    )
  }

  if (title === 'Tasks' && eyebrow === 'Employee') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Tasks"
        meta="Downtown · assigned to your shift"
        stats={[
          { label: 'Open', value: '3', sub: 'Due today', tone: 'orange' },
          { label: 'Done', value: '1', sub: 'This shift', tone: 'green' },
          { label: 'High priority', value: '2', sub: 'Needs sign-off', tone: 'red' },
          { label: 'Overdue', value: '0', sub: 'On track' },
        ]}
      >
        <TasksChecklist />
      </ModShell>
    )
  }

  if (title === 'Workstation') {
    return (
      <ModShell eyebrow={eyebrow} title="Workstation" meta="Downtown · resources and handover">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { icon: FileText, name: 'Documents', detail: 'Opening, safety and allergen sheets', count: '12 files' },
            { icon: LayoutGrid, name: 'Handover notes', detail: 'Shift notes from the last 7 days', count: '7 notes' },
            { icon: Building2, name: 'Site info', detail: 'Address, hours and contacts', count: 'Downtown' },
            { icon: Users, name: 'Contacts', detail: 'Supervisors and head office', count: '4 people' },
          ].map((c) => (
            <div key={c.name} className="group flex items-start gap-4 border border-rule bg-white p-5">
              <div className="flex size-10 shrink-0 items-center justify-center border border-rule bg-paper-2">
                <c.icon className="size-4 text-orange" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-bold">{c.name}</span>
                  <ArrowUpRight className="size-4 text-muted transition-colors group-hover:text-orange" />
                </div>
                <div className="mt-1 text-[12px] text-muted">{c.detail}</div>
                <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">{c.count}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="border border-rule bg-ink p-5 text-paper">
          <div className="mono-label !text-paper/50">Today’s handover</div>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-paper/90">
            Walk-in at 3.2°C — temperature log signed at 09:00. Front line restocked. One new starter on
            the 12:00, needs sign-off before service.
          </p>
          <div className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-paper/40">
            J. Ruiz · 07:41
          </div>
        </div>
      </ModShell>
    )
  }

  if (title === 'Profile') {
    return (
      <ModShell eyebrow={eyebrow} title="Profile" meta="Amara Okafor · EMP-1042">
        <div className="grid items-start gap-5 lg:grid-cols-[320px_1fr]">
          <div className="border border-rule bg-white p-5">
            <div className="flex size-14 items-center justify-center bg-ink font-display text-lg font-bold text-paper">AO</div>
            <div className="mt-4 font-display text-xl font-extrabold tracking-[-0.02em]">Amara Okafor</div>
            <div className="font-mono text-[11px] text-muted">EMP-1042 · Line cook</div>
            <div className="mt-4 space-y-2 border-t border-rule pt-4 font-mono text-[11px]">
              <div className="flex items-center justify-between"><span className="text-muted">Site</span><span>Downtown</span></div>
              <div className="flex items-center justify-between"><span className="text-muted">Supervisor</span><span>J. Ruiz</span></div>
              <div className="flex items-center justify-between"><span className="text-muted">Since</span><span>Mar 2024</span></div>
            </div>
            <Tag tone="green" className="mt-4"><StatusDot tone="green" /> On site</Tag>
          </div>
          <div className="space-y-5">
            <SectionCard title="Contact" bodyClassName="divide-y divide-rule">
              {[
                { icon: Mail, label: 'Email', value: 'amara.okafor@crewos.demo' },
                { icon: Phone, label: 'Phone', value: '+44 7700 900 142' },
                { icon: MapPin, label: 'Home site', value: 'Downtown · 80 m geofence' },
              ].map((r) => (
                <div key={r.label} className="flex items-center gap-3 px-4 py-3">
                  <r.icon className="size-4 text-muted" />
                  <span className="w-24 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{r.label}</span>
                  <span className="text-[13px]">{r.value}</span>
                </div>
              ))}
            </SectionCard>
            <SectionCard title="Notifications" bodyClassName="divide-y divide-rule">
              {['ManagerKey issued', 'Shift reminders', 'Approval updates'].map((n, i) => (
                <div key={n} className="flex items-center justify-between px-4 py-3">
                  <span className="text-[13px]">{n}</span>
                  <span className={cn('relative h-5 w-9 rounded-full transition-colors', i === 2 ? 'bg-paper-3' : 'bg-green')}>
                    <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-all', i === 2 ? 'left-0.5' : 'left-[18px]')} />
                  </span>
                </div>
              ))}
            </SectionCard>
          </div>
        </div>
      </ModShell>
    )
  }

  if (title === 'Attendance') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Attendance"
        meta="Mon 02 Dec · signed events across 2 sites"
        actions={<Tag tone="green"><StatusDot tone="green" pulse /> Live</Tag>}
        stats={[
          { label: 'On shift', value: '12', sub: 'Across 2 sites', tone: 'green' },
          { label: 'Late', value: '2', sub: 'Priya S. · Marco T.', tone: 'amber' },
          { label: 'Not in', value: '2', sub: 'No check-in event', tone: 'red' },
          { label: 'Signed events', value: '14', sub: 'Immutable log' },
        ]}
      >
        <SectionCard title="Crew attendance" bodyClassName="divide-y divide-rule">
          {CREW.map((c) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex size-7 items-center justify-center bg-paper-2 font-mono text-[8px]">{c.initials}</div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px]">{c.name}</div>
                <div className="font-mono text-[10px] text-muted">{c.id} · {c.site}</div>
              </div>
              <span className="hidden font-mono text-[10px] text-muted sm:block">{c.shift}</span>
              <span className="w-20 text-right font-mono text-[10px] text-muted">{c.checkIn ?? '—'}</span>
              <div className="w-24 text-right"><StatusTag status={c.status} /></div>
            </div>
          ))}
        </SectionCard>
      </ModShell>
    )
  }

  if (title === 'Shifts') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Shifts"
        meta="Mon 02 Dec · rota and coverage"
        stats={[
          { label: 'Shifts today', value: '4', sub: 'Across 2 sites' },
          { label: 'Coverage', value: '96%', sub: '1 float available', tone: 'green' },
          { label: 'Open shifts', value: '1', sub: 'Needs cover', tone: 'orange' },
          { label: 'Leads', value: '4', sub: 'Assigned' },
        ]}
      >
        <SectionCard title="Rota" bodyClassName="divide-y divide-rule">
          {SHIFTS.map((s) => (
            <div key={s.site + s.time} className="grid grid-cols-[6.5rem_1fr] items-center gap-3 px-4 py-3 sm:grid-cols-[7rem_11rem_1fr_4rem]">
              <span className="font-mono text-[11px] text-ink">{s.time}</span>
              <span className="text-[12px] text-muted">{s.site} · {s.role}</span>
              <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                <div className="h-1.5 flex-1 bg-paper-3">
                  <div
                    className={cn('h-1.5', s.coverage >= 100 ? 'bg-green' : s.coverage >= 75 ? 'bg-amber' : 'bg-red')}
                    style={{ width: `${s.coverage}%` }}
                  />
                </div>
                <span className="w-8 font-mono text-[10px] text-muted">{s.coverage}%</span>
              </div>
              <span className="hidden text-right font-mono text-[10px] text-muted sm:block">{s.crew} crew</span>
            </div>
          ))}
        </SectionCard>
        <div className="flex items-center gap-2 border border-rule bg-white px-4 py-3 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
          <CalendarDays className="size-3.5 text-orange" /> 1 open shift · Riverside evening · 12:00–20:00
        </div>
      </ModShell>
    )
  }

  if (title === 'Tasks') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Tasks"
        meta="Across 2 sites · today"
        stats={[
          { label: 'Open', value: '3', sub: 'Across 2 sites', tone: 'orange' },
          { label: 'High priority', value: '2', sub: 'Needs sign-off', tone: 'red' },
          { label: 'Done today', value: '1', sub: 'Signed off', tone: 'green' },
          { label: 'Overdue', value: '0', sub: 'On track' },
        ]}
      >
        <SectionCard title="Task board" bodyClassName="divide-y divide-rule">
          {TASKS.map((t) => (
            <div key={t.title} className="flex items-center gap-3 px-4 py-3">
              <span className={cn('flex size-5 shrink-0 items-center justify-center border', t.done ? 'border-green bg-green text-white' : 'border-rule-2 bg-white')}>
                {t.done && <Check className="size-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className={cn('text-[13px]', t.done && 'text-muted line-through')}>{t.title}</div>
                <div className="font-mono text-[10px] text-muted">{t.meta}</div>
              </div>
              {t.priority === 'high' && <Tag tone="orange">High</Tag>}
            </div>
          ))}
        </SectionCard>
      </ModShell>
    )
  }

  if (title === 'Channels') {
    return (
      <ModShell eyebrow={eyebrow} title="Channels" meta="Site and team channels">
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_1fr]">
          <SectionCard title="Channels" bodyClassName="divide-y divide-rule">
            {CHANNELS.map((c) => (
              <button key={c.name} type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-paper">
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] text-ink">{c.name}</div>
                  <div className="truncate font-mono text-[10px] text-muted">{c.last}</div>
                </div>
                {c.unread > 0 && <span className="flex size-5 items-center justify-center bg-orange font-mono text-[9px] text-white">{c.unread}</span>}
                <span className="font-mono text-[10px] text-muted">{c.members}</span>
              </button>
            ))}
          </SectionCard>
          <SectionCard title="# Downtown · preview" bodyClassName="divide-y divide-rule">
            {MESSAGES.map((m) => (
              <div key={m.time} className="flex gap-3 px-4 py-3">
                <div className="flex size-7 shrink-0 items-center justify-center bg-paper-2 font-mono text-[8px]">{m.initials}</div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-semibold">{m.from}</span>
                    <span className="font-mono text-[9px] text-muted">{m.time}</span>
                  </div>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">{m.text}</p>
                </div>
              </div>
            ))}
          </SectionCard>
        </div>
      </ModShell>
    )
  }

  if (title === 'Reports') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Reports"
        meta="Attendance, coverage and overtime"
        stats={[
          { label: 'Events', value: '1,284', sub: 'Last 30 days' },
          { label: 'Coverage', value: '92%', sub: 'Average', tone: 'green' },
          { label: 'Overtime', value: '6h 20m', sub: 'Last 30 days', tone: 'amber' },
          { label: 'Exports', value: '3', sub: 'Ready' },
        ]}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {REPORTS.map((r) => (
            <div key={r.name} className="flex flex-col border border-rule bg-white p-5">
              <div className="mono-label">{r.period}</div>
              <div className="mt-1 font-display text-lg font-extrabold tracking-[-0.02em]">{r.name}</div>
              <div className="mt-1 flex-1 text-[12px] leading-relaxed text-muted">{r.desc}</div>
              <div className="mt-3 flex items-center justify-between border-t border-rule pt-3">
                <span className="font-mono text-[10px] text-ink-2">{r.rows}</span>
                <button className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted transition-colors hover:text-orange">
                  <Download className="size-3.5" /> CSV
                </button>
              </div>
            </div>
          ))}
        </div>
        <SectionCard title="Coverage by shift" bodyClassName="divide-y divide-rule">
          {SHIFTS.map((s) => (
            <div key={s.site + s.time} className="flex items-center gap-3 px-4 py-3">
              <span className="w-28 font-mono text-[11px] text-ink">{s.time}</span>
              <span className="hidden w-40 text-[12px] text-muted sm:block">{s.site} · {s.role}</span>
              <div className="h-1.5 flex-1 bg-paper-3">
                <div className={cn('h-1.5', s.coverage >= 100 ? 'bg-green' : s.coverage >= 75 ? 'bg-amber' : 'bg-red')} style={{ width: `${s.coverage}%` }} />
              </div>
              <span className="w-8 text-right font-mono text-[10px] text-muted">{s.coverage}%</span>
            </div>
          ))}
        </SectionCard>
      </ModShell>
    )
  }

  if (title === 'People') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="People"
        meta="CrewOS Demo Co · 14 people"
        actions={
          <button className="inline-flex h-9 items-center gap-1.5 bg-ink px-3 text-[13px] font-medium text-paper transition-colors hover:bg-orange active:translate-y-px">
            <Plus className="size-3.5" /> Invite
          </button>
        }
        stats={[
          { label: 'People', value: '14', sub: 'Across 2 sites' },
          { label: 'Supervisors', value: '2', sub: 'Site leads' },
          { label: 'Seats', value: '14/25', sub: 'Crew plan', tone: 'green' },
          { label: 'Invites', value: '1', sub: 'Pending', tone: 'orange' },
        ]}
      >
        <SectionCard title="Directory" bodyClassName="divide-y divide-rule">
          {CREW.map((c) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex size-7 items-center justify-center bg-paper-2 font-mono text-[8px]">{c.initials}</div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px]">{c.name}</div>
                <div className="font-mono text-[10px] text-muted">{c.id} · {c.role}</div>
              </div>
              <span className="hidden w-24 font-mono text-[10px] text-muted sm:block">{c.site}</span>
              <div className="w-24 text-right"><StatusTag status={c.status} /></div>
            </div>
          ))}
        </SectionCard>
      </ModShell>
    )
  }

  if (title === 'Workspaces') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Workspaces"
        meta="Sites, geofences and access"
        stats={[
          { label: 'Sites', value: '2', sub: '1 draft' },
          { label: 'Geofence', value: '80 m', sub: 'Default radius' },
          { label: 'People', value: '14', sub: 'Assigned' },
          { label: 'Coverage', value: '96%', sub: 'Today', tone: 'green' },
        ]}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {SITES.map((s) => (
            <div key={s.name} className="border border-rule bg-white p-5">
              <div className="flex items-center justify-between">
                <div className="flex size-9 items-center justify-center border border-rule bg-paper-2">
                  <MapPin className="size-4 text-orange" />
                </div>
                <Tag tone={s.status === 'Live' ? 'green' : 'muted'}>{s.status}</Tag>
              </div>
              <div className="mt-3 font-display text-lg font-extrabold tracking-[-0.02em]">{s.name}</div>
              <div className="mt-1 font-mono text-[10px] text-muted">Manager {s.manager}</div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-rule pt-3 font-mono text-[10px]">
                <div><div className="text-muted">Crew</div><div className="text-ink">{s.crew}</div></div>
                <div><div className="text-muted">Geofence</div><div className="text-ink">{s.radius}</div></div>
              </div>
            </div>
          ))}
        </div>
      </ModShell>
    )
  }

  if (title === 'Policies') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Policies"
        meta="ManagerKey, geofence and retention"
        stats={[
          { label: 'Policies', value: '4', sub: 'All enforced' },
          { label: 'Key expiry', value: '60s', sub: 'Single use' },
          { label: 'Geofence', value: '80 m', sub: 'Default radius' },
          { label: 'Retention', value: '24 mo', sub: 'Then purged' },
        ]}
      >
        <SectionCard title="Enforced policies" bodyClassName="divide-y divide-rule">
          {POLICIES.map((p) => (
            <div key={p.name} className="flex items-center gap-4 px-4 py-3.5">
              <div className="flex size-8 shrink-0 items-center justify-center border border-rule bg-paper-2">
                <Lock className="size-3.5 text-ink-2" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] text-ink">{p.name}</div>
                <div className="text-[11px] text-muted">{p.detail}</div>
              </div>
              <span className="hidden font-mono text-[11px] text-ink-2 sm:block">{p.value}</span>
              <Tag tone="green">Enforced</Tag>
            </div>
          ))}
        </SectionCard>
      </ModShell>
    )
  }

  if (title === 'Audit') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Audit"
        meta="Every signed event · immutable"
        actions={
          <button className="inline-flex h-9 items-center gap-1.5 border border-rule-2 bg-white px-3 text-[13px] font-medium transition-colors hover:border-ink active:translate-y-px">
            <Download className="size-3.5" /> Export
          </button>
        }
        stats={[
          { label: 'Events', value: '1,284', sub: 'Last 30 days' },
          { label: 'Today', value: '42', sub: 'Signed' },
          { label: 'Signed', value: '100%', sub: 'No gaps', tone: 'green' },
          { label: 'Exports', value: '3', sub: 'Last 7 days' },
        ]}
      >
        <SectionCard title="Event log" bodyClassName="divide-y divide-rule">
          {EVENTS.map((e) => (
            <div key={e.time + e.action} className="flex items-center gap-3 px-4 py-3">
              <span className="w-16 font-mono text-[10px] text-muted">{e.time}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] text-ink">{e.action}</div>
                <div className="font-mono text-[10px] text-muted">{e.actor}</div>
              </div>
              <span className="hidden font-mono text-[10px] text-muted sm:block">{e.site}</span>
              <Tag tone="green">Signed</Tag>
            </div>
          ))}
        </SectionCard>
      </ModShell>
    )
  }

  if (title === 'Analytics') {
    return (
      <ModShell
        eyebrow={eyebrow}
        title="Analytics"
        meta="Trends across sites and shifts"
        stats={[
          { label: 'Check-in rate', value: '98%', sub: 'Last 7 days', tone: 'green' },
          { label: 'Late rate', value: '4.2%', sub: 'Down 1.1 pts', tone: 'amber' },
          { label: 'Overtime', value: '6h', sub: 'Last 30 days' },
          { label: 'Coverage', value: '92%', sub: 'Average' },
        ]}
      >
        <SectionCard title="Check-in rate · last 7 days" bodyClassName="p-5">
          <div className="flex h-40 items-end gap-3">
            {WEEK.map((w) => (
              <div key={w.d} className="flex flex-1 flex-col items-center gap-2">
                <div className="relative flex h-32 w-full items-end bg-paper-3">
                  <div className="w-full bg-orange" style={{ height: `${w.v}%` }} />
                </div>
                <span className="font-mono text-[10px] text-muted">{w.d}</span>
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="Coverage by shift" bodyClassName="divide-y divide-rule">
          {SHIFTS.map((s) => (
            <div key={s.site + s.time} className="flex items-center gap-3 px-4 py-3">
              <span className="w-24 font-mono text-[11px] text-ink">{s.time}</span>
              <span className="hidden w-40 text-[12px] text-muted sm:block">{s.site} · {s.role}</span>
              <div className="h-1.5 flex-1 bg-paper-3">
                <div className={cn('h-1.5', s.coverage >= 100 ? 'bg-green' : s.coverage >= 75 ? 'bg-amber' : 'bg-red')} style={{ width: `${s.coverage}%` }} />
              </div>
              <span className="w-8 text-right font-mono text-[10px] text-muted">{s.coverage}%</span>
            </div>
          ))}
        </SectionCard>
      </ModShell>
    )
  }

  return (
    <ModShell eyebrow={eyebrow} title={title} meta="Part of the CrewOS surface architecture">
      <div className="flex flex-col items-start gap-4 border border-rule bg-white p-8">
        <div className="flex size-11 items-center justify-center border border-rule bg-paper-2">
          <ArrowRight className="size-5 text-orange" />
        </div>
        <p className="max-w-md text-[13px] leading-relaxed text-muted">
          This surface is part of the CrewOS architecture. Explore the core loop: clock-in, dispatch and
          Copilot.
        </p>
        <Link
          to="/app/home"
          className="inline-flex h-10 items-center gap-1.5 bg-ink px-4 text-[13px] font-medium text-paper transition-colors hover:bg-orange active:translate-y-px"
        >
          Back to check-in <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </ModShell>
  )
}
