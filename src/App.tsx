import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Users,
  MapPin,
  BarChart3,
  Drama,
  LayoutDashboard,
  KeyRound,
  CalendarClock,
  ClipboardList,
  MessageSquare,
  Compass,
  Sparkles,
  LogOut,
  Sun,
  Moon,
  Command as CommandIcon,
  Plus,
  Layers,
  X,
  AlertCircle,
  Loader2,
  WifiOff,
} from 'lucide-react';
import { CrewOSProvider, useCrewOS } from './context/CrewOSContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthPortal } from './components/AuthPortal';
import { OrgOnboardingStudio } from './components/OrgOnboardingStudio';
import { DepartmentSessionGate } from './components/DepartmentSessionGate';
import { AdminControlPanel, type AdminSection } from './components/AdminControlPanel';
import { PlayTheRoleStudio } from './components/PlayTheRoleStudio';
import { ManagerOverviewPanel } from './components/ManagerOverviewPanel';
import { ManagerKeyInboxPanel } from './components/ManagerKeyInboxPanel';
import { AttendancePanel } from './components/AttendancePanel';
import { LeavePanel } from './components/LeavePanel';
import { ShiftsTasksPanel } from './components/ShiftsTasksPanel';
import { CrewChatPanel } from './components/CrewChatPanel';
import { WorkstationHubPanel } from './components/WorkstationHubPanel';
import { CrewCopilotPanel } from './components/CrewCopilotPanel';
import { CommandPaletteModal } from './components/CommandPaletteModal';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

