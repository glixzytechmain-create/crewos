import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckSquare, Plus, CheckCircle2, RotateCcw, AlertCircle } from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { getTodayIso } from '../lib/dates';
import type { Task } from '../types/crewos';

export function ShiftsTasksPanel({ mode }: { mode: 'employee' | 'manager' }) {
  const {
    actingMember,
    members,
    teams,
    workspaces,
    shifts,
    tasks,
    createShift,
    updateShiftStatus,
    createTask,
    updateTaskProgress,
  } = useCrewOS();

  const today = getTodayIso();
  const [subTab, setSubTab] = useState<'shifts' | 'tasks'>('shifts');

  // Shift form state (Manager)
  const [shiftTitle, setShiftTitle] = useState('');
  const [shiftWsId, setShiftWsId] = useState(workspaces[0]?.id || '');
  const [shiftTeamId, setShiftTeamId] = useState(teams[0]?.id || '');
  const [shiftMemberId, setShiftMemberId] = useState('');
  const [shiftDate, setShiftDate] = useState(today);
  const [shiftStart, setShiftStart] = useState('09:00');
  const [shiftEnd, setShiftEnd] = useState('17:00');
  const [shiftBreak, setShiftBreak] = useState(30);
  const [shiftError, setShiftError] = useState<string | null>(null);

  // Task form state (Manager)
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState<Task['priority']>('medium');
  const [taskWsId, setTaskWsId] = useState(workspaces[0]?.id || '');
  const [taskAssigneeId, setTaskAssigneeId] = useState(
    members.find((m) => m.role === 'employee')?.id || members[0]?.id || ''
  );
  const [taskDue, setTaskDue] = useState(today);
  const [taskChecklistRaw, setTaskChecklistRaw] = useState('Verify equipment ready\nLog opening inspection');
  const [reworkNote, setReworkNote] = useState<Record<string, string>>({});

  const visibleShifts = useMemo(() => {
    const sorted = [...shifts].sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
    if (mode === 'employee' && actingMember) {
      return sorted.filter((s) => s.assignedMemberId === actingMember.id && s.status === 'published');
    }
    return sorted;
  }, [shifts, mode, actingMember]);

  const visibleTasks = useMemo(() => {
    const sorted = [...tasks].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    if (mode === 'employee' && actingMember) {
      return sorted.filter((t) => t.assigneeMemberId === actingMember.id);
    }
    return sorted;
  }, [tasks, mode, actingMember]);

  if (!actingMember) return null;

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setShiftError(null);
    const res = await createShift({
      title: shiftTitle,
      workspaceId: shiftWsId,
      teamId: shiftTeamId,
      assignedMemberId: shiftMemberId,
      date: shiftDate,
      startTime: shiftStart,
      endTime: shiftEnd,
      breakMinutes: shiftBreak,
      status: 'published',
    });
    if (!res.ok) {
      setShiftError(res.error || 'Unable to publish shift.');
    } else {
      setShiftTitle('');
      setShiftMemberId('');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await createTask({
      title: taskTitle,
      description: taskDesc,
      priority: taskPriority,
      workspaceId: taskWsId,
      assigneeMemberId: taskAssigneeId,
      dueDate: taskDue,
      checklistLabels: taskChecklistRaw.split('\n'),
    });
    setTaskTitle('');
    setTaskDesc('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Validated Rosters &amp; Verified Shift Checklists
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            {mode === 'manager' ? 'Shifts & Daily Operations' : 'My Schedule & Tasks'}
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 self-start">
          <button
            type="button"
            onClick={() => setSubTab('shifts')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'shifts'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Shifts ({visibleShifts.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('tasks')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'tasks'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Tasks ({visibleTasks.length})
          </button>
        </div>
      </div>

      {/* SHIFTS VIEW */}
      {subTab === 'shifts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {mode === 'manager' && (
            <form
              onSubmit={handleCreateShift}
              className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Plus className="w-4 h-4 text-teal-600" />
                Publish New Shift
              </div>

              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Shift Title</label>
                <input
                  type="text"
                  required
                  value={shiftTitle}
                  onChange={(e) => setShiftTitle(e.target.value)}
                  placeholder="e.g. Afternoon Studio Lead"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs text-slate-600 dark:text-slate-400">Workspace</label>
                  <select
                    value={shiftWsId}
                    onChange={(e) => setShiftWsId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                  >
                    {workspaces.map((w) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-600 dark:text-slate-400">Team</label>
                  <select
                    value={shiftTeamId}
                    onChange={(e) => setShiftTeamId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Assign Crew Member (validated for leave &amp; overlap)</label>
                <select
                  value={shiftMemberId}
                  onChange={(e) => setShiftMemberId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value="">Unassigned Open Shift</option>
                  {members
                    .filter((m) => m.status === 'active')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName} ({m.workspaceIds.join(', ')})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs text-slate-600 dark:text-slate-400">Date</label>
                  <input
                    type="date"
                    value={shiftDate}
                    onChange={(e) => setShiftDate(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-600 dark:text-slate-400">Start</label>
                  <input
                    type="time"
                    value={shiftStart}
                    onChange={(e) => setShiftStart(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-600 dark:text-slate-400">End</label>
                  <input
                    type="time"
                    value={shiftEnd}
                    onChange={(e) => setShiftEnd(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Break Policy (minutes)</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={shiftBreak}
                  onChange={(e) => setShiftBreak(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                />
              </div>

              {shiftError && (
                <div className="flex items-start gap-2 text-xs text-red-700 dark:text-red-400" role="alert">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{shiftError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[42px] rounded-lg bg-[#0B132B] dark:bg-teal-600 text-white text-xs font-semibold hover:opacity-90"
              >
                Publish Shift &amp; Notify Crew
              </button>
            </form>
          )}

          <div className={mode === 'manager' ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {mode === 'manager' ? 'Published & Draft Schedule' : 'My Upcoming Published Shifts'}
                </h2>
                <span className="text-xs font-mono text-slate-500">America/New_York</span>
              </div>

              {visibleShifts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No shifts scheduled yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleShifts.map((sh) => {
                    const ws = workspaces.find((w) => w.id === sh.workspaceId);
                    const assignee = members.find((m) => m.id === sh.assignedMemberId);
                    return (
                      <div key={sh.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            {sh.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono text-slate-700 dark:text-slate-300">{sh.date}</span>
                            {' · '}
                            <span className="font-mono">{sh.startTime}–{sh.endTime}</span>
                            {' · '}
                            {ws?.name || sh.workspaceId}
                            {' · '}
                            Break {sh.breakMinutes}m
                          </div>
                        </div>

                        <div className="flex items-center gap-3 text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {assignee ? assignee.displayName : 'Unassigned'}
                          </span>
                          <span
                            className={`font-semibold capitalize ${
                              sh.status === 'published'
                                ? 'text-teal-700 dark:text-teal-400'
                                : sh.status === 'cancelled'
                                  ? 'text-red-600'
                                  : 'text-slate-500'
                            }`}
                          >
                            {sh.status}
                          </span>
                          {mode === 'manager' && sh.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => updateShiftStatus(sh.id, 'cancelled')}
                              className="text-slate-400 hover:text-red-600 underline"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TASKS & CHECKLISTS VIEW */}
      {subTab === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {mode === 'manager' && (
            <form
              onSubmit={handleCreateTask}
              className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Plus className="w-4 h-4 text-teal-600" />
                Assign Task / Checklist
              </div>
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Task title (e.g. Closing Register Audit)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                placeholder="Operational instructions..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={taskWsId}
                  onChange={(e) => setTaskWsId(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as Task['priority'])}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={taskAssigneeId}
                  onChange={(e) => setTaskAssigneeId(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  {members
                    .filter((m) => m.status === 'active')
                    .map((m) => (
                      <option key={m.id} value={m.id}>{m.displayName}</option>
                    ))}
                </select>
                <input
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-500">Checklist Steps (one per line)</label>
                <textarea
                  rows={3}
                  value={taskChecklistRaw}
                  onChange={(e) => setTaskChecklistRaw(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-lg bg-[#0B132B] dark:bg-teal-600 text-white text-xs font-semibold hover:opacity-90"
              >
                Create &amp; Assign Task
              </button>
            </form>
          )}

          <div className={`${mode === 'manager' ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
            {visibleTasks.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
                No tasks assigned in this scope.
              </div>
            ) : (
              visibleTasks.map((task) => {
                const ws = workspaces.find((w) => w.id === task.workspaceId);
                const assignee = members.find((m) => m.id === task.assigneeMemberId);
                const isOverdue = task.dueDate < today && task.status !== 'verified';
                const doneCount = task.checklistItems.filter((c) => c.done).length;

                return (
                  <div
                    key={task.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">{task.title}</h3>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {ws?.name || task.workspaceId} · Assignee: {assignee?.displayName || task.assigneeMemberId}
                          {' · '}
                          <span className={`font-mono ${isOverdue ? 'text-red-600 font-semibold' : ''}`}>
                            Due {task.dueDate}{isOverdue ? ' (Overdue)' : ''}
                          </span>
                          {' · '}
                          <span className="capitalize font-semibold">{task.priority}</span>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold capitalize ${
                          task.status === 'verified'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : task.status === 'rework'
                              ? 'text-red-700 dark:text-red-400'
                              : task.status === 'submitted'
                                ? 'text-teal-700 dark:text-teal-400'
                                : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {task.status.replace('_', ' ')}
                      </span>
                    </div>

                    {task.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">{task.description}</p>
                    )}

                    {/* Interactive Operational Checklist */}
                    {task.checklistItems.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[11px] font-mono text-slate-500">
                          Checklist progress: {doneCount}/{task.checklistItems.length}
                        </div>
                        {task.checklistItems.map((item) => (
                          <label
                            key={item.id}
                            className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer py-1"
                          >
                            <input
                              type="checkbox"
                              checked={item.done}
                              disabled={task.status === 'verified'}
                              onChange={() => {
                                const next = task.checklistItems.map((ci) =>
                                  ci.id === item.id ? { ...ci, done: !ci.done } : ci
                                );
                                updateTaskProgress(
                                  task.id,
                                  task.status === 'open' ? 'in_progress' : task.status,
                                  next
                                );
                              }}
                              className="rounded border-slate-300 text-teal-600 w-4 h-4"
                            />
                            <span className={item.done ? 'line-through text-slate-400' : ''}>{item.label}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {task.verificationComment && (
                      <div className="text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300">
                        Manager feedback: {task.verificationComment}
                      </div>
                    )}

                    {/* Employee vs Manager Lifecycle Actions */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
                      {task.status !== 'verified' && task.status !== 'submitted' && (
                        <button
                          type="button"
                          onClick={() => updateTaskProgress(task.id, 'submitted', task.checklistItems)}
                          className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                        >
                          Submit for Manager Verification
                        </button>
                      )}

                      {mode === 'manager' && task.status !== 'verified' && (
                        <>
                          <input
                            type="text"
                            value={reworkNote[task.id] || ''}
                            onChange={(e) => setReworkNote((p) => ({ ...p, [task.id]: e.target.value }))}
                            placeholder="Verification or rework note..."
                            className="flex-1 min-w-[180px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateTaskProgress(
                                task.id,
                                'verified',
                                task.checklistItems,
                                reworkNote[task.id] || 'Verified complete.'
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTaskProgress(
                                task.id,
                                'rework',
                                task.checklistItems,
                                reworkNote[task.id] || 'Please review checklist items and resubmit.'
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Request Rework
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
