import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  KeyRound,
  CalendarClock,
  CheckCircle2,
  Clock,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Users,
  ClipboardList,
} from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { getTodayIso } from '../lib/dates';

export type ManagerTab = 'overview' | 'managerkey' | 'leave' | 'shifts' | 'chat' | 'hub' | 'copilot';

export function ManagerOverviewPanel({ onNavigate }: { onNavigate: (tab: ManagerTab) => void }) {
  const {
    actingMember,
    isAdmin,
    hasPerk,
    members,
    workspaces,
    departments,
    teams,
    shifts,
    attendanceSessions,
    managerKeyRequests,
    leaveRequests,
    tasks,
    playRoleWorkspaceId,
    sessionWorkspaceId,
    activeDepartmentId,
  } = useCrewOS();

  const [wsFilter, setWsFilter] = useState<string>(
    isAdmin ? playRoleWorkspaceId || 'all' : sessionWorkspaceId || 'all'
  );
  const [deptFilter, setDeptFilter] = useState<string>(!isAdmin && activeDepartmentId ? activeDepartmentId : 'all');
  const [teamFilter, setTeamFilter] = useState<string>('all');

  React.useEffect(() => {
    if (isAdmin) {
      setWsFilter(playRoleWorkspaceId || 'all');
    } else if (sessionWorkspaceId) {
      setWsFilter(sessionWorkspaceId);
    }
  }, [isAdmin, playRoleWorkspaceId, sessionWorkspaceId]);

  React.useEffect(() => {
    if (!isAdmin && activeDepartmentId) {
      setDeptFilter(activeDepartmentId);
    }
  }, [isAdmin, activeDepartmentId]);

  const todayIso = getTodayIso();
  const isOrgWide = isAdmin;

  const scopedMembers = useMemo(() => {
    return members.filter((m) => {
      if (m.status !== 'active') return false;
      if (!isOrgWide && actingMember) {
        const isReport = m.managerIds.includes(actingMember.id) || m.primaryManagerId === actingMember.id;
        const sharesWs = m.workspaceIds.some((w) => actingMember.workspaceIds.includes(w));
        if (!isReport && !sharesWs && m.id !== actingMember.id) return false;
      }
      if (wsFilter !== 'all' && !m.workspaceIds.includes(wsFilter)) return false;
      if (deptFilter !== 'all' && !(m.departmentIds || []).includes(deptFilter)) return false;
      if (teamFilter !== 'all' && !m.teamIds.includes(teamFilter)) return false;
      return true;
    });
  }, [members, isOrgWide, actingMember, wsFilter, deptFilter, teamFilter]);

  const scopedMemberIds = useMemo(() => new Set(scopedMembers.map((m) => m.id)), [scopedMembers]);

  const todayShifts = useMemo(
    () =>
      shifts.filter(
        (s) =>
          s.date === todayIso &&
          s.status === 'published' &&
          (!s.assignedMemberId || scopedMemberIds.has(s.assignedMemberId)) &&
          (wsFilter === 'all' || s.workspaceId === wsFilter)
      ),
    [shifts, todayIso, scopedMemberIds, wsFilter]
  );

  const activeSessions = useMemo(
    () =>
      attendanceSessions.filter(
        (s) =>
          (s.status === 'checked_in' || s.status === 'on_break') &&
          scopedMemberIds.has(s.employeeId) &&
          (wsFilter === 'all' || s.workspaceId === wsFilter)
      ),
    [attendanceSessions, scopedMemberIds, wsFilter]
  );

  const approvedLeaveToday = useMemo(
    () =>
      leaveRequests.filter(
        (l) =>
          l.status === 'approved' &&
          scopedMemberIds.has(l.employeeId) &&
          l.startDate <= todayIso &&
          l.endDate >= todayIso
      ),
    [leaveRequests, scopedMemberIds, todayIso]
  );

  const checkedInSet = useMemo(() => new Set(activeSessions.map((s) => s.employeeId)), [activeSessions]);
  const onLeaveSet = useMemo(() => new Set(approvedLeaveToday.map((l) => l.employeeId)), [approvedLeaveToday]);

  const missingOrLateShifts = useMemo(
    () =>
      todayShifts.filter(
        (s) => s.assignedMemberId && !checkedInSet.has(s.assignedMemberId) && !onLeaveSet.has(s.assignedMemberId)
      ),
    [todayShifts, checkedInSet, onLeaveSet]
  );

  const openTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status !== 'verified' &&
          scopedMemberIds.has(t.assigneeMemberId) &&
          (wsFilter === 'all' || t.workspaceId === wsFilter)
      ),
    [tasks, scopedMemberIds, wsFilter]
  );

  const pendingPins = useMemo(
    () =>
      managerKeyRequests.filter(
        (r) =>
          (r.status === 'pending' || r.status === 'pin_issued') &&
          (isOrgWide ||
            !actingMember ||
            r.primaryManagerId === actingMember.id ||
            r.backupManagerIds.includes(actingMember.id))
      ),
    [managerKeyRequests, isOrgWide, actingMember]
  );

  const pendingLeaves = useMemo(
    () =>
      leaveRequests.filter(
        (l) =>
          l.status === 'pending' &&
          (isOrgWide || !actingMember || l.approverMemberId === actingMember.id)
      ),
    [leaveRequests, isOrgWide, actingMember]
  );

  const kpis = [
    { label: 'Scheduled Today', value: todayShifts.length, tone: 'text-slate-950 dark:text-white' },
    { label: 'Verified Checked In', value: activeSessions.length, tone: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Approved Leave', value: approvedLeaveToday.length, tone: 'text-sky-600 dark:text-sky-400' },
    {
      label: 'Missing / Late',
      value: missingOrLateShifts.length,
      tone: missingOrLateShifts.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-950 dark:text-white',
    },
    { label: 'Open Tasks', value: openTasks.length, tone: 'text-slate-950 dark:text-white' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
            Live Operations · {todayIso}
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-950 dark:text-white mt-1">
            Manager Command Center
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <select
              value={wsFilter}
              onChange={(e) => setWsFilter(e.target.value)}
              className="px-3 py-2 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 text-xs font-medium"
            >
              <option value="all">All Workspaces</option>
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          )}
          {departments.length > 0 && (
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 text-xs font-medium"
            >
              <option value="all">All Departments</option>
              {departments
                .filter((d) => wsFilter === 'all' || d.workspaceId === wsFilter)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    Dept: {d.name}
                  </option>
                ))}
            </select>
          )}
          {teams.length > 0 && (
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="px-3 py-2 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 text-xs font-medium"
            >
              <option value="all">All Teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          {(isAdmin || hasPerk('use_copilot')) && (
            <button
              type="button"
              onClick={() => onNavigate('copilot')}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold shadow-md shadow-teal-500/15"
            >
              <Sparkles className="w-4 h-4" />
              AI Shift Brief
            </button>
          )}
        </div>
      </div>

      {/* Staggered Bento KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: idx * 0.04 }}
            className={`crewos-surface rounded-2xl p-5 ${idx === 4 ? 'col-span-2 lg:col-span-1' : ''}`}
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
            <p className={`text-3xl font-display font-bold tabular-nums mt-1.5 ${kpi.tone}`}>
              {kpi.value}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Priority Action Queues */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('managerkey')}
          className="text-left crewos-surface rounded-2xl p-5 hover:border-teal-500/60 transition-colors flex items-center justify-between gap-4 group"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-display font-bold text-slate-950 dark:text-white">
                ManagerKey Verification Inbox
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {pendingPins.length > 0
                  ? `${pendingPins.length} live request${pendingPins.length === 1 ? '' : 's'} awaiting your 6-digit PIN`
                  : 'No active check-in PIN challenges right now'}
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('leave')}
          className="text-left crewos-surface rounded-2xl p-5 hover:border-sky-500/60 transition-colors flex items-center justify-between gap-4 group"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-display font-bold text-slate-950 dark:text-white">
                Leave Approval Queue
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {pendingLeaves.length > 0
                  ? `${pendingLeaves.length} pending request${pendingLeaves.length === 1 ? '' : 's'} with coverage check`
                  : 'All leave requests reviewed'}
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
        </button>
      </div>

      {/* Live Roster Table */}
      <div className="crewos-surface rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-950 dark:text-white">
            <Users className="w-4 h-4 text-teal-500" />
            Live Crew Roster ({scopedMembers.length})
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shifts')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
          >
            <ClipboardList className="w-3.5 h-3.5" /> Manage Shifts & Tasks
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/60">
                <th className="py-3 px-5 font-semibold">Crew Member</th>
                <th className="py-3 px-4 font-semibold">Today&apos;s Shift</th>
                <th className="py-3 px-4 font-semibold">Attendance State</th>
                <th className="py-3 px-4 font-semibold">Verification</th>
                <th className="py-3 px-5 font-semibold text-right">Open Tasks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {scopedMembers.map((m) => {
                const shift = todayShifts.find((s) => s.assignedMemberId === m.id);
                const session = activeSessions.find((s) => s.employeeId === m.id);
                const onLeave = onLeaveSet.has(m.id);
                const memberOpenTasks = openTasks.filter((t) => t.assigneeMemberId === m.id).length;
                const ws = workspaces.find((w) => w.id === (session?.workspaceId || shift?.workspaceId || m.workspaceIds[0]));

                return (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{m.displayName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {m.title} · {ws?.code || 'No workspace yet'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {shift ? `${shift.startTime}–${shift.endTime}` : 'Off schedule'}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {session ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {session.status === 'on_break' ? 'On Break' : 'Checked In'}
                        </span>
                      ) : onLeave ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-sky-600 dark:text-sky-400">
                          <CalendarClock className="w-3.5 h-3.5" />
                          Approved Leave
                        </span>
                      ) : shift ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Missing / Late
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-slate-400">
                          <Clock className="w-3.5 h-3.5" />
                          Off Duty
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                      {session
                        ? `${session.verificationMethod === 'managerkey_pin' ? 'ManagerKey PIN' : 'Audited Override'}${
                            typeof session.distanceMeters === 'number' ? ` · ${Math.round(session.distanceMeters)}m` : ''
                          }`
                        : '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                      {memberOpenTasks}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
