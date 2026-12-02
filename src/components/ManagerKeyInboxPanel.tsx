import React, { useEffect, useMemo, useState } from 'react';
import { KeyRound, ShieldCheck, ShieldAlert, Clock, UserCheck, AlertTriangle } from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { getAuthHeader } from '../lib/firebase';
import type { ManagerKeyRequest } from '../types/crewos';

interface IssuedPinSession {
  challengeId: string;
  pin: string;
  expiresAtMs: number;
}

export function ManagerKeyInboxPanel() {
  const {
    org,
    actingMember,
    isAdmin,
    hasPerk,
    playRoleWorkspaceId,
    sessionWorkspaceId,
    members,
    workspaces,
    managerKeyRequests,
    attendanceSessions,
    attendanceEvents,
    updateManagerKeyRequest,
    createAttendanceSession,
    recordAttendanceEvent,
    reviewAttendanceCorrection,
    manualAttendanceOverride,
    writeAuditLog,
    pushToast,
  } = useCrewOS();

  const [issuedPins, setIssuedPins] = useState<Record<string, IssuedPinSession>>({});
  const [issuingId, setIssuingId] = useState<string | null>(null);
  const [errorByChallenge, setErrorByChallenge] = useState<Record<string, string>>({});
  const [overrideTarget, setOverrideTarget] = useState<ManagerKeyRequest | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [correctionNotes, setCorrectionNotes] = useState<Record<string, string>>({});
  const [manualEmpId, setManualEmpId] = useState('');
  const [manualWsId, setManualWsId] = useState('');
  const [manualAction, setManualAction] = useState<'clock_in' | 'clock_out'>('clock_in');
  const [manualReason, setManualReason] = useState('');

  const pendingCorrections = useMemo(() => {
    const resolvedRefs = new Set(
      attendanceEvents
        .filter((e) => e.eventType === 'correction_approved' || e.eventType === 'correction_rejected')
        .map((e) => {
          const m = e.reason?.match(/\[Ref:([^\]]+)\]/);
          return m ? m[1] : '';
        })
        .filter(Boolean)
    );
    return attendanceEvents.filter(
      (e) => e.eventType === 'correction_requested' && !resolvedRefs.has(e.id)
    );
  }, [attendanceEvents]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // 1-second countdown ticker while any PIN is active in this manager session
  useEffect(() => {
    if (Object.keys(issuedPins).length === 0) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [issuedPins]);

  const scopedWsId = isAdmin
    ? playRoleWorkspaceId !== 'all'
      ? playRoleWorkspaceId
      : ''
    : sessionWorkspaceId;

  const activeRequests = useMemo(() => {
    return managerKeyRequests
      .filter(
        (r) =>
          (r.status === 'pending' || r.status === 'pin_issued') &&
          (!scopedWsId || r.workspaceId === scopedWsId)
      )
      .sort((a, b) => (b.id > a.id ? 1 : -1));
  }, [managerKeyRequests, scopedWsId]);

  const recentClosed = useMemo(() => {
    return managerKeyRequests
      .filter(
        (r) =>
          r.status !== 'pending' &&
          r.status !== 'pin_issued' &&
          (!scopedWsId || r.workspaceId === scopedWsId)
      )
      .slice(0, 6);
  }, [managerKeyRequests, scopedWsId]);

  if (!actingMember || !org) return null;

  const handleOpenAndIssuePin = async (req: ManagerKeyRequest) => {
    setIssuingId(req.id);
    setErrorByChallenge((prev) => ({ ...prev, [req.id]: '' }));

    try {
      // Re-fetch current employee's live assigned managers from Firestore state
      const emp = members.find((m) => m.id === req.employeeId);
      const currentEligibleManagerIds = emp
        ? Array.from(new Set([emp.primaryManagerId, ...emp.managerIds].filter(Boolean) as string[]))
        : [req.primaryManagerId, ...req.backupManagerIds];

      const headers = await getAuthHeader();
      const resp = await fetch('/api/managerkey/issue-pin', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          challengeId: req.id,
          orgId: org.id,
          actingManagerId: actingMember.id,
          currentEligibleManagerIds,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        setErrorByChallenge((prev) => ({
          ...prev,
          [req.id]: data.error || 'Unauthorized to issue PIN for this challenge.',
        }));
        await writeAuditLog({
          action: 'managerkey.issue_denied',
          targetType: 'managerKeyRequest',
          targetId: req.id,
          summary: `${actingMember.displayName} denied PIN issuance for ${req.employeeName}: ${data.code || 'UNAUTHORIZED'}.`,
          severity: 'security',
        });
        pushToast('error', data.error || 'Access denied.');
        return;
      }

      // Clear PIN is kept ONLY in local React memory for this authenticated supervisor session!
      // NEVER persisted to Firestore, NEVER logged, NEVER sent in push payloads.
      setIssuedPins((prev) => ({
        ...prev,
        [req.id]: {
          challengeId: req.id,
          pin: data.pin,
          expiresAtMs: new Date(data.expiresAtIso).getTime(),
        },
      }));

      await updateManagerKeyRequest(req.id, {
        status: 'pin_issued',
        expiresAtIso: data.expiresAtIso,
      });

      await writeAuditLog({
        action: 'managerkey.pin_issued',
        targetType: 'managerKeyRequest',
        targetId: req.id,
        summary: `${actingMember.displayName} opened ManagerKey challenge ${req.id} for ${req.employeeName} (60s TTL; PIN omitted from logs).`,
      });
      pushToast('success', `6-digit ManagerKey PIN generated for ${req.employeeName} (60s TTL).`);
    } catch (err) {
      setErrorByChallenge((prev) => ({
        ...prev,
        [req.id]: err instanceof Error ? err.message : 'Server error issuing PIN.',
      }));
    } finally {
      setIssuingId(null);
    }
  };

  const handleManagerOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTarget || overrideReason.trim().length < 8) return;
    const nowIso = new Date().toISOString();
    const sessionId = `att_ovr_${Date.now().toString(36)}`;

    await createAttendanceSession({
      id: sessionId,
      orgId: org.id,
      employeeId: overrideTarget.employeeId,
      workspaceId: overrideTarget.workspaceId,
      ...(overrideTarget.shiftId ? { shiftId: overrideTarget.shiftId } : {}),
      status: 'checked_in',
      clockInAt: nowIso,
      breakMinutes: 0,
      verificationMethod: 'manager_override',
      verifiedByManagerId: actingMember.id,
      overrideReason: overrideReason.trim(),
      distanceMeters: overrideTarget.distanceMeters,
      accuracyMeters: overrideTarget.accuracyMeters,
    });

    await updateManagerKeyRequest(overrideTarget.id, { status: 'verified' });

    await recordAttendanceEvent({
      sessionId,
      employeeId: overrideTarget.employeeId,
      workspaceId: overrideTarget.workspaceId,
      eventType: 'manager_override',
      reason: `Audited Manager Override by ${actingMember.displayName}: ${overrideReason.trim()}`,
      serverTimestampIso: nowIso,
    });

    await writeAuditLog({
      action: 'attendance.manager_override',
      targetType: 'attendanceSession',
      targetId: sessionId,
      summary: `${actingMember.displayName} overrode ManagerKey for ${overrideTarget.employeeName}: "${overrideReason.trim()}".`,
      severity: 'warning',
    });

    setOverrideTarget(null);
    setOverrideReason('');
    pushToast('warning', 'Audited manager override recorded.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Authenticated Supervisor Session · PIN Never Sent in Push or Logs
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            ManagerKey Secure Inbox
          </h1>
        </div>
        <div className="text-xs text-slate-600 dark:text-slate-400">
          Supervisor: <strong className="text-slate-900 dark:text-white">{actingMember.displayName}</strong> ·{' '}
          <span className="font-mono">{activeRequests.length} active</span>
        </div>
      </div>

      {/* Pending Challenges */}
      {activeRequests.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
          <KeyRound className="w-7 h-7 text-slate-400 mx-auto" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            No Pending ManagerKey Check-Ins
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            When an assigned crew member verifies their foreground location inside a workspace geofence, their request
            will appear here in real time. Push alerts contain only a generic request ID—never the PIN.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {activeRequests.map((req) => {
            const activePin = issuedPins[req.id];
            const remainingSec = activePin ? Math.max(0, Math.ceil((activePin.expiresAtMs - nowMs) / 1000)) : 0;
            const isAssignedToMe =
              isAdmin ||
              hasPerk('issue_managerkey_pins') ||
              req.primaryManagerId === actingMember.id ||
              req.backupManagerIds.includes(actingMember.id);
            const errMsg = errorByChallenge[req.id];

            return (
              <div
                key={req.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-base font-bold text-slate-900 dark:text-white">
                      {req.employeeName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {req.workspaceName} · {req.matchedZoneName || 'Verified Zone'} ·{' '}
                      <span className="font-mono">{req.distanceMeters}m</span> (±{req.accuracyMeters}m)
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-500">{req.id}</span>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    Primary:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {members.find((m) => m.id === req.primaryManagerId)?.displayName || req.primaryManagerId}
                    </strong>
                  </span>
                  <span>
                    Scope:{' '}
                    <strong className={isAssignedToMe ? 'text-teal-700 dark:text-teal-400' : 'text-amber-700 dark:text-amber-400'}>
                      {isAssignedToMe ? 'Assigned Supervisor' : 'Not Assigned (Backend Will Deny)'}
                    </strong>
                  </span>
                </div>

                {/* Live Ephemeral 6-Digit PIN Display */}
                {activePin && remainingSec > 0 ? (
                  <div className="p-5 rounded-2xl bg-[#070B16] border border-teal-500/30 text-white space-y-3.5 shadow-lg shadow-teal-950/30">
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-teal-400">
                        <ShieldCheck className="w-4 h-4" />
                        One-Time ManagerKey PIN
                      </span>
                      <span className="font-mono tabular-nums inline-flex items-center gap-1 text-amber-300 font-semibold">
                        <Clock className="w-3.5 h-3.5" />
                        {remainingSec}s remaining
                      </span>
                    </div>
                    <div className="text-center font-mono text-4xl sm:text-5xl font-bold tracking-[0.28em] py-2 tabular-nums text-white select-all">
                      {activePin.pin}
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-teal-400 to-sky-400 transition-all duration-1000 ease-linear"
                        style={{ width: `${Math.min(100, Math.max(0, (remainingSec / 60) * 100))}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Share verbally or in person with {req.employeeName}. Single-use, bound to {req.workspaceName}. Never stored in Firestore or push payloads.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={issuingId === req.id}
                      onClick={() => handleOpenAndIssuePin(req)}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      <KeyRound className="w-4 h-4" />
                      {issuingId === req.id
                        ? 'Revalidating Assignment...'
                        : activePin && remainingSec === 0
                          ? 'PIN Expired · Issue Fresh PIN'
                          : 'Open & Issue 6-Digit PIN'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverrideTarget(req)}
                      className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Audited Override
                    </button>
                  </div>
                )}

                {errMsg && (
                  <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 flex items-start gap-2 text-xs text-red-800 dark:text-red-300">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errMsg}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Mandatory-Reason Override Modal */}
      {overrideTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleManagerOverride}
            className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Audited Manager Attendance Override
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Recording manual check-in for <strong>{overrideTarget.employeeName}</strong> at{' '}
              <strong>{overrideTarget.workspaceName}</strong>. A mandatory audit reason is written to the immutable
              organization audit ledger.
            </p>
            <textarea
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              minLength={8}
              required
              rows={3}
              placeholder="Mandatory reason (min 8 chars, e.g. Supervisor verified in-person; employee phone screen cracked)..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
              >
                Confirm Audited Override
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Attendance Correction Requests Review Queue (CORE-02) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Pending Attendance Corrections ({pendingCorrections.length})
          </h2>
          <span className="text-xs text-slate-500">Approval writes an immutable correcting event</span>
        </div>
        {pendingCorrections.length === 0 ? (
          <p className="text-xs text-slate-500">No pending missed-punch or attendance correction requests.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 space-y-3">
            {pendingCorrections.map((ev) => {
              const emp = members.find((m) => m.id === ev.employeeId);
              const ws = workspaces.find((w) => w.id === ev.workspaceId);
              const note = correctionNotes[ev.id] || '';
              return (
                <div key={ev.id} className="pt-3 first:pt-0 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-slate-900 dark:text-white">{emp?.displayName || ev.employeeId}</strong>
                      {' · '}
                      <span className="text-slate-500">{ws?.name || ev.workspaceId}</span>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">Reason: {ev.reason || 'No reason'}</p>
                    </div>
                    <span className="font-mono text-slate-500">
                      {new Date(ev.serverTimestampIso).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={note}
                      onChange={(e) => setCorrectionNotes((prev) => ({ ...prev, [ev.id]: e.target.value }))}
                      placeholder="Supervisor review note (min 3 chars)..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await reviewAttendanceCorrection({
                          correctionEventId: ev.id,
                          decision: 'approved',
                          reviewerNote: note || 'Approved by supervisor',
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      Approve Correction
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await reviewAttendanceCorrection({
                          correctionEventId: ev.id,
                          decision: 'rejected',
                          reviewerNote: note || 'Rejected by supervisor',
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-400 font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Manual Attendance Override (CORE-02) */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const targetEmp = manualEmpId || members.find((m) => m.status === 'active')?.id || '';
          const targetWs = manualWsId || workspaces[0]?.id || '';
          if (!targetEmp || !targetWs || !manualReason.trim()) return;
          const res = await manualAttendanceOverride({
            employeeId: targetEmp,
            workspaceId: targetWs,
            action: manualAction,
            reason: manualReason,
          });
          if (res.ok) setManualReason('');
        }}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Manual Supervisor Attendance Override
          </h2>
          <span className="text-xs text-slate-500">
            Active sessions: {attendanceSessions.filter((s) => s.status !== 'checked_out').length}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <select
            value={manualEmpId}
            onChange={(e) => setManualEmpId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="">Select staff member...</option>
            {members
              .filter((m) => m.status === 'active')
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName} ({m.title})
                </option>
              ))}
          </select>
          <select
            value={manualWsId}
            onChange={(e) => setManualWsId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="">Select workspace...</option>
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>
          <select
            value={manualAction}
            onChange={(e) => setManualAction(e.target.value as 'clock_in' | 'clock_out')}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="clock_in">Manual Clock-In</option>
            <option value="clock_out">Manual Clock-Out</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            value={manualReason}
            onChange={(e) => setManualReason(e.target.value)}
            required
            minLength={4}
            placeholder="Mandatory audit reason (e.g. Supervisor verified on-site; device battery dead)..."
            className="flex-1 min-w-[240px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
          >
            Record Audited Override
          </button>
        </div>
      </form>

      {/* Recent Processed Challenges */}
      {recentClosed.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <UserCheck className="w-4 h-4 text-teal-600" />
            Recent Processed Challenges
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {recentClosed.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{c.employeeName}</span>
                  {' · '}
                  <span className="text-slate-600 dark:text-slate-400">{c.workspaceName}</span>
                  {' · '}
                  <span className="font-mono text-slate-500">{c.id}</span>
                </div>
                <span
                  className={`font-semibold capitalize ${
                    c.status === 'verified'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
