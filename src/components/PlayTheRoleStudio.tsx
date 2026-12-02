import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  KeyRound,
  MapPin,
  CalendarClock,
  ClipboardList,
  MessageSquare,
  Compass,
  Sparkles,
  Globe,
  Building2,
  Hash,
} from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { ManagerOverviewPanel, type ManagerTab } from './ManagerOverviewPanel';
import { ManagerKeyInboxPanel } from './ManagerKeyInboxPanel';
import { AttendancePanel } from './AttendancePanel';
import { LeavePanel } from './LeavePanel';
import { ShiftsTasksPanel } from './ShiftsTasksPanel';
import { CrewChatPanel } from './CrewChatPanel';
import { WorkstationHubPanel } from './WorkstationHubPanel';
import { CrewCopilotPanel } from './CrewCopilotPanel';

export type PlayRoleTool =
  | 'overview'
  | 'managerkey'
  | 'attend'
  | 'leave'
  | 'shifts'
  | 'chat'
  | 'hub'
  | 'copilot';

export function PlayTheRoleStudio() {
  const {
    workspaces,
    playRoleWorkspaceId,
    setPlayRoleWorkspaceId,
    managerKeyRequests,
    leaveRequests,
  } = useCrewOS();

  const [tool, setTool] = useState<PlayRoleTool>('overview');

  const activeWs =
    playRoleWorkspaceId === 'all'
      ? null
      : workspaces.find((w) => w.id === playRoleWorkspaceId) || null;

  const pendingPins = managerKeyRequests.filter(
    (r) =>
      (r.status === 'pending' || r.status === 'pin_issued') &&
      (playRoleWorkspaceId === 'all' || r.workspaceId === playRoleWorkspaceId)
  ).length;

  const pendingLeaves = leaveRequests.filter((l) => l.status === 'pending').length;

  const tools: Array<{
    id: PlayRoleTool;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'overview', label: 'Command Overview', icon: LayoutDashboard },
    { id: 'managerkey', label: 'ManagerKey PINs', icon: KeyRound, count: pendingPins },
    { id: 'attend', label: 'Attendance & GPS', icon: MapPin },
    { id: 'leave', label: 'Leave Approvals', icon: CalendarClock, count: pendingLeaves },
    { id: 'shifts', label: 'Shifts & Tasks', icon: ClipboardList },
    { id: 'chat', label: 'Crew Chat', icon: MessageSquare },
    { id: 'hub', label: 'Workstation Hub', icon: Compass },
    { id: 'copilot', label: 'Crew Copilot', icon: Sparkles },
  ];

  const handleManagerNav = (next: ManagerTab) => {
    setTool(next as PlayRoleTool);
  };

  return (
    <div className="space-y-6">
      {/* Header + Single-Workspace / Multi-Workspace Scope Control */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
            Admin Operational Command · Play the Role
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-950 dark:text-white mt-1">
            {activeWs ? `${activeWs.name} Operations` : 'Multi-Workspace Operations'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Full access to every Manager, Supervisor, and Crew operational tool—scoped to one specific workspace or across all workspaces simultaneously.
          </p>
        </div>

        {/* Workspace Scope Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPlayRoleWorkspaceId('all')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
              playRoleWorkspaceId === 'all'
                ? 'bg-teal-500 text-slate-950 border-teal-500'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-500/50'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            All Workspaces ({workspaces.length})
          </button>

          {workspaces.length > 0 && (
            <div className="relative flex items-center">
              <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                value={playRoleWorkspaceId}
                onChange={(e) => setPlayRoleWorkspaceId(e.target.value)}
                aria-label="Filter Play the Role by workspace"
                className="pl-8 pr-4 py-2 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <option value="all">Scope: Across All Workspaces</option>
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name} · ID {ws.workspaceCode8 || ws.code}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {activeWs && (
        <div className="crewos-surface rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-slate-950 dark:text-white">{activeWs.name}</span>
            <span className="font-mono text-teal-600 dark:text-teal-400 inline-flex items-center gap-1 font-semibold tabular-nums">
              <Hash className="w-3.5 h-3.5" />
              {activeWs.workspaceCode8 || activeWs.code}
            </span>
          </div>
          <span className="text-slate-500 dark:text-slate-400">{activeWs.address}</span>
        </div>
      )}

      {/* Horizontal Tool Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tools.map((item) => {
          const Icon = item.icon;
          const active = tool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTool(item.id)}
              className={`relative z-10 inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'text-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200 border border-transparent hover:border-slate-200 dark:hover:border-slate-800'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="play-role-tool-pill"
                  transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-teal-500/15 border border-teal-500/40 -z-10"
                />
              )}
              <Icon className={`w-4 h-4 ${active ? 'text-teal-500' : ''}`} />
              <span>{item.label}</span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="font-mono text-[11px] font-bold tabular-nums text-teal-600 dark:text-teal-400">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Role Tool Canvas */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${tool}-${playRoleWorkspaceId}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
        >
          {tool === 'overview' && <ManagerOverviewPanel onNavigate={handleManagerNav} />}
          {tool === 'managerkey' && <ManagerKeyInboxPanel />}
          {tool === 'attend' && <AttendancePanel />}
          {tool === 'leave' && <LeavePanel mode="manager" />}
          {tool === 'shifts' && <ShiftsTasksPanel mode="manager" />}
          {tool === 'chat' && <CrewChatPanel />}
          {tool === 'hub' && <WorkstationHubPanel canEdit={true} />}
          {tool === 'copilot' && <CrewCopilotPanel />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
