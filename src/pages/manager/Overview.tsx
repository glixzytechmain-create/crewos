import { Link } from 'react-router'
import { AlertTriangle, Check, KeyRound, ShieldAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { Tag, StatusDot } from '@/components/ui/StatusDot'
import { useCrewStore, getCheckedInEmployeeIds, getShiftStatus, TODAY_STR } from '@/lib/store'
import { formatClockDate, formatClockTime } from '@/lib/mockApi'

export default function ManagerOverview() {
  const clockMs = useCrewStore((s) => s.clockMs)
  const employees = useCrewStore((s) => s.employees)
  const sites = useCrewStore((s) => s.sites)
  const shifts = useCrewStore((s) => s.shifts)
  const events = useCrewStore((s) => s.events)
  const keys = useCrewStore((s) => s.keys)
  const anomalies = useCrewStore((s) => s.anomalies)
  const leaveRequests = useCrewStore((s) => s.leaveRequests)
  const issueManagerKey = useCrewStore((s) => s.issueManagerKey)
  const resolveAnomaly = useCrewStore((s) => s.resolveAnomaly)
  const reviewLeave = useCrewStore((s) => s.reviewLeave)
  const simulateSpoof = useCrewStore((s) => s.simulateSpoof)

  const checkedIn = getCheckedInEmployeeIds(events)
  const todayShifts = shifts.filter((s) => s.date === TODAY_STR)
  const lateShifts = todayShifts.filter((s) => getShiftStatus(s, events, clockMs) === 'late')
  const openAnomalies = anomalies.filter((a) => a.status === 'open')
  const pendingLeave = leaveRequests.filter((l) => l.status === 'pending')
  const activeKey = keys.find((k) => k.status === 'active' && k.expiresAt > clockMs)

  return (
    <div className="space-y-5">
      {/* Top Command Strip */}
      <section className="flex flex-wrap items-center justify-between gap-4 border border-rule bg-white px-4 py-3">
        <div>
          <div className="mono-label">{formatClockDate(clockMs)} · Site Command</div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-[13px]">
            <span className="font-medium text-ink">
              <strong className="text-green">{checkedIn.size}</strong>/{todayShifts.length} shifts active
            </span>
            <span className="text-rule-2">|</span>
            <span className={lateShifts.length > 0 ? 'font-medium text-red' : 'text-muted'}>
              {lateShifts.length} late
            </span>
            <span className="text-rule-2">|</span>
            <span className={openAnomalies.length > 0 ? 'font-medium text-orange-2' : 'text-muted'}>
              {openAnomalies.length} open alert{openAnomalies.length === 1 ? '' : 's'}
            </span>
            {activeKey && (
              <>
                <span className="text-rule-2">|</span>
                <span className="inline-flex items-center gap-2 font-mono text-[12px] text-ink">
                  Live Key: <strong>{activeKey.code}</strong>
                  <span className="inline-block h-1.5 w-14 overflow-hidden rounded-full bg-paper-3">
                    <span
                      className={`block h-full origin-left transition-transform duration-200 ease-out ${
                        Math.ceil((activeKey.expiresAt - clockMs) / 1000) <= 10 ? 'bg-orange' : 'bg-green'
                      }`}
                      style={{
                        transform: `scaleX(${Math.max(0, Math.min(1, (activeKey.expiresAt - clockMs) / 60000))})`,
                      }}
                    />
                  </span>
                  <span>({Math.max(0, Math.ceil((activeKey.expiresAt - clockMs) / 1000))}s)</span>
                </span>
              </>
            )}
          </div>
        </div>

        <Link
          to="/manager/key"
          className="inline-flex min-h-[40px] items-center gap-2 bg-ink px-4 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-paper hover:bg-ink-2"
        >
          <KeyRound className="size-3.5" />
          Issue ManagerKey
        </Link>
      </section>

      {/* 2-Column Dispatch & Triage */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.95fr]">
        {/* Left: Live Crew Roster */}
        <section className="border border-rule bg-white">
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <h2 className="font-display text-[15px] font-semibold text-ink">Today's Crew Dispatch</h2>
            <Link to="/manager/shifts" className="font-mono text-[11px] uppercase tracking-[0.08em] text-orange-2 hover:underline">
              Full roster
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-rule font-mono text-[11px] uppercase text-muted">
                  <th className="px-4 py-2">Crew</th>
                  <th className="px-3 py-2">Site</th>
                  <th className="px-3 py-2">Shift</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-4 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {todayShifts.map((sh) => {
                  const emp = employees.find((e) => e.id === sh.employeeId)
                  const site = sites.find((s) => s.id === sh.siteId)
                  const status = getShiftStatus(sh, events, clockMs)
                  const clockInEv = events.find(
                    (e) => e.employeeId === sh.employeeId && e.type === 'clock_in' && e.status === 'verified'
                  )
                  return (
                    <tr key={sh.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-ink">{emp?.name}</div>
                        <div className="text-[11px] text-muted">{sh.roleLabel}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[12px] text-muted">{site?.code}</td>
                      <td className="px-3 py-2.5 font-mono text-[12px] text-ink-2">
                        {sh.startTime}–{sh.endTime}
                      </td>
                      <td className="px-3 py-2.5">
                        {status === 'on_shift' ? (
                          <Tag tone="green">
                            <StatusDot tone="green" /> In {clockInEv ? formatClockTime(clockInEv.timestamp) : ''}
                          </Tag>
                        ) : status === 'late' ? (
                          <Tag tone="red">Late</Tag>
                        ) : (
                          <Tag tone="muted">Scheduled</Tag>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {status === 'late' && emp && site && (
                          <button
                            type="button"
                            onClick={() => {
                              const k = issueManagerKey(emp.id, site.id)
                              toast.success(`Issued ManagerKey ${k.code} for ${emp.name}`)
                            }}
                            className="border border-rule bg-paper px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-ink hover:bg-paper-2"
                          >
                            Send Key
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: Triage Queue */}
        <div className="space-y-4">
          <section className="border border-rule bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold text-ink flex items-center gap-1.5">
                <AlertTriangle className="size-4 text-orange" />
                Verification Alerts ({openAnomalies.length})
              </h2>
            </div>
            {openAnomalies.length === 0 ? (
              <p className="text-[13px] text-muted">All check-ins verified. No open alerts.</p>
            ) : (
              <ul className="space-y-3">
                {openAnomalies.map((a) => (
                  <li key={a.id} className="border border-rule bg-paper p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <Tag tone={a.severity === 'high' ? 'red' : 'amber'}>{a.type.replace('_', ' ')}</Tag>
                      <span className="font-mono text-[11px] text-muted">{formatClockTime(a.detectedAt)}</span>
                    </div>
                    <p className="text-[13px] text-ink-2">{a.explanation}</p>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => resolveAnomaly(a.id, 'approved')}
                        className="flex min-h-[36px] flex-1 items-center justify-center gap-1 border border-rule bg-white font-mono text-[11px] uppercase text-ink hover:bg-paper-2"
                      >
                        <Check className="size-3.5 text-green" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveAnomaly(a.id, 'escalated')}
                        className="flex min-h-[36px] flex-1 items-center justify-center gap-1 bg-ink font-mono text-[11px] uppercase text-paper hover:bg-ink-2"
                      >
                        <ShieldAlert className="size-3.5" /> Escalate
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="border-t border-rule pt-3">
              <div className="mono-label mb-2">Test anti-fraud detection</div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => simulateSpoof('gps_spoof')}
                  className="border border-rule bg-paper px-2 py-1.5 font-mono text-[10px] uppercase text-ink hover:bg-paper-2"
                >
                  GPS Spoof
                </button>
                <button
                  type="button"
                  onClick={() => simulateSpoof('key_reuse')}
                  className="border border-rule bg-paper px-2 py-1.5 font-mono text-[10px] uppercase text-ink hover:bg-paper-2"
                >
                  Key Reuse
                </button>
                <button
                  type="button"
                  onClick={() => simulateSpoof('buddy_punch')}
                  className="border border-rule bg-paper px-2 py-1.5 font-mono text-[10px] uppercase text-ink hover:bg-paper-2"
                >
                  Buddy Punch
                </button>
              </div>
            </div>
          </section>

          <section className="border border-rule bg-white p-4 space-y-2">
            <h2 className="font-display text-[15px] font-semibold text-ink">
              Pending Leave ({pendingLeave.length})
            </h2>
            {pendingLeave.length === 0 ? (
              <p className="text-[13px] text-muted">No pending requests.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {pendingLeave.map((l) => {
                  const emp = employees.find((e) => e.id === l.employeeId)
                  return (
                    <li key={l.id} className="flex items-center justify-between gap-2 py-2">
                      <div>
                        <div className="text-[13px] font-medium text-ink">{emp?.name}</div>
                        <div className="text-[12px] text-muted">
                          {l.days}d {l.type} · {l.startDate}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            reviewLeave(l.id, 'approved')
                            toast.success(`Approved leave for ${emp?.name ?? 'crew member'}`)
                          }}
                          className="p-2 border border-rule bg-paper hover:bg-green hover:text-white"
                          aria-label="Approve leave"
                        >
                          <Check className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            reviewLeave(l.id, 'rejected')
                            toast.info(`Declined leave for ${emp?.name ?? 'crew member'}`)
                          }}
                          className="p-2 border border-rule bg-paper hover:bg-red hover:text-white"
                          aria-label="Reject leave"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
