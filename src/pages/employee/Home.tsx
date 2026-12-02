import { Link } from 'react-router'
import { ArrowRight, Check, MapPin, MessageCircle, ShieldCheck } from 'lucide-react'
import { Tag, StatusDot } from '@/components/ui/StatusDot'
import { useCrewStore, getCheckedInEmployeeIds, TODAY_STR } from '@/lib/store'
import { formatClockDate, formatClockTime } from '@/lib/mockApi'
import { cn } from '@/lib/utils'

export default function EmployeeHome() {
  const clockMs = useCrewStore((s) => s.clockMs)
  const employees = useCrewStore((s) => s.employees)
  const events = useCrewStore((s) => s.events)
  const tasks = useCrewStore((s) => s.tasks)
  const messages = useCrewStore((s) => s.messages)
  const shifts = useCrewStore((s) => s.shifts)
  const sites = useCrewStore((s) => s.sites)
  const toggleTask = useCrewStore((s) => s.toggleTask)
  const clockOut = useCrewStore((s) => s.clockOut)

  const me = employees.find((e) => e.id === 'emp-1') ?? employees[0]
  const mySite = sites.find((s) => s.id === me.siteId) ?? sites[0]
  const checkedInIds = getCheckedInEmployeeIds(events)
  const isCheckedIn = checkedInIds.has(me.id)

  const myLatestClockIn = events.find(
    (e) => e.employeeId === me.id && e.type === 'clock_in' && e.status !== 'rejected'
  )
  const myTasks = tasks.filter((t) => t.assigneeId === me.id && t.shiftDate === TODAY_STR)
  const completedTasks = myTasks.filter((t) => t.completed).length
  const pct = myTasks.length ? Math.round((completedTasks / myTasks.length) * 100) : 0
  const myTodayShift = shifts.find((s) => s.employeeId === me.id && s.date === TODAY_STR)
  const siteCrewOnSite = employees.filter((e) => e.siteId === mySite.id && checkedInIds.has(e.id))
  const latestMsg = [...messages].reverse().find((m) => m.channelId === 'downtown')
  const latestSender = latestMsg ? employees.find((e) => e.id === latestMsg.senderId) : null

  return (
    <div className="space-y-5">
      {/* Operational Shift Banner */}
      <section className="border border-ink bg-ink p-5 text-paper">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-paper/70">
              <span>{formatClockDate(clockMs)}</span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <MapPin className="size-3" /> {mySite.name}
              </span>
            </div>
            <h1 className="font-display text-[26px] font-bold tracking-[-0.02em] leading-tight">
              {me.name} — {myTodayShift ? `${myTodayShift.startTime}–${myTodayShift.endTime}` : 'Off duty'}
            </h1>
            <p className="text-[13px] text-paper/80">
              {isCheckedIn && myLatestClockIn
                ? `Verified on-site at ${formatClockTime(myLatestClockIn.timestamp)} · Receipt ${myLatestClockIn.receiptHash ?? 'signed'}`
                : 'Enter your 60s ManagerKey at the gate to start your shift.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isCheckedIn ? (
              <>
                <Tag tone="green">
                  <StatusDot tone="green" pulse /> On shift
                </Tag>
                <button
                  type="button"
                  onClick={() => clockOut(me.id)}
                  className="min-h-[44px] border border-paper/30 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-paper hover:bg-paper/10"
                >
                  Clock out
                </button>
              </>
            ) : (
              <Link
                to="/app/attendance"
                className="inline-flex min-h-[48px] items-center gap-2 bg-orange px-5 py-2.5 font-mono text-[12px] uppercase tracking-[0.08em] text-white hover:bg-orange-2"
              >
                Clock in now <ArrowRight className="size-4" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Asymmetric 2-Column Operational Layout */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.85fr]">
        {/* Left: Checklist with progress */}
        <section className="border border-rule bg-white">
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <div>
              <h2 className="font-display text-[15px] font-semibold text-ink">Shift Checklist</h2>
              <p className="font-mono text-[11px] text-muted">
                {completedTasks} of {myTasks.length} complete ({pct}%)
              </p>
            </div>
            <Link to="/app/tasks" className="font-mono text-[11px] uppercase tracking-[0.08em] text-orange-2 hover:underline">
              All tasks
            </Link>
          </div>
          <div className="h-1 w-full bg-paper-2">
            <div className="h-full bg-green transition-all duration-200" style={{ width: `${pct}%` }} />
          </div>
          <ul className="divide-y divide-rule px-4">
            {myTasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                <button
                  type="button"
                  onClick={() => toggleTask(t.id)}
                  className="flex min-h-[44px] flex-1 items-center gap-3 text-left"
                >
                  <span
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center border',
                      t.completed ? 'border-green bg-green text-white' : 'border-rule-2 bg-white'
                    )}
                  >
                    {t.completed && <Check className="size-3.5" />}
                  </span>
                  <span className={cn('text-[14px]', t.completed ? 'line-through text-muted' : 'text-ink')}>
                    {t.title}
                  </span>
                </button>
                {t.priority === 'high' && <Tag tone="orange">Priority</Tag>}
              </li>
            ))}
          </ul>
        </section>

        {/* Right: Site Pulse & Quick Links */}
        <div className="space-y-4">
          <section className="border border-rule bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="mono-label">On-site at {mySite.code}</span>
              <span className="font-mono text-[12px] font-medium text-ink">{siteCrewOnSite.length} active</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {siteCrewOnSite.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1.5 border border-rule bg-paper px-2 py-1 text-[12px] text-ink"
                >
                  <StatusDot tone="green" />
                  {c.name.split(' ')[0]}
                </span>
              ))}
            </div>
          </section>

          {latestMsg && (
            <section className="border border-rule bg-white p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="mono-label">#downtown</span>
                <Link to="/app/chat" className="font-mono text-[11px] text-orange-2 hover:underline">
                  Open chat
                </Link>
              </div>
              <p className="text-[13px] text-ink-2">
                <span className="font-medium text-ink">{latestSender?.name.split(' ')[0]}:</span> {latestMsg.text}
              </p>
            </section>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/app/attendance"
              className="flex min-h-[44px] items-center justify-center gap-2 border border-rule bg-white px-3 text-[13px] font-medium text-ink hover:bg-paper-2"
            >
              <ShieldCheck className="size-4 text-orange" />
              Receipt
            </Link>
            <Link
              to="/app/leave"
              className="flex min-h-[44px] items-center justify-center gap-2 border border-rule bg-white px-3 text-[13px] font-medium text-ink hover:bg-paper-2"
            >
              <MessageCircle className="size-4 text-ink" />
              Time off ({me.leaveBalanceDays}d)
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
