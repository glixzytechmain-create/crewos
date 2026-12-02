import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Building2,
  Users,
  MapPin,
  BarChart3,
  ShieldCheck,
  Plus,
  Download,
  Copy,
  Check,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Hash,
  Sparkles,
} from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { GeofenceMapView } from './GeofenceMapView';
import { PeopleDepartmentsStudio } from './PeopleDepartmentsStudio';
import { WorkspaceLocationPicker, type WorkspaceLocationValue } from './WorkspaceLocationPicker';
import type { GeofenceZone } from '../types/crewos';

export type AdminSection = 'org' | 'people' | 'workspaces' | 'analytics';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CHART_COLORS = ['#14b8a6', '#38bdf8', '#f59e0b', '#f43f5e', '#8b5cf6'];

export function AdminControlPanel({
  section,
  onNavigateSection,
  lockedWorkspaceId,
  onlyGeofences = false,
}: {
  section: AdminSection;
  onNavigateSection?: (next: AdminSection) => void;
  lockedWorkspaceId?: string;
  onlyGeofences?: boolean;
}) {
  const {
    org,
    isAdmin,
    members,
    departments,
    teams,
    workspaces,
    attendanceSessions,
    leaveRequests,
    shifts,
    tasks,
    auditLogs,
    updateOrgSettings,
    createTeam,
    createWorkspace,
    ensureWorkspaceCode8,
    updateWorkspaceGeofences,
    pushToast,
  } = useCrewOS();

  // --- ORG SETTINGS & TEAMS STATE ---
  const [orgName, setOrgName] = useState(org?.name || '');
  const [orgTz, setOrgTz] = useState(org?.timezone || 'America/New_York');
  const [orgLocale] = useState(org?.locale || 'en-US');
  const [workingWeek, setWorkingWeek] = useState<string[]>(org?.workingWeek || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [requirePinOnClockOut, setRequirePinOnClockOut] = useState(Boolean(org?.requirePinOnClockOut));
  const [gracePeriodMinutes, setGracePeriodMinutes] = useState<number>(org?.gracePeriodMinutes ?? 10);
  const [roundingPolicy, setRoundingPolicy] = useState<'none' | '5m' | '15m'>(org?.roundingPolicy ?? 'none');
  const [holidays, setHolidays] = useState<Array<{ date: string; name: string }>>(org?.holidays ?? []);
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayName, setNewHolidayName] = useState('');
  const [blackoutDates, setBlackoutDates] = useState<string[]>(org?.blackoutDates ?? []);
  const [newBlackoutDate, setNewBlackoutDate] = useState('');
  const [savingOrg, setSavingOrg] = useState(false);

  const [teamName, setTeamName] = useState('');
  const [teamDept, setTeamDept] = useState('');
  const [teamLead, setTeamLead] = useState('');

  // --- WORKSPACES & MULTI-GEOFENCE STATE ---
  const visibleWorkspaces = useMemo(() => {
    if (lockedWorkspaceId) {
      return workspaces.filter((w) => w.id === lockedWorkspaceId);
    }
    return workspaces;
  }, [workspaces, lockedWorkspaceId]);

  const [selectedWsId, setSelectedWsId] = useState<string>(visibleWorkspaces[0]?.id || '');
  const [newWsName, setNewWsName] = useState('');
  const [newWsCode, setNewWsCode] = useState('');
  const [newWsAddress, setNewWsAddress] = useState('');
  const [newWsLocation, setNewWsLocation] = useState<WorkspaceLocationValue>({
    lat: null,
    lng: null,
    radiusMeters: 100,
  });
  const [newWsLocationLabel, setNewWsLocationLabel] = useState('');
  const [newWsExtraLocations, setNewWsExtraLocations] = useState<
    Array<{ id: string; name: string; centerLat: number; centerLng: number; radiusMeters: number }>
  >([]);
  const [createdWorkspaceCodeBanner, setCreatedWorkspaceCodeBanner] = useState<{
    name: string;
    code8: string;
  } | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [backfillingWsId, setBackfillingWsId] = useState<string | null>(null);

  const [showAddLocationForm, setShowAddLocationForm] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneLocation, setNewZoneLocation] = useState<WorkspaceLocationValue>({
    lat: null,
    lng: null,
    radiusMeters: 100,
  });

  // --- ANALYTICS & AUDIT LOG STATE ---
  const [auditSearch, setAuditSearch] = useState('');
  const [auditSeverity, setAuditSeverity] = useState<'all' | 'info' | 'warning' | 'security'>('all');
  const [csvWsScope, setCsvWsScope] = useState<string>(lockedWorkspaceId || 'all');

  const activeWs = useMemo(
    () => visibleWorkspaces.find((w) => w.id === selectedWsId) || visibleWorkspaces[0] || null,
    [visibleWorkspaces, selectedWsId]
  );

  const managersAndAdmins = useMemo(
    () =>
      members.filter(
        (m) =>
          m.status === 'active' &&
          (m.role === 'owner' || m.role === 'admin' || m.role === 'manager' || (m.permissions?.length ?? 0) > 0)
      ),
    [members]
  );

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return [...auditLogs]
      .sort((a, b) => {
        const at = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return bt - at;
      })
      .filter((log) => {
        if (auditSeverity !== 'all' && log.severity !== auditSeverity) return false;
        if (
          q &&
          !log.action.toLowerCase().includes(q) &&
          !log.summary.toLowerCase().includes(q) &&
          !log.actorName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [auditLogs, auditSearch, auditSeverity]);

  const toggleIdInList = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const handleCopyWorkspaceCode = (idKey: string, code8: string) => {
    navigator.clipboard?.writeText(code8);
    setCopiedCodeId(idKey);
    pushToast('info', `Copied 8-digit Workspace ID ${code8}.`);
    setTimeout(() => setCopiedCodeId(null), 1800);
  };

  const handleBackfillCode8 = async (wsId: string) => {
    setBackfillingWsId(wsId);
    try {
      await ensureWorkspaceCode8(wsId);
    } finally {
      setBackfillingWsId(null);
    }
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOrg(true);
    try {
      await updateOrgSettings({
        name: orgName.trim() || org?.name || 'My Organization',
        timezone: orgTz,
        locale: orgLocale,
        workingWeek,
        requirePinOnClockOut,
        gracePeriodMinutes: Math.max(0, Math.min(120, Number(gracePeriodMinutes) || 0)),
        roundingPolicy,
        holidays,
        blackoutDates,
      });
    } finally {
      setSavingOrg(false);
    }
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    await createTeam(teamName, teamDept || 'Operations', teamLead);
    setTeamName('');
    setTeamDept('');
  };

  const handleStageWorkspaceLocation = () => {
    if (newWsExtraLocations.length >= 9) {
      pushToast('warning', 'A workspace supports up to 10 total pinned locations.');
      return;
    }
    if (newWsLocation.lat === null || newWsLocation.lng === null) {
      pushToast('warning', 'Pin a location on the map first before adding another location.');
      return;
    }
    if (!newWsLocation.radiusMeters || newWsLocation.radiusMeters < 20 || newWsLocation.radiusMeters > 2000) {
      pushToast('warning', 'Set a valid geofence radius between 20m and 2000m.');
      return;
    }
    const label =
      newWsLocationLabel.trim() ||
      newWsLocation.address?.split(',')[0]?.trim() ||
      `Location ${newWsExtraLocations.length + 1}`;
    setNewWsExtraLocations((prev) => [
      ...prev,
      {
        id: `staged_${Date.now().toString(36)}_${prev.length}`,
        name: label.slice(0, 60),
        centerLat: newWsLocation.lat!,
        centerLng: newWsLocation.lng!,
        radiusMeters: newWsLocation.radiusMeters,
      },
    ]);
    setNewWsLocationLabel('');
    setNewWsLocation({ lat: null, lng: null, radiusMeters: 100 });
    pushToast('info', `Added "${label}" to workspace locations. Pin another or create workspace.`);
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim() || !newWsCode.trim()) return;

    const currentPinned =
      newWsLocation.lat !== null && newWsLocation.lng !== null
        ? {
            name:
              newWsLocationLabel.trim() ||
              `${newWsCode.trim().toUpperCase()} Location ${newWsExtraLocations.length + 1}`,
            centerLat: newWsLocation.lat,
            centerLng: newWsLocation.lng,
            radiusMeters: newWsLocation.radiusMeters,
          }
        : null;

    if (currentPinned && (!currentPinned.radiusMeters || currentPinned.radiusMeters < 20 || currentPinned.radiusMeters > 2000)) {
      pushToast('warning', 'Set a valid geofence radius between 20m and 2000m.');
      return;
    }

    const allLocations = [
      ...newWsExtraLocations.map(({ name, centerLat, centerLng, radiusMeters }) => ({
        name,
        centerLat,
        centerLng,
        radiusMeters,
      })),
      ...(currentPinned ? [currentPinned] : []),
    ];

    if (allLocations.length === 0) {
      pushToast('warning', 'Search and pin at least one workspace location on the map (or click Use My Current Location).');
      return;
    }

    const [primaryLoc, ...extraLocs] = allLocations;
    const createdName = newWsName.trim();
    const res = await createWorkspace({
      name: createdName,
      code: newWsCode,
      address: newWsAddress.trim() || newWsLocation.address || 'Primary Physical Site',
      timezone: org?.timezone || 'America/New_York',
      centerLat: primaryLoc.centerLat,
      centerLng: primaryLoc.centerLng,
      radiusMeters: primaryLoc.radiusMeters,
      extraLocations: extraLocs,
    });
    if (res.ok && res.workspaceCode8) {
      setCreatedWorkspaceCodeBanner({ name: createdName, code8: res.workspaceCode8 });
    }
    setNewWsName('');
    setNewWsCode('');
    setNewWsAddress('');
    setNewWsLocationLabel('');
    setNewWsExtraLocations([]);
    setNewWsLocation({ lat: null, lng: null, radiusMeters: 100 });
  };

  const handleAddGeofenceZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWs) return;
    if (activeWs.geofences.length >= 10) {
      pushToast('warning', 'This workspace has reached the maximum of 10 locations.');
      return;
    }
    if (newZoneLocation.lat === null || newZoneLocation.lng === null) {
      pushToast('warning', 'Pin the new location on the map (search, click map, or Use My Current Location).');
      return;
    }
    if (!newZoneLocation.radiusMeters || newZoneLocation.radiusMeters < 20 || newZoneLocation.radiusMeters > 2000) {
      pushToast('warning', 'Set a valid geofence radius between 20m and 2000m.');
      return;
    }
    const label =
      newZoneName.trim() ||
      newZoneLocation.address?.split(',')[0]?.trim() ||
      `${activeWs.code} Location ${activeWs.geofences.length + 1}`;
    const nextZone: GeofenceZone = {
      id: `gf_${Date.now().toString(36)}`,
      name: label.slice(0, 60),
      shape: 'circle',
      centerLat: newZoneLocation.lat,
      centerLng: newZoneLocation.lng,
      radiusMeters: Math.max(20, Math.min(2000, newZoneLocation.radiusMeters)),
      active: true,
    };
    await updateWorkspaceGeofences(activeWs.id, [...activeWs.geofences, nextZone]);
    setNewZoneName('');
    setNewZoneLocation({ lat: null, lng: null, radiusMeters: 100 });
    setShowAddLocationForm(false);
  };

  const handleToggleZone = async (zoneId: string) => {
    if (!activeWs) return;
    const updated = activeWs.geofences.map((z) => (z.id === zoneId ? { ...z, active: !z.active } : z));
    await updateWorkspaceGeofences(activeWs.id, updated);
  };

  const handleRemoveZone = async (zoneId: string) => {
    if (!activeWs || activeWs.geofences.length <= 1) {
      pushToast('warning', 'A workspace must keep at least one location.');
      return;
    }
    const updated = activeWs.geofences.filter((z) => z.id !== zoneId);
    await updateWorkspaceGeofences(activeWs.id, updated);
  };

  const handleScopedCsvExport = () => {
    const effectiveScope = lockedWorkspaceId || csvWsScope;
    const scopedMembers =
      effectiveScope === 'all' ? members : members.filter((m) => m.workspaceIds.includes(effectiveScope));

    const header = [
      'memberId',
      'displayName',
      'email',
      'title',
      'role',
      'status',
      'workspaces',
      'departments',
      'delegatedPerksCount',
      'annualLeaveBalance',
      'sickLeaveBalance',
      'personalLeaveBalance',
    ];
    const escapeCell = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = scopedMembers.map((m) => {
      const wsNames = m.workspaceIds
        .map((id) => {
          const w = workspaces.find((x) => x.id === id);
          return w ? `${w.code}(${w.workspaceCode8 || 'no-id'})` : id;
        })
        .join('; ');
      const deptNames = (m.departmentIds || [])
        .map((id) => departments.find((d) => d.id === id)?.name || id)
        .join('; ');
      return [
        m.id,
        m.displayName,
        m.email || '',
        m.title,
        m.role,
        m.status,
        wsNames,
        deptNames,
        m.permissions?.length || 0,
        m.annualLeaveBalance,
        m.sickLeaveBalance,
        m.personalLeaveBalance,
      ]
        .map(escapeCell)
        .join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `crewos-roster-${effectiveScope}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast('success', `Exported ${scopedMembers.length} scoped member rows (allowlisted fields only).`);
  };

  // --- SECTION: PEOPLE, DYNAMIC DEPARTMENTS, EMPLOYEE ENROLLMENT & TRANSFERABLE PERKS ---
  if (section === 'people') {
    return <PeopleDepartmentsStudio lockedWorkspaceId={lockedWorkspaceId} />;
  }

  // --- DAY-1 LIVE LAUNCH CHECKLIST ---
  const launchSteps = [
    {
      label: 'Create or verify your Workspace & 8-Digit Workspace ID',
      done: workspaces.some((w) => Boolean(w.workspaceCode8)),
      target: 'workspaces' as AdminSection,
    },
    {
      label: 'Create your first Dynamic Department',
      done: departments.length > 0,
      target: 'people' as AdminSection,
    },
    {
      label: 'Enroll an Employee Account & share credentials via WhatsApp',
      done: members.length > 1,
      target: 'people' as AdminSection,
    },
    {
      label: 'Verify live org activity in Analytics & Audit Trail',
      done: auditLogs.length > 2,
      target: 'analytics' as AdminSection,
    },
  ];
  const completedLaunchSteps = launchSteps.filter((s) => s.done).length;

  // --- SECTION: ORGANIZATION ---
  if (section === 'org') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              Tenant Control Center
            </p>
            <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-950 dark:text-white mt-1">
              {org?.name || 'Organization Governance'}
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Tenant · {org?.id}
          </span>
        </div>

        {/* Active 8-Digit Workspace IDs Quick Strip */}
        {workspaces.length > 0 && (
          <div className="crewos-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Hash className="w-4 h-4 text-teal-500" />
              <span>Active Workspace Login IDs</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {workspaces.map((w) => (
                <div
                  key={w.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-xs"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{w.name}</span>
                  {w.workspaceCode8 ? (
                    <button
                      type="button"
                      onClick={() => handleCopyWorkspaceCode(w.id, w.workspaceCode8)}
                      className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-teal-600 dark:text-teal-400 hover:underline"
                      title="Copy 8-digit Workspace ID"
                    >
                      {w.workspaceCode8}
                      {copiedCodeId === w.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={backfillingWsId === w.id}
                      onClick={() => handleBackfillCode8(w.id)}
                      className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                    >
                      {backfillingWsId === w.id ? 'Generating...' : 'Generate 8-Digit ID'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Real Day-1 Launch Checklist */}
        {completedLaunchSteps < launchSteps.length && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="crewos-surface rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-display font-bold text-slate-950 dark:text-white">
                  Production Day-1 Launch Checklist
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Your organization starts 100% clean. Complete these live steps to launch your crew.
                </p>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-teal-600 dark:text-teal-400">
                {completedLaunchSteps} / {launchSteps.length} complete
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {launchSteps.map((step, i) => (
                <button
                  key={step.label}
                  type="button"
                  onClick={() => onNavigateSection?.(step.target)}
                  className={`text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                    step.done
                      ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 hover:border-teal-500/50 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {step.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <span className="w-5 h-5 rounded-full border border-slate-400/60 flex items-center justify-center font-mono text-[11px] shrink-0">
                        {i + 1}
                      </span>
                    )}
                    <span className="text-xs font-semibold truncate">{step.label}</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                </button>
              ))}
            </div>
          </motion.div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveOrg} className="lg:col-span-7 crewos-surface rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-950 dark:text-white">
              <Building2 className="w-4 h-4 text-teal-500" />
              Organization Settings &amp; Attendance Policy
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Organization Name
                </label>
                <input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Default Timezone
                </label>
                <select
                  value={orgTz}
                  onChange={(e) => setOrgTz(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                >
                  <option value="America/New_York">America/New_York (ET)</option>
                  <option value="America/Chicago">America/Chicago (CT)</option>
                  <option value="America/Los_Angeles">America/Los_Angeles (PT)</option>
                  <option value="Europe/London">Europe/London (GMT/BST)</option>
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                  <option value="Asia/Tokyo">Asia/Tokyo (JST)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                Standard Working Week
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_DAYS.map((day) => {
                  const active = workingWeek.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setWorkingWeek((prev) => toggleIdInList(prev, day))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-teal-500 text-slate-950 border-teal-500'
                          : 'bg-white dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-start justify-between gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Require ManagerKey PIN on Clock-Out
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Requires supervisor 6-digit single-use PIN verification when ending shifts in addition to clock-in.
                </p>
              </div>
              <input
                type="checkbox"
                checked={requirePinOnClockOut}
                onChange={(e) => setRequirePinOnClockOut(e.target.checked)}
                className="w-5 h-5 mt-0.5 accent-teal-500"
              />
            </div>

            {/* Grace Period & Rounding Policy (CORE-02) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Shift Grace Period (minutes)
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={gracePeriodMinutes}
                  onChange={(e) => setGracePeriodMinutes(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Attendance Rounding Policy
                </label>
                <select
                  value={roundingPolicy}
                  onChange={(e) => setRoundingPolicy(e.target.value as 'none' | '5m' | '15m')}
                  className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                >
                  <option value="none">No rounding (exact server time)</option>
                  <option value="5m">Nearest 5 minutes</option>
                  <option value="15m">Nearest 15 minutes</option>
                </select>
              </div>
            </div>

            {/* Holidays & Blackout Dates (CORE-03) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Org Holiday Calendar ({holidays.length})
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    value={newHolidayDate}
                    onChange={(e) => setNewHolidayDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs font-mono"
                  />
                  <input
                    value={newHolidayName}
                    onChange={(e) => setNewHolidayName(e.target.value)}
                    placeholder="Holiday name"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newHolidayDate || !newHolidayName.trim()) return;
                      setHolidays((prev) => [
                        ...prev.filter((h) => h.date !== newHolidayDate),
                        { date: newHolidayDate, name: newHolidayName.trim().slice(0, 60) },
                      ]);
                      setNewHolidayDate('');
                      setNewHolidayName('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
                {holidays.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {holidays.map((h) => (
                      <span
                        key={h.date}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-500/10 border border-teal-500/30 text-[11px] font-mono"
                      >
                        {h.date} · {h.name}
                        <button
                          type="button"
                          onClick={() => setHolidays((prev) => prev.filter((x) => x.date !== h.date))}
                          className="text-rose-500 hover:text-rose-400 ml-0.5"
                          aria-label={`Remove holiday ${h.name}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Leave Blackout Dates ({blackoutDates.length})
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    value={newBlackoutDate}
                    onChange={(e) => setNewBlackoutDate(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newBlackoutDate) return;
                      setBlackoutDates((prev) => Array.from(new Set([...prev, newBlackoutDate])));
                      setNewBlackoutDate('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
                {blackoutDates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {blackoutDates.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono"
                      >
                        {d}
                        <button
                          type="button"
                          onClick={() => setBlackoutDates((prev) => prev.filter((x) => x !== d))}
                          className="text-rose-500 hover:text-rose-400 ml-0.5"
                          aria-label={`Remove blackout ${d}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingOrg}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-bold disabled:opacity-50"
              >
                {savingOrg ? 'Saving...' : 'Save Organization Policy'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 crewos-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-950 dark:text-white">
                <Users className="w-4 h-4 text-sky-500" />
                Operational Teams ({teams.length})
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection?.('people')}
                className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                {departments.length} Dynamic Depts →
              </button>
            </div>

            {teams.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 border border-dashed border-slate-300 dark:border-slate-800 rounded-xl text-center">
                No cross-cutting teams yet. Dynamic Departments live in People &amp; Perks; optional sub-teams can be added below.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {teams.map((t) => {
                  const lead = members.find((m) => m.id === t.leadMemberId);
                  const count = members.filter((m) => m.teamIds.includes(t.id) && m.status === 'active').length;
                  return (
                    <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t.department} · Lead: {lead?.displayName || 'Unassigned'}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {count} active
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleAddTeam} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Create Optional Sub-Team</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Team name"
                  required
                  className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                />
                <input
                  value={teamDept}
                  onChange={(e) => setTeamDept(e.target.value)}
                  placeholder="Group label"
                  className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={teamLead}
                  onChange={(e) => setTeamLead(e.target.value)}
                  className="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                >
                  <option value="">Assign team lead (optional)...</option>
                  {managersAndAdmins.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName} ({m.role})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-bold"
                >
                  <Plus className="w-4 h-4" /> Add
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // --- SECTION: WORKSPACES & MULTI-GEOFENCE STUDIO ---
  if (section === 'workspaces') {
    const canCreateNewWorkspace = isAdmin && !onlyGeofences;

    return (
      <div className="space-y-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
            Workspaces, 8-Digit Login IDs &amp; Multi-Geofence Studio
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-950 dark:text-white mt-1">
            Physical Sites &amp; Circular Geofence Perimeters
          </h2>
        </div>

        {createdWorkspaceCodeBanner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 rounded-2xl border border-teal-500/40 bg-teal-500/10 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-teal-500 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                  Workspace &quot;{createdWorkspaceCodeBanner.name}&quot; created with unique 8-Digit Workspace ID
                </p>
                <p className="font-mono text-xl font-bold tracking-[0.18em] text-slate-950 dark:text-white tabular-nums mt-0.5">
                  {createdWorkspaceCodeBanner.code8}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyWorkspaceCode('banner', createdWorkspaceCodeBanner.code8)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold"
              >
                {copiedCodeId === 'banner' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                Copy 8-Digit ID
              </button>
              <button
                type="button"
                onClick={() => setCreatedWorkspaceCodeBanner(null)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white px-2 py-1"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <div className="crewos-surface rounded-2xl p-4 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Workspaces ({visibleWorkspaces.length})
              </p>
              {visibleWorkspaces.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  No workspaces configured yet. Add your real site below (click &quot;Use My GPS&quot; to pin your current location).
                </p>
              ) : (
                visibleWorkspaces.map((w) => {
                  const selected = activeWs?.id === w.id;
                  const activeCount = w.geofences.filter((g) => g.active).length;
                  return (
                    <div
                      key={w.id}
                      onClick={() => setSelectedWsId(w.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedWsId(w.id);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                        selected
                          ? 'border-teal-500 bg-teal-500/10'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100/60 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {w.name} <span className="font-mono text-xs text-slate-500">· {w.code}</span>
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{w.address}</p>
                        </div>
                        <span className="text-[11px] font-mono text-teal-600 dark:text-teal-400 tabular-nums shrink-0">
                          {activeCount}z
                        </span>
                      </div>

                      {/* Auto-Generated 8-Digit Workspace ID */}
                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                          <Hash className="w-3 h-3 text-teal-500" />
                          Workspace ID
                        </span>
                        {w.workspaceCode8 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyWorkspaceCode(w.id, w.workspaceCode8);
                            }}
                            className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.12em] tabular-nums text-teal-700 dark:text-teal-300 hover:underline"
                          >
                            {w.workspaceCode8}
                            {copiedCodeId === w.id ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={backfillingWsId === w.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBackfillCode8(w.id);
                            }}
                            className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                          >
                            {backfillingWsId === w.id ? 'Generating...' : 'Generate 8-Digit ID'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {canCreateNewWorkspace && (
              <form onSubmit={handleCreateWorkspace} className="crewos-surface rounded-2xl p-5 space-y-3.5">
                <div>
                  <p className="text-sm font-display font-bold text-slate-950 dark:text-white">
                    Create Workspace
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Auto-generates a unique 8-digit Workspace Login ID with a strict meter-radius geofence.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={newWsName}
                    onChange={(e) => setNewWsName(e.target.value)}
                    placeholder="Site name"
                    required
                    className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                  />
                  <input
                    value={newWsCode}
                    onChange={(e) => setNewWsCode(e.target.value)}
                    placeholder="CODE"
                    required
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm font-mono uppercase"
                  />
                </div>
                <input
                  value={newWsAddress}
                  onChange={(e) => setNewWsAddress(e.target.value)}
                  placeholder="Street address (auto-filled by map search)"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                />

                <WorkspaceLocationPicker
                  value={newWsLocation}
                  existingZones={newWsExtraLocations}
                  title={`Pin Location ${newWsExtraLocations.length + 1} & Radius`}
                  onChange={(next) => {
                    setNewWsLocation(next);
                    if (next.address && !newWsAddress) {
                      setNewWsAddress(next.address);
                    } else if (next.address && next.address !== newWsLocation.address && newWsExtraLocations.length === 0) {
                      setNewWsAddress(next.address);
                    }
                  }}
                  heightClass="h-52"
                  compact={true}
                />

                {/* Optional Multi-Location Staging inside Create Workspace */}
                <div className="space-y-2 pt-1">
                  <div className="flex gap-2">
                    <input
                      value={newWsLocationLabel}
                      onChange={(e) => setNewWsLocationLabel(e.target.value)}
                      placeholder="Location label (optional, e.g. Main Gate)"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleStageWorkspaceLocation}
                      disabled={newWsLocation.lat === null || newWsExtraLocations.length >= 9}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-teal-500/50 bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-xs font-semibold disabled:opacity-40 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Location
                    </button>
                  </div>

                  {newWsExtraLocations.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 divide-y divide-slate-200 dark:divide-slate-800">
                      {newWsExtraLocations.map((loc, idx) => (
                        <div key={loc.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {idx + 1}. {loc.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {loc.centerLat.toFixed(5)}, {loc.centerLng.toFixed(5)} · {loc.radiusMeters}m
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setNewWsExtraLocations((prev) => prev.filter((item) => item.id !== loc.id))
                            }
                            className="text-slate-400 hover:text-rose-500 p-1"
                            aria-label={`Remove staged location ${loc.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-bold"
                >
                  Create Workspace &amp; Generate 8-Digit ID
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-8 space-y-4">
            {activeWs ? (
              <>
                <div className="crewos-surface rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-display font-bold text-slate-950 dark:text-white">
                      {activeWs.name} <span className="font-mono text-xs text-slate-500">· {activeWs.code}</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{activeWs.address}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                      8-Digit Login ID
                    </span>
                    {activeWs.workspaceCode8 ? (
                      <button
                        type="button"
                        onClick={() => handleCopyWorkspaceCode(`hdr_${activeWs.id}`, activeWs.workspaceCode8)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-500/40 bg-teal-500/10 font-mono text-sm font-bold tracking-[0.16em] tabular-nums text-teal-700 dark:text-teal-300"
                      >
                        {activeWs.workspaceCode8}
                        {copiedCodeId === `hdr_${activeWs.id}` ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={backfillingWsId === activeWs.id}
                        onClick={() => handleBackfillCode8(activeWs.id)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs font-semibold text-amber-700 dark:text-amber-300"
                      >
                        {backfillingWsId === activeWs.id ? 'Generating...' : 'Generate 8-Digit ID'}
                      </button>
                    )}
                  </div>
                </div>

                <GeofenceMapView workspaceName={activeWs.name} zones={activeWs.geofences} heightClass="h-80" />

                <div className="crewos-surface rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-950 dark:text-white">
                        <MapPin className="w-4 h-4 text-teal-500" />
                        Workspace Locations &amp; Geofences · {activeWs.name}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Staff inside any active location perimeter below can generate an Attendance Register PIN ({activeWs.geofences.length}/10 locations).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddLocationForm((v) => !v)}
                      disabled={activeWs.geofences.length >= 10}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold transition-colors disabled:opacity-40"
                    >
                      <Plus className="w-4 h-4" />
                      {showAddLocationForm ? 'Close Map Picker' : 'Add Another Location'}
                    </button>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {activeWs.geofences.map((z, idx) => (
                      <div key={z.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            <span className="font-mono text-xs text-teal-600 dark:text-teal-400 mr-1.5">
                              #{idx + 1}
                            </span>
                            {z.name}
                          </p>
                          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {z.centerLat.toFixed(6)}, {z.centerLng.toFixed(6)} · Radius {z.radiusMeters}m
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleZone(z.id)}
                            className={`text-xs font-semibold ${
                              z.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {z.active ? 'Active' : 'Disabled'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveZone(z.id)}
                            className="text-slate-400 hover:text-rose-500"
                            aria-label={`Remove location ${z.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {showAddLocationForm && activeWs.geofences.length < 10 && (
                    <form
                      onSubmit={handleAddGeofenceZone}
                      className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          Pin New Location for {activeWs.name} (Blue pins show existing locations)
                        </p>
                        <span className="text-[11px] font-mono text-slate-500">
                          {activeWs.geofences.length} / 10 used
                        </span>
                      </div>

                      <input
                        value={newZoneName}
                        onChange={(e) => setNewZoneName(e.target.value)}
                        placeholder="Location label (e.g. Branch B, Loading Dock, Client Site 2)"
                        required
                        className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                      />

                      <WorkspaceLocationPicker
                        value={newZoneLocation}
                        existingZones={activeWs.geofences}
                        title="Search, Pin on Map, or Use Current Location"
                        onChange={(next) => {
                          setNewZoneLocation(next);
                          if (next.address && !newZoneName) {
                            setNewZoneName(next.address.split(',')[0].trim().slice(0, 60));
                          }
                        }}
                        heightClass="h-64"
                      />

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAddLocationForm(false);
                            setNewZoneName('');
                            setNewZoneLocation({ lat: null, lng: null, radiusMeters: 100 });
                          }}
                          className="px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-bold"
                        >
                          <Plus className="w-4 h-4" />
                          Save Location to {activeWs.code}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </>
            ) : (
              <div className="crewos-surface rounded-2xl p-12 text-center space-y-2">
                <MapPin className="w-8 h-8 text-teal-500 mx-auto" />
                <p className="text-base font-display font-bold text-slate-900 dark:text-white">
                  No Physical Workspaces Yet
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Create your first workspace on the left using your real GPS coordinates to generate its 8-digit Login ID and interactive map.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- SECTION: ANALYTICS (RECHARTS) + SCOPED CSV EXPORT + APPEND-ONLY AUDIT LOG ---
  const scopedWorkspaces = visibleWorkspaces;
  const scopedMembersList = lockedWorkspaceId
    ? members.filter((m) => m.workspaceIds.includes(lockedWorkspaceId))
    : members;
  const activeMembersCount = scopedMembersList.filter((m) => m.status === 'active').length;
  const scopedSessions = lockedWorkspaceId
    ? attendanceSessions.filter((s) => s.workspaceId === lockedWorkspaceId)
    : attendanceSessions;
  const scopedTasks = lockedWorkspaceId ? tasks.filter((t) => t.workspaceId === lockedWorkspaceId) : tasks;
  const scopedShifts = lockedWorkspaceId ? shifts.filter((s) => s.workspaceId === lockedWorkspaceId) : shifts;

  const verifiedSessionsCount = scopedSessions.filter((s) => s.verificationMethod === 'managerkey_pin').length;
  const overrideSessionsCount = scopedSessions.filter((s) => s.verificationMethod === 'manager_override').length;
  const pendingLeaveCount = leaveRequests.filter((l) => l.status === 'pending').length;
  const verifiedTasksCount = scopedTasks.filter((t) => t.status === 'verified').length;

  const workspaceChartData = scopedWorkspaces.map((w) => ({
    name: w.code,
    assigned: members.filter((m) => m.status === 'active' && m.workspaceIds.includes(w.id)).length,
    checkedIn: attendanceSessions.filter(
      (s) => s.workspaceId === w.id && (s.status === 'checked_in' || s.status === 'on_break')
    ).length,
    shifts: shifts.filter((s) => s.workspaceId === w.id && s.status === 'published').length,
  }));

  const taskStatusData = [
    { name: 'Open', value: scopedTasks.filter((t) => t.status === 'open').length },
    { name: 'In Progress', value: scopedTasks.filter((t) => t.status === 'in_progress').length },
    { name: 'Submitted', value: scopedTasks.filter((t) => t.status === 'submitted').length },
    { name: 'Verified', value: verifiedTasksCount },
    { name: 'Rework', value: scopedTasks.filter((t) => t.status === 'rework').length },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
            Live Operations Analytics, Allowlisted CSV Export &amp; Immutable Audit Trail
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-950 dark:text-white mt-1">
            Compliance &amp; Workforce Intelligence
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {!lockedWorkspaceId && (
            <select
              value={csvWsScope}
              onChange={(e) => setCsvWsScope(e.target.value)}
              className="px-3 py-2 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 text-xs"
            >
              <option value="all">Scope: All Workspaces</option>
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  Scope: {w.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleScopedCsvExport}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold"
          >
            <Download className="w-4 h-4" />
            Export Allowlisted CSV
          </button>
        </div>
      </div>

      {/* Reconciled KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="crewos-surface rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Workforce</p>
          <p className="text-3xl font-display font-bold tabular-nums text-slate-950 dark:text-white mt-1">
            {activeMembersCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {scopedWorkspaces.length} workspace{scopedWorkspaces.length === 1 ? '' : 's'} · {departments.length} dept
            {departments.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="crewos-surface rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">ManagerKey Verified</p>
          <p className="text-3xl font-display font-bold tabular-nums text-teal-600 dark:text-teal-400 mt-1">
            {verifiedSessionsCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {overrideSessionsCount} audited override{overrideSessionsCount === 1 ? '' : 's'}
          </p>
        </div>
        <div className="crewos-surface rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Leave</p>
          <p className="text-3xl font-display font-bold tabular-nums text-sky-600 dark:text-sky-400 mt-1">
            {pendingLeaveCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {leaveRequests.filter((l) => l.status === 'approved').length} approved · atomic ledger
          </p>
        </div>
        <div className="crewos-surface rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Task Verification</p>
          <p className="text-3xl font-display font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {verifiedTasksCount}/{scopedTasks.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {scopedShifts.filter((s) => s.status === 'published').length} published shifts
          </p>
        </div>
      </div>

      {/* Live Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 crewos-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-950 dark:text-white">
              <BarChart3 className="w-4 h-4 text-teal-500" />
              Live Workspace Coverage &amp; Shifts
            </div>
            <span className="text-xs text-slate-500">Assigned · Checked In · Shifts</span>
          </div>
          {workspaceChartData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-800 rounded-xl">
              Create a workspace to populate live coverage charts.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workspaceChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1121',
                      borderColor: '#1e293b',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="assigned" name="Assigned Crew" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="checkedIn" name="Checked In" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="shifts" name="Published Shifts" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 crewos-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-display font-bold text-slate-950 dark:text-white">
              Task Pipeline Distribution
            </p>
            <span className="text-xs font-mono tabular-nums text-slate-500">{scopedTasks.length} total</span>
          </div>
          {taskStatusData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-800 rounded-xl">
              Assign tasks in Shifts &amp; Tasks to track completion velocity here.
            </div>
          ) : (
            <div className="h-60 w-full flex flex-col items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={taskStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={4}
                  >
                    {taskStatusData.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1121',
                      borderColor: '#1e293b',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                {taskStatusData.map((d, idx) => (
                  <span key={d.name} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                    />
                    {d.name} ({d.value})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Append-Only Audit Log */}
      <div className="crewos-surface rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-950 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-teal-500" />
            Append-Only Audit Log ({filteredAudits.length})
          </div>
          <div className="flex items-center gap-2">
            <input
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter actor or action..."
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs"
            />
            <select
              value={auditSeverity}
              onChange={(e) => setAuditSeverity(e.target.value as typeof auditSeverity)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs"
            >
              <option value="all">All severities</option>
              <option value="security">Security</option>
              <option value="warning">Warning</option>
              <option value="info">Info</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800/80 max-h-96 overflow-y-auto">
          {filteredAudits.map((log) => (
            <div key={log.id} className="px-4 py-3 flex flex-wrap items-start justify-between gap-3 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  {log.severity === 'security' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {log.action}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600 dark:text-slate-300">{log.actorName}</span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 pl-5">{log.summary}</p>
              </div>
              <span className="font-mono text-[11px] text-slate-400 shrink-0">
                {log.targetType}:{log.targetId}
              </span>
            </div>
          ))}
          {filteredAudits.length === 0 && (
            <p className="p-6 text-center text-xs text-slate-500">No audit records match your filter.</p>
          )}
        </div>
      </div>
    </div>
  );
}
