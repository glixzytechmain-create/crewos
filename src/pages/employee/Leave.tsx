import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { PageHeader, SectionCard, Stat } from '@/components/ui/PageHeader'
import { Tag } from '@/components/ui/StatusDot'
import { useCrewStore } from '@/lib/store'
import { formatClockDate } from '@/lib/mockApi'

export default function EmployeeLeave() {
  const employees = useCrewStore((s) => s.employees)
  const leaveRequests = useCrewStore((s) => s.leaveRequests)
  const submitLeave = useCrewStore((s) => s.submitLeave)

  const me = employees.find((e) => e.id === 'emp-1') ?? employees[0]
  const myRequests = leaveRequests.filter((l) => l.employeeId === me.id)

  const [type, setType] = useState<'annual' | 'sick' | 'unpaid'>('annual')
  const [startDate, setStartDate] = useState('2026-12-15')
  const [endDate, setEndDate] = useState('2026-12-16')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) {
      setError('Please enter a short reason for your manager.')
      return
    }
    setError('')
    submitLeave({
      employeeId: me.id,
      type,
      startDate,
      endDate,
      days: 2,
      reason: reason.trim(),
    })
    setReason('')
  }

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Employee" title="Leave & Time Off" meta={`${me.leaveBalanceDays} days available`} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Available balance" value={`${me.leaveBalanceDays}d`} sub="Annual leave" tone="green" />
        <Stat label="Pending" value={String(myRequests.filter((r) => r.status === 'pending').length)} sub="Awaiting manager" tone="orange" />
        <Stat label="Approved" value={String(myRequests.filter((r) => r.status === 'approved').length)} sub="This quarter" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <SectionCard title="Request time off" eyebrow="New request">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="leave-type" className="mono-label block mb-1">Leave type</label>
              <select
                id="leave-type"
                value={type}
                onChange={(e) => setType(e.target.value as 'annual' | 'sick' | 'unpaid')}
                className="w-full min-h-[44px] border border-rule bg-paper px-3 text-[14px] text-ink"
              >
                <option value="annual">Annual Leave</option>
                <option value="sick">Sick Leave</option>
                <option value="unpaid">Unpaid Leave</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="start-date" className="mono-label block mb-1">Start</label>
                <input
                  id="start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-h-[44px] border border-rule bg-paper px-3 text-[14px] text-ink"
                />
              </div>
              <div>
                <label htmlFor="end-date" className="mono-label block mb-1">End</label>
                <input
                  id="end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full min-h-[44px] border border-rule bg-paper px-3 text-[14px] text-ink"
                />
              </div>
            </div>
            <div>
              <label htmlFor="leave-reason" className="mono-label block mb-1">Reason</label>
              <textarea
                id="leave-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Family travel"
                className="w-full border border-rule bg-paper p-3 text-[14px] text-ink"
              />
            </div>
            {error && <p className="text-[13px] text-red">{error}</p>}
            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 bg-ink px-4 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-paper hover:bg-ink-2"
            >
              <CalendarPlus className="size-4" />
              Submit request
            </button>
          </form>
        </SectionCard>

        <SectionCard title="My requests" eyebrow="History">
          <ul className="divide-y divide-rule">
            {myRequests.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="text-[14px] font-medium text-ink capitalize">
                    {r.type} · {r.days}d ({r.startDate} → {r.endDate})
                  </div>
                  <div className="text-[12px] text-muted">
                    {r.reason} · Submitted {formatClockDate(r.submittedAt)}
                  </div>
                </div>
                <Tag tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'red' : 'orange'}>
                  {r.status}
                </Tag>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </div>
  )
}
