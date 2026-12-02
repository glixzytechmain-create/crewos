import React, { useMemo, useState } from 'react';
import { Calendar, Lock, CheckCircle2, XCircle, AlertTriangle, Eye } from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { getOffsetDateIso } from '../lib/dates';
import type { LeaveCategory } from '../types/crewos';

export function LeavePanel({ mode }: { mode: 'employee' | 'manager' }) {
  const {
    org,
    actingMember,
    leaveRequests,
    leaveLedgers,
    submitLeaveRequest,
    decideLeaveRequest,
    readPrivateLeaveReason,
  } = useCrewOS();

  const [category, setCategory] = useState<LeaveCategory>('annual');
  const [startDate, setStartDate] = useState(() => getOffsetDateIso(2));
  const [endDate, setEndDate] = useState(() => getOffsetDateIso(2));
  const [isPartialDay, setIsPartialDay] = useState(false);
  const [hours, setHours] = useState(4);
  const [privateReason, setPrivateReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [reviewComments, setReviewComments] = useState<Record<string, string>>({});
  const [revealedNotes, setRevealedNotes] = useState<Record<string, string>>({});

  const myRequests = useMemo(() => {
    if (!actingMember) return [];
    return leaveRequests
      .filter((r) => r.employeeId === actingMember.id)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [actingMember, leaveRequests]);

  const myLedgers = useMemo(() => {
    if (!actingMember) return [];
    return leaveLedgers.filter((l) => l.employeeId === actingMember.id).slice(0, 8);
  }, [actingMember, leaveLedgers]);

  const managerQueue = useMemo(() => {
    return leaveRequests
      .filter((r) => r.status === 'pending' || r.status === 'changes_requested')
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [leaveRequests]);

  const approvedCalendar = useMemo(() => {
    return leaveRequests
      .filter((r) => r.status === 'approved')
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [leaveRequests]);

  if (!actingMember) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    const res = await submitLeaveRequest({
      category,
      startDate,
      endDate: isPartialDay ? startDate : endDate,
      isPartialDay,
      hours: isPartialDay ? hours : undefined,
      privateReason,
    });
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error || 'Could not submit leave request.');
    } else {
      setPrivateReason('');
    }
  };

  const handleRevealNote = async (requestId: string) => {
    const note = await readPrivateLeaveReason(requestId);
    setRevealedNotes((prev) => ({
      ...prev,
      [requestId]: note ?? 'Restricted — authorized for employee & assigned approver only.',
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
          Transactional Leave Ledger · Privacy-Safe Team Availability
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
          {mode === 'manager' ? 'Leave Approvals & Coverage' : 'Leave & Availability'}
        </h1>
      </div>

      {/* Manager Approval Queue */}
      {mode === 'manager' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Pending Approval Queue ({managerQueue.length})
            </h2>
            <span className="text-xs text-slate-500">Atomic Firestore balance transaction on approval</span>
          </div>

          {managerQueue.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">All leave requests have been reviewed.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {managerQueue.map((req) => (
                <div key={req.id} className="py-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {req.employeeName} ·{' '}
                        <span className="capitalize font-medium text-teal-700 dark:text-teal-400">
                          {req.category} leave
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">
                        {req.startDate} to {req.endDate} · {req.daysCount}d
                        {req.isPartialDay ? ` (${req.hours}h partial)` : ''}
                      </div>
                    </div>
                    {req.hasCoverageConflict && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="w-4 h-4" />
                        Published Shift Coverage Conflict
                      </div>
                    )}
                  </div>

                  {/* Isolated Confidential Note Reader */}
                  <div className="flex items-center gap-3 text-xs">
                    {revealedNotes[req.id] ? (
                      <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{revealedNotes[req.id]}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRevealNote(req.id)}
                        className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-400 font-medium hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Confidential Employee Note
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={reviewComments[req.id] || ''}
                      onChange={(e) => setReviewComments((p) => ({ ...p, [req.id]: e.target.value }))}
                      placeholder="Optional reviewer comment..."
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          decideLeaveRequest(req.id, 'approved', reviewComments[req.id] || 'Approved with coverage.')
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          decideLeaveRequest(
                            req.id,
                            'rejected',
                            reviewComments[req.id] || 'Unable to accommodate due to coverage.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Employee Balances + Submission Form */}
      {mode === 'employee' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Annual', val: actingMember.annualLeaveBalance },
                { label: 'Sick', val: actingMember.sickLeaveBalance },
                { label: 'Personal', val: actingMember.personalLeaveBalance },
              ].map((b) => (
                <div
                  key={b.label}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                >
                  <div className="text-xs text-slate-500">{b.label}</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {b.val}d
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Request Leave</h2>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Leave Category
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
                  {(['annual', 'sick', 'personal'] as LeaveCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`py-2 text-xs font-medium rounded-md capitalize transition-colors ${
                        category === cat
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={isPartialDay}
                  onChange={(e) => setIsPartialDay(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600"
                />
                Partial-day request (hours)
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs text-slate-600 dark:text-slate-400">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (e.target.value > endDate) setEndDate(e.target.value);
                    }}
                    required
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                  />
                </div>
                {isPartialDay ? (
                  <div className="space-y-1">
                    <label className="block text-xs text-slate-600 dark:text-slate-400">Hours (1–8)</label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={hours}
                      onChange={(e) => setHours(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="block text-xs text-slate-600 dark:text-slate-400">End Date</label>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <Lock className="w-3.5 h-3.5" />
                  Private Note (visible only to your approver &amp; HR)
                </label>
                <textarea
                  rows={2}
                  value={privateReason}
                  onChange={(e) => setPrivateReason(e.target.value)}
                  placeholder="Optional confidential context (hidden from coworkers)..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>

              {formError && (
                <div className="text-xs text-red-700 dark:text-red-400 font-medium" role="alert">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-lg bg-[#0B132B] dark:bg-teal-600 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? 'Validating & Submitting...' : 'Submit Leave Request'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-5">
            {/* Employee Request History */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                My Leave History ({myRequests.length})
              </h2>
              {myRequests.length === 0 ? (
                <p className="text-xs text-slate-500">No leave requests submitted yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {myRequests.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white capitalize">
                          {r.category} · {r.daysCount}d
                        </div>
                        <div className="font-mono text-slate-500">
                          {r.startDate} → {r.endDate}
                        </div>
                        {r.reviewerComment && (
                          <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                            Note: {r.reviewerComment}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-semibold capitalize ${
                            r.status === 'approved'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : r.status === 'rejected'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {r.status}
                        </span>
                        {r.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => decideLeaveRequest(r.id, 'cancelled', 'Cancelled by employee')}
                            className="text-xs text-slate-500 hover:text-red-600 underline"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Balance Ledger */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Immutable Balance Ledger</h2>
              {myLedgers.length === 0 ? (
                <p className="text-xs text-slate-500">Approved leave debits and cancellation credits appear here.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono">
                  {myLedgers.map((l) => (
                    <div key={l.id} className="py-2 flex items-center justify-between">
                      <span className="font-sans text-slate-700 dark:text-slate-300 capitalize">
                        {l.category} · {l.entryType.replace('_', ' ')}
                      </span>
                      <span className={l.deltaDays < 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700'}>
                        {l.deltaDays > 0 ? `+${l.deltaDays}` : l.deltaDays}d (bal: {l.balanceAfter}d)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Org Holidays & Blackout Dates Notice */}
      {((org?.holidays?.length ?? 0) > 0 || (org?.blackoutDates?.length ?? 0) > 0) && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Holidays &amp; Blackout Dates:</span>
          {(org?.holidays ?? []).map((h) => (
            <span
              key={`h-${h.date}`}
              className="px-2 py-0.5 rounded-md bg-teal-500/10 border border-teal-500/30 text-teal-700 dark:text-teal-300 font-mono"
            >
              {h.date} · {h.name}
            </span>
          ))}
          {(org?.blackoutDates ?? []).map((d) => (
            <span
              key={`b-${d}`}
              className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-mono"
            >
              {d} (Blackout)
            </span>
          ))}
        </div>
      )}

      {/* Privacy-Safe Team Availability Calendar (Zero private reasons exposed!) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-teal-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Privacy-Safe Team Availability ({approvedCalendar.length} approved out-of-office)
            </h2>
          </div>
          <span className="text-xs text-slate-500">Private leave reasons are isolated from peers</span>
        </div>

        {approvedCalendar.length === 0 ? (
          <p className="text-xs text-slate-500">Full team availability scheduled.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {approvedCalendar.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{item.employeeName}</span>
                  {' · '}
                  <span className="text-slate-500">Out of office (approved)</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-slate-600 dark:text-slate-400">
                    {item.startDate} → {item.endDate} ({item.daysCount}d)
                  </span>
                  {mode === 'manager' && (
                    <button
                      type="button"
                      onClick={() => decideLeaveRequest(item.id, 'cancelled', 'Approved cancellation with balance credit')}
                      className="text-red-600 hover:underline font-medium"
                    >
                      Cancel &amp; Credit
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