function CrewOSShell() {
  const {
    user,
    authReady,
    profileReady,
    firestoreConnected,
    loadingOrg,
    orgError,
    darkMode,
    toggleDarkMode,
    userOrgs,
    activeOrgId,
    sessionWorkspaceId,
    activeDepartmentId,
    needsDepartmentSession,
    clearDepartmentSession,
    showOrgOnboarding,
    setShowOrgOnboarding,
    org,
    workspaces,
    departments,
    actingMember,
    isAdmin,
    hasAnyDelegatedPerks,
    hasPerk,
    switchOrganization,
    logout,
    toasts,
    dismissToast,
  } = useCrewOS();

  const [activeTab, setActiveTab] = useState<string>('org');
  const [cmdOpen, setCmdOpen] = useState(false);

  // Cmd/Ctrl+K command palette shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navItems: NavItem[] = useMemo(() => {
    if (!actingMember) return [];

    if (isAdmin) {
      return [
        { id: 'org', label: 'Organization', icon: Building2 },
        { id: 'people', label: 'People & Perks', icon: Users },
        { id: 'workspaces', label: 'Workspaces & GPS', icon: MapPin },
        { id: 'play_role', label: 'Play the Role', icon: Drama },
        { id: 'analytics', label: 'Analytics & Audit', icon: BarChart3 },
      ];
    }

    if (hasAnyDelegatedPerks) {
      const items: NavItem[] = [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        ...(hasPerk('issue_managerkey_pins')
          ? [{ id: 'managerkey', label: 'ManagerKey', icon: KeyRound }]
          : []),
        { id: 'attend', label: 'Attendance', icon: MapPin },
        { id: 'leave', label: 'Leave', icon: CalendarClock },
        { id: 'shifts', label: 'Shifts & Tasks', icon: ClipboardList },
        { id: 'chat', label: 'Crew Chat', icon: MessageSquare },
        { id: 'hub', label: 'Workstation Hub', icon: Compass },
        ...(hasPerk('use_copilot')
          ? [{ id: 'copilot', label: 'Crew Copilot', icon: Sparkles }]
          : []),
        ...(hasPerk('enroll_employees') ||
        hasPerk('remove_employees') ||
        hasPerk('manage_departments') ||
        hasPerk('manage_roles_and_perks')
          ? [{ id: 'people', label: 'People & Perks', icon: Users }]
          : []),
        ...(hasPerk('manage_geofences')
          ? [{ id: 'workspaces', label: 'Geofences', icon: MapPin }]
          : []),
        ...(hasPerk('view_analytics_audit')
          ? [{ id: 'analytics', label: 'Analytics & Audit', icon: BarChart3 }]
          : []),
      ];
      return items;
    }

    // Standard Employee (mobile-first <= 5 primary items)
    return [
      { id: 'attend', label: 'Attendance', icon: MapPin },
      { id: 'leave', label: 'Leave', icon: CalendarClock },
      { id: 'shifts', label: 'Schedule & Tasks', icon: ClipboardList },
      { id: 'chat', label: 'Crew Chat', icon: MessageSquare },
      { id: 'hub', label: 'Workstation', icon: Compass },
    ];
  }, [actingMember, isAdmin, hasAnyDelegatedPerks, hasPerk]);

  // Keep activeTab valid when surface or perks change
  useEffect(() => {
    if (navItems.length === 0) return;
    if (!navItems.some((item) => item.id === activeTab)) {
      setActiveTab(navItems[0].id);
    }
  }, [navItems, activeTab]);

  // 1. Auth & profile loading gate
  if (!authReady || (user && !profileReady)) {
    return (
      <div className="min-h-screen crewos-obsidian-bg flex items-center justify-center p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-center gap-3 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-teal-500" />
          <span>Connecting CrewOS workspace...</span>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated Portal
  if (!user) {
    return <AuthPortal />;
  }

  // 3. Organization Onboarding (new Admin without org, or "+ New Org" flow)
  if (showOrgOnboarding || (userOrgs.length === 0 && !activeOrgId)) {
    return <OrgOnboardingStudio canCancel={userOrgs.length > 0} />;
  }

  // 4. Active Organization Loading / Error Gate
  if (loadingOrg || !org || !actingMember) {
    return (
      <div className="min-h-screen crewos-obsidian-bg flex items-center justify-center p-6 text-slate-900 dark:text-slate-100">
        <div className="crewos-surface rounded-2xl p-6 max-w-md w-full space-y-4 text-center">
          {orgError ? (
            <>
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
              <p className="text-sm font-semibold">{orgError}</p>
              <button
                type="button"
                onClick={logout}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold"
              >
                Sign out &amp; try again
              </button>
            </>
          ) : (
            <div className="flex items-center justify-center gap-3 text-sm font-medium py-4">
              <Loader2 className="w-5 h-5 animate-spin text-teal-500" />
              <span>Loading organization data...</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 5. Department Selection Gate for Delegated Managers
  if (needsDepartmentSession) {
    return <DepartmentSessionGate />;
  }

  const activeWs = workspaces.find((w) => w.id === sessionWorkspaceId) || null;
  const activeDept = departments.find((d) => d.id === activeDepartmentId) || null;

  const renderMainPanel = () => {
    if (isAdmin) {
      if (activeTab === 'play_role') return <PlayTheRoleStudio />;
      const section = (
        ['org', 'people', 'workspaces', 'analytics'].includes(activeTab) ? activeTab : 'org'
      ) as AdminSection;
      return (
        <AdminControlPanel
          section={section}
          onNavigateSection={(next) => setActiveTab(next)}
        />
      );
    }

    switch (activeTab) {
      case 'overview':
        return <ManagerOverviewPanel onNavigate={(tab) => setActiveTab(tab)} />;
      case 'managerkey':
        return <ManagerKeyInboxPanel />;
      case 'attend':
        return <AttendancePanel />;
      case 'leave':
        return <LeavePanel mode={hasPerk('approve_leave') ? 'manager' : 'employee'} />;
      case 'shifts':
        return (
          <ShiftsTasksPanel
            mode={hasPerk('manage_shifts') || hasPerk('manage_tasks') ? 'manager' : 'employee'}
          />
        );
      case 'chat':
        return <CrewChatPanel />;
      case 'hub':
        return <WorkstationHubPanel canEdit={hasPerk('manage_hub')} />;
      case 'copilot':
        return <CrewCopilotPanel />;
      case 'people':
        return <AdminControlPanel section="people" lockedWorkspaceId={sessionWorkspaceId || undefined} />;
      case 'workspaces':
        return (
          <AdminControlPanel
            section="workspaces"
            lockedWorkspaceId={sessionWorkspaceId || undefined}
            onlyGeofences={true}
          />
        );
      case 'analytics':
        return (
          <AdminControlPanel
            section="analytics"
            lockedWorkspaceId={sessionWorkspaceId || undefined}
          />
        );
      default:
        return <AttendancePanel />;
    }
  };

  return (
    <div className="min-h-screen crewos-obsidian-bg text-slate-900 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/80 backdrop-blur">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-teal-500 text-slate-950 flex items-center justify-center font-display font-extrabold text-xs shrink-0">
                CO
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-sm truncate">{org.name}</p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate uppercase">
                  {isAdmin ? 'Admin' : hasAnyDelegatedPerks ? 'Delegated Lead' : 'Crew'}
                </p>
              </div>
            </div>
          </div>

          {isAdmin && userOrgs.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                value={activeOrgId}
                onChange={(e) => void switchOrganization(e.target.value)}
                aria-label="Switch organization"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
              >
                {userOrgs.map((o) => (
                  <option key={o.orgId} value={o.orgId}>
                    {o.name} ({o.role})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowOrgOnboarding(true)}
                title="Create new organization"
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!isAdmin && activeWs && (
            <div className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-[11px] space-y-0.5">
              <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                {activeWs.name}
              </p>
              {activeDept && (
                <button
                  type="button"
                  onClick={clearDepartmentSession}
                  className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-400 hover:underline"
                >
                  <Layers className="w-3 h-3" />
                  {activeDept.name} (switch)
                </button>
              )}
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-teal-500 text-slate-950 shadow-sm shadow-teal-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{actingMember.displayName}</p>
              <p className="text-[11px] text-slate-500 truncate">{actingMember.title}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                title="Command Palette (Cmd+K)"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900"
              >
                <CommandIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleDarkMode}
                title="Toggle theme"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-teal-500 text-slate-950 flex items-center justify-center font-display font-extrabold text-[11px] shrink-0">
            CO
          </div>
          <div className="min-w-0">
            <p className="text-xs font-display font-bold truncate">{org.name}</p>
            <p className="text-[10px] font-mono text-slate-500 truncate">{actingMember.displayName}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle theme"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 md:pb-8">
        {!firestoreConnected && (
          <div className="bg-amber-500/15 border-b border-amber-500/40 px-4 py-2 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Firestore connection is offline or unreachable. Real-time sync will resume when reconnected.</span>
          </div>
        )}
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">{renderMainPanel()}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur flex items-center justify-around px-1 py-1.5 overflow-x-auto">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-semibold min-w-[60px] ${
                active ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Command Palette */}
      <CommandPaletteModal
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onJump={(tab) => setActiveTab(tab)}
      />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 md:bottom-5 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-xl border px-3.5 py-2.5 shadow-lg text-xs font-medium flex items-center justify-between gap-2 backdrop-blur ${
                t.tone === 'error'
                  ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
                  : t.tone === 'warning'
                    ? 'border-amber-500/40 bg-amber-950/90 text-amber-100'
                    : t.tone === 'success'
                      ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
                      : 'border-slate-700 bg-slate-900/95 text-slate-100'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-70 hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CrewOSProvider>
        <CrewOSShell />
      </CrewOSProvider>
    </ErrorBoundary>
  );
}
