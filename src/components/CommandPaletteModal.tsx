import { useEffect } from 'react';
import { Command } from 'cmdk';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Building2,
  Users,
  MapPin,
  KeyRound,
  CalendarClock,
  ClipboardList,
  MessageSquare,
  Compass,
  Sparkles,
  BarChart3,
  Sun,
  Moon,
  PlusCircle,
  LayoutDashboard,
  Drama,
  Hash,
} from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onJump: (tab: string) => void;
}

export function CommandPaletteModal({ open, onClose, onJump }: CommandPaletteModalProps) {
  const {
    isAdmin,
    hasAnyDelegatedPerks,
    hasPerk,
    userOrgs,
    activeOrgId,
    switchOrganization,
    setShowOrgOnboarding,
    workspaces,
    members,
    darkMode,
    toggleDarkMode,
  } = useCrewOS();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const canManagePeople =
    hasPerk('enroll_employees') ||
    hasPerk('manage_departments') ||
    hasPerk('manage_roles_and_perks') ||
    hasPerk('remove_employees');

  const runAndClose = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1121] shadow-2xl overflow-hidden"
          >
            <Command label="CrewOS Command Palette" className="w-full">
              <div className="flex items-center gap-3 px-4 border-b border-slate-200 dark:border-slate-800">
                <Search className="w-4 h-4 text-teal-500 shrink-0" />
                <Command.Input
                  autoFocus
                  placeholder="Jump to workspace, 8-digit ID, people, or tool..."
                  className="w-full py-3.5 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
                <span className="text-[11px] font-mono text-slate-400 shrink-0">ESC</span>
              </div>

              <Command.List className="max-h-[360px] overflow-y-auto p-2 space-y-2">
                <Command.Empty className="py-8 text-center text-xs text-slate-500">
                  No matching commands or records.
                </Command.Empty>

                <Command.Group
                  heading="Quick Navigation"
                  className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2 py-1"
                >
                  {isAdmin && (
                    <>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('org'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15 aria-selected:text-teal-700 dark:aria-selected:text-teal-300"
                      >
                        <Building2 className="w-4 h-4 text-teal-500" />
                        Organization Governance &amp; Policy
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('people'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15 aria-selected:text-teal-700 dark:aria-selected:text-teal-300"
                      >
                        <Users className="w-4 h-4 text-sky-500" />
                        People, Dynamic Departments, Employee Enrollment &amp; Perks
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('workspaces'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15 aria-selected:text-teal-700 dark:aria-selected:text-teal-300"
                      >
                        <MapPin className="w-4 h-4 text-teal-500" />
                        Workspaces, 8-Digit IDs &amp; Geofences
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('play-role'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15 aria-selected:text-teal-700 dark:aria-selected:text-teal-300"
                      >
                        <Drama className="w-4 h-4 text-amber-500" />
                        Play the Role (Single &amp; Multi-Workspace Operations)
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('analytics'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15 aria-selected:text-teal-700 dark:aria-selected:text-teal-300"
                      >
                        <BarChart3 className="w-4 h-4 text-emerald-500" />
                        Analytics Charts, CSV Export &amp; Audit Log
                      </Command.Item>
                    </>
                  )}

                  {!isAdmin && hasAnyDelegatedPerks && (
                    <>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('overview'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <LayoutDashboard className="w-4 h-4 text-teal-500" />
                        Department Overview
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('attend'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <MapPin className="w-4 h-4 text-teal-500" />
                        My Attendance &amp; Geofence Check-In
                      </Command.Item>
                      {canManagePeople && (
                        <Command.Item
                          onSelect={() => runAndClose(() => onJump('people'))}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                        >
                          <Users className="w-4 h-4 text-sky-500" />
                          People, Departments &amp; Perks
                        </Command.Item>
                      )}
                      {hasPerk('issue_managerkey_pins') && (
                        <Command.Item
                          onSelect={() => runAndClose(() => onJump('managerkey'))}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                        >
                          <KeyRound className="w-4 h-4 text-amber-500" />
                          ManagerKey 6-Digit PIN Inbox
                        </Command.Item>
                      )}
                      {hasPerk('approve_leave') && (
                        <Command.Item
                          onSelect={() => runAndClose(() => onJump('leave'))}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                        >
                          <CalendarClock className="w-4 h-4 text-sky-500" />
                          Leave Approval Queue
                        </Command.Item>
                      )}
                      {(hasPerk('manage_shifts') || hasPerk('manage_tasks')) && (
                        <Command.Item
                          onSelect={() => runAndClose(() => onJump('shifts'))}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                        >
                          <ClipboardList className="w-4 h-4 text-teal-500" />
                          Shifts &amp; Task Checklists
                        </Command.Item>
                      )}
                      {hasPerk('use_copilot') && (
                        <Command.Item
                          onSelect={() => runAndClose(() => onJump('copilot'))}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                        >
                          <Sparkles className="w-4 h-4 text-amber-500" />
                          Crew Copilot AI Shift Brief
                        </Command.Item>
                      )}
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('chat'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <MessageSquare className="w-4 h-4 text-sky-500" />
                        Crew Communication Channels
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('hub'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <Compass className="w-4 h-4 text-teal-500" />
                        Workstation Hub &amp; SOP Resources
                      </Command.Item>
                    </>
                  )}

                  {!isAdmin && !hasAnyDelegatedPerks && (
                    <>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('attend'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <MapPin className="w-4 h-4 text-teal-500" />
                        Attendance &amp; Geofence Check-In
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('schedule'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <ClipboardList className="w-4 h-4 text-teal-500" />
                        My Shifts &amp; Tasks
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('leave'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <CalendarClock className="w-4 h-4 text-sky-500" />
                        Leave Requests &amp; Balances
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('chat'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <MessageSquare className="w-4 h-4 text-sky-500" />
                        Crew Communication
                      </Command.Item>
                      <Command.Item
                        onSelect={() => runAndClose(() => onJump('hub'))}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <Compass className="w-4 h-4 text-teal-500" />
                        Workstation Hub
                      </Command.Item>
                    </>
                  )}
                </Command.Group>

                {workspaces.length > 0 && isAdmin && (
                  <Command.Group
                    heading="Workspaces & 8-Digit IDs"
                    className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2 py-1"
                  >
                    {workspaces.map((ws) => (
                      <Command.Item
                        key={ws.id}
                        value={`${ws.name} ${ws.code} ${ws.workspaceCode8 || ''}`}
                        onSelect={() => runAndClose(() => onJump('workspaces'))}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-300 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <span className="font-semibold">{ws.name}</span>
                        <span className="font-mono text-teal-600 dark:text-teal-400 inline-flex items-center gap-1 tabular-nums">
                          <Hash className="w-3 h-3" />
                          {ws.workspaceCode8 || ws.code}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {members.length > 0 && isAdmin && (
                  <Command.Group
                    heading="Directory People"
                    className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2 py-1"
                  >
                    {members.slice(0, 8).map((m) => (
                      <Command.Item
                        key={m.id}
                        onSelect={() => runAndClose(() => onJump('people'))}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-300 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <span className="font-semibold">{m.displayName}</span>
                        <span className="text-slate-400 capitalize">
                          {m.role} · {m.title}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                <Command.Group
                  heading="System"
                  className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2 py-1"
                >
                  {isAdmin &&
                    userOrgs.map((o) => (
                      <Command.Item
                        key={o.orgId}
                        onSelect={() => runAndClose(() => switchOrganization(o.orgId))}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-300 cursor-pointer aria-selected:bg-teal-500/15"
                      >
                        <span className="inline-flex items-center gap-2 font-semibold">
                          <Building2 className="w-3.5 h-3.5 text-teal-500" />
                          {o.name}
                        </span>
                        <span className="text-slate-400 capitalize">
                          {o.orgId === activeOrgId ? 'Active · ' : ''}
                          {o.role}
                        </span>
                      </Command.Item>
                    ))}
                  {isAdmin && (
                    <Command.Item
                      onSelect={() => runAndClose(() => setShowOrgOnboarding(true))}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                    >
                      <PlusCircle className="w-4 h-4 text-teal-500" />
                      Create New Organization
                    </Command.Item>
                  )}
                  <Command.Item
                    onSelect={() => runAndClose(toggleDarkMode)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-slate-200 cursor-pointer aria-selected:bg-teal-500/15"
                  >
                    {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-sky-500" />}
                    Switch to {darkMode ? 'Light' : 'Obsidian Dark'} Theme
                  </Command.Item>
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
