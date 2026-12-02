import { motion } from 'motion/react';
import { Building2, Layers, ArrowRight, LogOut, ShieldCheck, Hash } from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { MEMBER_PERMISSION_CATALOG } from '../types/crewos';

export function DepartmentSessionGate() {
  const {
    org,
    actingMember,
    workspaces,
    departments,
    sessionWorkspaceId,
    selectDepartmentSession,
    logout,
  } = useCrewOS();

  if (!actingMember || !org) return null;

  const activeWs =
    workspaces.find((w) => w.id === sessionWorkspaceId) ||
    workspaces.find((w) => actingMember.workspaceIds.includes(w.id)) ||
    null;

  const assignedDepartments = departments.filter(
    (d) => actingMember.departmentIds.includes(d.id) && (!activeWs || d.workspaceId === activeWs.id)
  );

  const grantedPerkLabels = actingMember.permissions
    .map((key) => MEMBER_PERMISSION_CATALOG.find((p) => p.key === key)?.label || key)
    .slice(0, 6);

  return (
    <div className="min-h-screen crewos-obsidian-bg text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-5xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-500 text-slate-950 flex items-center justify-center font-display font-extrabold text-sm">
            CO
          </div>
          <div>
            <p className="font-display font-bold text-sm leading-tight">{org.name}</p>
            {activeWs && (
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {activeWs.name} · ID {activeWs.workspaceCode8 || activeWs.code}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-800 text-xs font-semibold hover:bg-slate-200/50 dark:hover:bg-slate-900"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-10 flex flex-col justify-center space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-2"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
            Department-Scoped Session Login
          </p>
          <h1 className="text-3xl font-display font-extrabold tracking-tight text-slate-950 dark:text-white">
            Select your assigned department, {actingMember.displayName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Managers operate inside one assigned department per session. Choose the department you are supervising right now.
          </p>
        </motion.div>

        {activeWs && (
          <div className="crewos-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-4 h-4 text-teal-500" />
              <span className="font-semibold text-slate-900 dark:text-slate-100">{activeWs.name}</span>
              <span className="font-mono text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <Hash className="w-3 h-3" />
                {activeWs.workspaceCode8 || activeWs.code}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-teal-600 dark:text-teal-400 font-semibold">
              <ShieldCheck className="w-4 h-4" />
              {actingMember.permissions.length} Delegated Perk{actingMember.permissions.length === 1 ? '' : 's'} Active
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {assignedDepartments.map((dept) => (
            <motion.button
              key={dept.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => selectDepartmentSession(dept.id)}
              className="text-left crewos-surface rounded-2xl p-5 hover:border-teal-500/60 transition-colors flex flex-col justify-between gap-4 min-h-[132px]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: dept.accentColor || '#14b8a6' }}
                  />
                  <h2 className="font-display font-bold text-lg text-slate-950 dark:text-white">
                    {dept.name}
                  </h2>
                </div>
                <Layers className="w-4 h-4 text-slate-400 shrink-0" />
              </div>

              {dept.description && (
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{dept.description}</p>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-teal-600 dark:text-teal-400">
                <span>Enter Department Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </motion.button>
          ))}
        </div>

        {grantedPerkLabels.length > 0 && (
          <div className="text-xs text-slate-500 dark:text-slate-400 pt-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Granted Perks: </span>
            {grantedPerkLabels.join(' · ')}
            {actingMember.permissions.length > grantedPerkLabels.length &&
              ` + ${actingMember.permissions.length - grantedPerkLabels.length} more`}
          </div>
        )}
      </main>
    </div>
  );
}
