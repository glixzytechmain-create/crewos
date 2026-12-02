import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  UserPlus,
  Layers,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Search,
  Copy,
  RefreshCw,
  Eye,
  EyeOff,
  Phone,
  Send,
  Hash,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import {
  buildWhatsAppShareUrl,
  FIREBASE_AUTH_PROVIDERS_URL,
  generateStrongTempPassword,
} from '../lib/firebase';
import {
  MEMBER_PERMISSION_CATALOG,
  type ChatModerationScope,
  type Department,
  type MemberPermission,
  type OrgMember,
  type ProvisionedEmployeeReceipt,
} from '../types/crewos';

const DEPT_COLORS = ['#14b8a6', '#38bdf8', '#f59e0b', '#a855f7', '#f43f5e', '#22c55e', '#fb923c'];

export function PeopleDepartmentsStudio({ lockedWorkspaceId }: { lockedWorkspaceId?: string }) {
  const {
    actingMember,
    isAdmin,
    hasPerk,
    members,
    workspaces,
    departments,
    enrollEmployeeAccount,
    updateMemberAssignments,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    completeMyOnboarding,
    pushToast,
  } = useCrewOS();

  const canEnroll = hasPerk('enroll_employees');
  const canRemove = hasPerk('remove_employees');
  const canManageDepts = hasPerk('manage_departments');
  const canTransferPerks = hasPerk('manage_roles_and_perks');

  const visibleWorkspaces = useMemo(() => {
    if (lockedWorkspaceId) return workspaces.filter((w) => w.id === lockedWorkspaceId);
    if (isAdmin) return workspaces;
    if (!actingMember) return [];
    return workspaces.filter((w) => actingMember.workspaceIds.includes(w.id));
  }, [workspaces, lockedWorkspaceId, isAdmin, actingMember]);

  const visibleDepartments = useMemo(() => {
    if (lockedWorkspaceId) return departments.filter((d) => d.workspaceId === lockedWorkspaceId);
    if (isAdmin) return departments;
    const allowedWsIds = new Set(visibleWorkspaces.map((w) => w.id));
    return departments.filter((d) => allowedWsIds.has(d.workspaceId));
  }, [departments, lockedWorkspaceId, isAdmin, visibleWorkspaces]);

  // --- DYNAMIC DEPARTMENTS STATE ---
  const [deptWsId, setDeptWsId] = useState(visibleWorkspaces[0]?.id || '');
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptColor, setDeptColor] = useState(DEPT_COLORS[0]);
  const [deptLeadId, setDeptLeadId] = useState('');
  const [deptParentId, setDeptParentId] = useState('');
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [editDeptName, setEditDeptName] = useState('');
  const [editDeptDesc, setEditDeptDesc] = useState('');
  const [editDeptColor, setEditDeptColor] = useState(DEPT_COLORS[0]);
  const [editDeptParentId, setEditDeptParentId] = useState('');
  const [editDeptStatus, setEditDeptStatus] = useState<'active' | 'archived'>('active');

  // --- SELF ONBOARDING & HIERARCHY VIEW ---
  const [directoryView, setDirectoryView] = useState<'table' | 'tree'>('table');
  const [onboardPhone, setOnboardPhone] = useState(actingMember?.whatsappPhone || '');
  const [onboardEmergency, setOnboardEmergency] = useState('');
  const [savingOnboarding, setSavingOnboarding] = useState(false);

  // --- ENROLL EMPLOYEE FORM STATE (Zero perks by default!) ---
  const [empName, setEmpName] = useState('');
  const [empTitle, setEmpTitle] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empPassword, setEmpPassword] = useState(() => generateStrongTempPassword(10));
  const [showEmpPass, setShowEmpPass] = useState(true);
  const [empWhatsapp, setEmpWhatsapp] = useState('');
  const [empWsIds, setEmpWsIds] = useState<string[]>(() =>
    visibleWorkspaces[0] ? [visibleWorkspaces[0].id] : []
  );
  const [empDeptIds, setEmpDeptIds] = useState<string[]>([]);
  const [empPrimaryMgr, setEmpPrimaryMgr] = useState('');
  const [empPerks, setEmpPerks] = useState<MemberPermission[]>([]);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [enrollNeedsEmailSetup, setEnrollNeedsEmailSetup] = useState(false);

  // Ephemeral credential receipt for instant WhatsApp handoff (never persisted to Firestore!)
  const [receipt, setReceipt] = useState<ProvisionedEmployeeReceipt | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  // --- DIRECTORY FILTER & INLINE PERKS EDITOR ---
  const [search, setSearch] = useState('');
  const [wsFilter, setWsFilter] = useState<string>(lockedWorkspaceId || 'all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    whatsappPhone: string;
    workspaceIds: string[];
    departmentIds: string[];
    permissions: MemberPermission[];
    chatModerationScope: ChatModerationScope;
    chatModerationDepartmentIds: string[];
    primaryManagerId: string;
    managerIds: string[];
  } | null>(null);

  const toggleInList = <T extends string>(list: T[], id: T): T[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const effectiveDeptWsId = deptWsId || visibleWorkspaces[0]?.id || '';
  const effectiveEmpWsIds = empWsIds.length > 0 ? empWsIds : visibleWorkspaces[0] ? [visibleWorkspaces[0].id] : [];

  const availableDeptsForEnroll = useMemo(() => {
    return visibleDepartments.filter((d) => effectiveEmpWsIds.includes(d.workspaceId));
  }, [visibleDepartments, effectiveEmpWsIds]);

  const supervisorsList = useMemo(
    () =>
      members.filter(
        (m) =>
          m.status === 'active' &&
          (m.role === 'owner' ||
            m.role === 'admin' ||
            m.permissions.includes('issue_managerkey_pins') ||
            m.permissions.includes('approve_leave'))
      ),
    [members]
  );

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (lockedWorkspaceId && !m.workspaceIds.includes(lockedWorkspaceId) && m.role !== 'owner' && m.role !== 'admin') {
        return false;
      }
      if (wsFilter !== 'all' && !m.workspaceIds.includes(wsFilter)) return false;
      if (deptFilter !== 'all' && !m.departmentIds.includes(deptFilter)) return false;
      if (
        q &&
        !m.displayName.toLowerCase().includes(q) &&
        !m.title.toLowerCase().includes(q) &&
        !(m.email || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [members, lockedWorkspaceId, wsFilter, deptFilter, search]);

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || !effectiveDeptWsId) {
      pushToast('warning', 'Create or select a workspace before adding a department.');
      return;
    }
    await createDepartment({
      workspaceId: effectiveDeptWsId,
      name: deptName,
      description: deptDesc,
      accentColor: deptColor,
      leadMemberId: deptLeadId,
      parentDepartmentId: deptParentId,
    });
    setDeptName('');
    setDeptDesc('');
    setDeptLeadId('');
    setDeptParentId('');
  };

  const startEditDepartment = (dept: Department) => {
    setEditingDeptId(dept.id);
    setEditDeptName(dept.name);
    setEditDeptDesc(dept.description || '');
    setEditDeptColor(dept.accentColor || DEPT_COLORS[0]);
    setEditDeptParentId(dept.parentDepartmentId || '');
    setEditDeptStatus(dept.status || 'active');
  };

  const saveEditDepartment = async (deptId: string) => {
    if (!editDeptName.trim()) return;
    await updateDepartment(deptId, {
      name: editDeptName,
      description: editDeptDesc,
      accentColor: editDeptColor,
      parentDepartmentId: editDeptParentId,
      status: editDeptStatus,
    });
    setEditingDeptId(null);
  };

  const handleEnrollEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnrollError(null);
    setEnrollNeedsEmailSetup(false);
    if (effectiveEmpWsIds.length === 0) {
      setEnrollError('Create a workspace first so the employee gets an 8-digit Workspace ID.');
      return;
    }
    setEnrolling(true);
    try {
      const res = await enrollEmployeeAccount({
        displayName: empName,
        email: empEmail,
        tempPassword: empPassword,
        whatsappPhone: empWhatsapp,
        title: empTitle || 'Crew Member',
        workspaceIds: effectiveEmpWsIds,
        departmentIds: empDeptIds,
        permissions: canTransferPerks ? empPerks : [],
        primaryManagerId: empPrimaryMgr || actingMember?.id || '',
      });
      if (!res.ok) {
        setEnrollError(res.error || 'Failed to enroll employee.');
        if (res.emailPasswordDisabled) setEnrollNeedsEmailSetup(true);
        return;
      }
      if (res.receipt) {
        setReceipt(res.receipt);
      }
      // Reset form with fresh generated password and zero perks default
      setEmpName('');
      setEmpTitle('');
      setEmpEmail('');
      setEmpWhatsapp('');
      setEmpDeptIds([]);
      setEmpPerks([]);
      setEmpPassword(generateStrongTempPassword(10));
    } finally {
      setEnrolling(false);
    }
  };

  const startEditMember = (m: OrgMember) => {
    setEditingMemberId(m.id);
    setEditDraft({
      title: m.title,
      whatsappPhone: m.whatsappPhone || '',
      workspaceIds: [...m.workspaceIds],
      departmentIds: [...m.departmentIds],
      permissions: [...m.permissions],
      chatModerationScope: m.chatModerationScope || 'entire_workspace',
      chatModerationDepartmentIds: [...(m.chatModerationDepartmentIds || [])],
      primaryManagerId: m.primaryManagerId || '',
      managerIds: [...m.managerIds],
    });
  };

  const handleSaveMember = async () => {
    if (!editingMemberId || !editDraft) return;
    const managerIds =
      editDraft.primaryManagerId && !editDraft.managerIds.includes(editDraft.primaryManagerId)
        ? [...editDraft.managerIds, editDraft.primaryManagerId]
        : editDraft.managerIds;

    await updateMemberAssignments(editingMemberId, {
      title: editDraft.title.trim() || 'Crew Member',
      whatsappPhone: editDraft.whatsappPhone.trim(),
      workspaceIds: editDraft.workspaceIds,
      departmentIds: editDraft.departmentIds,
      permissions: canTransferPerks ? editDraft.permissions : undefined,
      ...(canTransferPerks && editDraft.permissions.includes('manage_channels')
        ? {
            chatModerationScope: editDraft.chatModerationScope,
            chatModerationDepartmentIds: editDraft.chatModerationDepartmentIds,
          }
        : {}),
      primaryManagerId: editDraft.primaryManagerId,
      managerIds,
    });
    setEditingMemberId(null);
    setEditDraft(null);
  };

  const buildShareText = (r: ProvisionedEmployeeReceipt) => {
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const deptLine =
      r.departmentNames.length > 0 ? `\nDepartment(s): ${r.departmentNames.join(', ')}` : '';
    return [
      `Hi ${r.displayName}, your CrewOS account for ${r.orgName} is ready!`,
      ``,
      `Workspace: ${r.workspaceName}`,
      `8-Digit Workspace ID: ${r.workspaceCode8}`,
      `Login Email: ${r.email}`,
      `Password: ${r.tempPassword}${deptLine}`,
      ``,
      `Sign in at: ${appUrl}`,
      `(Choose "Workspace Login" and enter the 8-digit Workspace ID above.)`,
    ].join('\n');
  };

  const handleCopyReceipt = (r: ProvisionedEmployeeReceipt) => {
    navigator.clipboard?.writeText(buildShareText(r));
    setCopiedReceipt(true);
    pushToast('info', 'Login credentials copied to clipboard.');
    setTimeout(() => setCopiedReceipt(false), 2000);
  };

  const permissionCategories = [
    'People & Governance',
    'Operations & Approvals',
    'Workspace & Intelligence',
  ] as const;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
          Admin-Provisioned Accounts · Dynamic Departments · Transferable Perks
        </p>
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-950 dark:text-white mt-1">
          People, Departments &amp; Perks Control
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Enroll employees with their 8-digit Workspace ID, share credentials straight to WhatsApp, dynamically manage departments, and delegate any operational power (Admin accounts remain permanently immune).
        </p>
      </div>

      {/* Self-Onboarding & Private Emergency Contact (CORE-01) */}
      {actingMember && !actingMember.onboardingCompleted && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingOnboarding(true);
            try {
              await completeMyOnboarding({
                phone: onboardPhone,
                emergencyContact: onboardEmergency,
              });
            } finally {
              setSavingOnboarding(false);
            }
          }}
          className="crewos-surface rounded-2xl p-5 border-teal-500/40 bg-teal-500/5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Employee Onboarding Checklist
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                Complete your private emergency contact (stored isolated in your private profile)
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-500">Private · Owner-only readable</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              value={onboardPhone}
              onChange={(e) => setOnboardPhone(e.target.value)}
              placeholder="Personal phone (optional)"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <input
              value={onboardEmergency}
              onChange={(e) => setOnboardEmergency(e.target.value)}
              placeholder="Emergency contact name & phone *"
              required
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingOnboarding || onboardEmergency.trim().length < 3}
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold disabled:opacity-50"
            >
              {savingOnboarding ? 'Saving...' : 'Complete Onboarding'}
            </button>
          </div>
        </form>
      )}

      {/* SECTION 1: DYNAMIC DEPARTMENTS STUDIO + DIRECT EMPLOYEE ENROLLMENT */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Dynamic Departments Panel (Same section as account creation!) */}
        {canManageDepts && (
          <div className="xl:col-span-5 crewos-surface rounded-2xl p-6 space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-950 dark:text-white">
                  <Layers className="w-4 h-4 text-sky-500" />
                  Dynamic Departments ({visibleDepartments.length})
                </div>
                <span className="text-[11px] text-slate-500">Zero fixed presets</span>
              </div>

              {visibleDepartments.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                  No departments yet. Create custom departments below—managers log into their assigned department session.
                </div>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {visibleDepartments.map((dept) => {
                    const ws = workspaces.find((w) => w.id === dept.workspaceId);
                    const memberCount = members.filter(
                      (m) => m.status === 'active' && m.departmentIds.includes(dept.id)
                    ).length;
                    const isEditing = editingDeptId === dept.id;

                    return (
                      <div
                        key={dept.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2"
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              value={editDeptName}
                              onChange={(e) => setEditDeptName(e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                              placeholder="Department name"
                            />
                            <input
                              value={editDeptDesc}
                              onChange={(e) => setEditDeptDesc(e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                              placeholder="Short scope description"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <select
                                value={editDeptParentId}
                                onChange={(e) => setEditDeptParentId(e.target.value)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                              >
                                <option value="">No parent department</option>
                                {visibleDepartments
                                  .filter((d) => d.id !== dept.id)
                                  .map((d) => (
                                    <option key={d.id} value={d.id}>
                                      Parent: {d.name}
                                    </option>
                                  ))}
                              </select>
                              <select
                                value={editDeptStatus}
                                onChange={(e) => setEditDeptStatus(e.target.value as 'active' | 'archived')}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                              >
                                <option value="active">Active</option>
                                <option value="archived">Archived</option>
                              </select>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                {DEPT_COLORS.map((c) => (
                                  <button
                                    key={c}
                                    type="button"
                                    onClick={() => setEditDeptColor(c)}
                                    className={`w-5 h-5 rounded-full border-2 ${
                                      editDeptColor === c ? 'border-white scale-110' : 'border-transparent opacity-70'
                                    }`}
                                    style={{ backgroundColor: c }}
                                    aria-label={`Color ${c}`}
                                  />
                                ))}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => saveEditDepartment(dept.id)}
                                  className="px-2.5 py-1 rounded-lg bg-teal-500 text-slate-950 text-xs font-bold inline-flex items-center gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" /> Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingDeptId(null)}
                                  className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: dept.accentColor || '#14b8a6' }}
                                />
                                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {dept.name}
                                </p>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                {ws ? `${ws.name} (${ws.workspaceCode8 || ws.code})` : dept.workspaceId} ·{' '}
                                <span className="font-mono tabular-nums">{memberCount} staff</span>
                              </p>
                              {dept.description && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {dept.description}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditDepartment(dept)}
                                aria-label={`Edit ${dept.name}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-500 hover:bg-teal-500/10"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteDepartment(dept.id)}
                                aria-label={`Remove ${dept.name}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Add Department Form */}
            <form onSubmit={handleCreateDepartment} className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Add New Department</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={effectiveDeptWsId}
                  onChange={(e) => setDeptWsId(e.target.value)}
                  disabled={Boolean(lockedWorkspaceId)}
                  className="px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs"
                >
                  {visibleWorkspaces.length === 0 ? (
                    <option value="">No workspace yet</option>
                  ) : (
                    visibleWorkspaces.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.workspaceCode8 || w.code})
                      </option>
                    ))
                  )}
                </select>
                <input
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="Department name (e.g. Floor Ops)"
                  required
                  className="px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={deptDesc}
                  onChange={(e) => setDeptDesc(e.target.value)}
                  placeholder="Optional description or shift scope"
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs"
                />
                <select
                  value={deptParentId}
                  onChange={(e) => setDeptParentId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs"
                >
                  <option value="">No parent department (top-level)</option>
                  {visibleDepartments.map((d) => (
                    <option key={d.id} value={d.id}>
                      Parent: {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {DEPT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDeptColor(c)}
                      className={`w-5 h-5 rounded-full border-2 transition-transform ${
                        deptColor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent opacity-65'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Select color ${c}`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!effectiveDeptWsId || !deptName.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Department
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Direct Employee Account Creation + WhatsApp Handoff */}
        {canEnroll && (
          <div
            className={`${canManageDepts ? 'xl:col-span-7' : 'xl:col-span-12'} crewos-surface rounded-2xl p-6 space-y-5`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-950 dark:text-white">
                <UserPlus className="w-4 h-4 text-teal-500" />
                Create Employee Account (Workspace Login + WhatsApp Share)
              </div>
              <span className="text-[11px] font-mono text-teal-600 dark:text-teal-400 font-semibold">
                Admin Stays Signed In
              </span>
            </div>

            <form onSubmit={handleEnrollEmployee} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Full Name
                  </label>
                  <input
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="e.g. Maya Patel"
                    required
                    className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Role Title
                  </label>
                  <input
                    value={empTitle}
                    onChange={(e) => setEmpTitle(e.target.value)}
                    placeholder="e.g. Shift Specialist, Floor Lead"
                    className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Login Email
                  </label>
                  <input
                    type="email"
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    placeholder="maya@company.com"
                    required
                    className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    WhatsApp Number (with country code)
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-emerald-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={empWhatsapp}
                      onChange={(e) => setEmpWhatsapp(e.target.value)}
                      placeholder="+91 98765 43210 or +1 555 0199"
                      required
                      className="w-full pl-9 pr-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Initial Password (Never stored in DB)
                  </label>
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <input
                        type={showEmpPass ? 'text' : 'password'}
                        value={empPassword}
                        onChange={(e) => setEmpPassword(e.target.value)}
                        minLength={6}
                        required
                        className="w-full pl-3 pr-9 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEmpPass((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                      >
                        {showEmpPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEmpPassword(generateStrongTempPassword(10))}
                      title="Generate random password"
                      className="px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-teal-500/50 text-slate-600 dark:text-slate-300"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Primary Supervisor (Optional)
                  </label>
                  <select
                    value={empPrimaryMgr}
                    onChange={(e) => setEmpPrimaryMgr(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-xs"
                  >
                    <option value="">Default ({actingMember?.displayName || 'Admin'})</option>
                    {supervisorsList.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.displayName} ({sup.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Assign Workspace(s) & Dynamic Department(s) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Assigned Workspace(s) &amp; 8-Digit ID
                  </p>
                  {visibleWorkspaces.length === 0 ? (
                    <p className="text-xs text-amber-500">Create a workspace first in the Workspaces tab.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {visibleWorkspaces.map((w) => (
                        <label
                          key={w.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs cursor-pointer hover:border-teal-500/40"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={effectiveEmpWsIds.includes(w.id)}
                              disabled={Boolean(lockedWorkspaceId)}
                              onChange={() => setEmpWsIds(toggleInList(effectiveEmpWsIds, w.id))}
                              className="accent-teal-500"
                            />
                            <span className="truncate font-medium">{w.name}</span>
                          </span>
                          <span className="font-mono text-[11px] text-teal-600 dark:text-teal-400 tabular-nums shrink-0">
                            {w.workspaceCode8 || w.code}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Assigned Department(s)
                  </p>
                  {availableDeptsForEnroll.length === 0 ? (
                    <p className="text-xs text-slate-500">No departments in selected workspace yet (optional).</p>
                  ) : (
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {availableDeptsForEnroll.map((d) => (
                        <label
                          key={d.id}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs cursor-pointer hover:border-sky-500/40"
                        >
                          <input
                            type="checkbox"
                            checked={empDeptIds.includes(d.id)}
                            onChange={() => setEmpDeptIds(toggleInList(empDeptIds, d.id))}
                            className="accent-sky-500"
                          />
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: d.accentColor || '#14b8a6' }}
                          />
                          <span className="truncate">{d.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Perks Delegation at Creation (Strictly 0 by Default!) */}
              {canTransferPerks && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Transfer Optional Perks ({empPerks.length} selected · Default: Zero Multi-User Power)
                    </p>
                    {empPerks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEmpPerks([])}
                        className="text-[11px] font-semibold text-slate-500 hover:text-rose-500"
                      >
                        Reset to Employee (0)
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                    {MEMBER_PERMISSION_CATALOG.map((perm) => {
                      const active = empPerks.includes(perm.key);
                      return (
                        <label
                          key={perm.key}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                            active
                              ? 'border-teal-500/50 bg-teal-500/10 text-teal-800 dark:text-teal-200 font-semibold'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => setEmpPerks(toggleInList(empPerks, perm.key))}
                            className="accent-teal-500"
                          />
                          <span className="truncate">{perm.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {enrollError && (
                <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{enrollError}</span>
                  </div>
                  {enrollNeedsEmailSetup && (
                    <a
                      href={FIREBASE_AUTH_PROVIDERS_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold underline"
                    >
                      Enable Email/Password in Firebase Console
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={enrolling || effectiveEmpWsIds.length === 0}
                className="w-full py-3 min-h-[46px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-lg shadow-teal-500/20"
              >
                <UserPlus className="w-4 h-4" />
                {enrolling ? 'Provisioning Employee Account...' : 'Create Account & Generate WhatsApp Credentials'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* SECTION 2: STAFF DIRECTORY & TRANSFERABLE PERKS MATRIX */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search crew by name, email, or title..."
              className="w-full pl-10 pr-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm"
            />
          </div>

          {!lockedWorkspaceId && (
            <select
              value={wsFilter}
              onChange={(e) => setWsFilter(e.target.value)}
              className="px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm"
            >
              <option value="all">All workspaces</option>
              {visibleWorkspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.workspaceCode8 || w.code})
                </option>
              ))}
            </select>
          )}

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm"
          >
            <option value="all">All departments</option>
            {visibleDepartments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-slate-300 dark:border-slate-700 p-1 bg-white dark:bg-slate-900/70">
            <button
              type="button"
              onClick={() => setDirectoryView('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                directoryView === 'table'
                  ? 'bg-teal-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Directory
            </button>
            <button
              type="button"
              onClick={() => setDirectoryView('tree')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                directoryView === 'tree'
                  ? 'bg-teal-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Org Hierarchy Tree
            </button>
          </div>
        </div>

        {directoryView === 'tree' && (
          <div className="crewos-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Reporting Hierarchy Tree ({filteredMembers.length} members)
              </p>
              <span className="text-[11px] text-slate-500">Primary manager + backup supervisors</span>
            </div>
            {(() => {
              const memberIds = new Set(filteredMembers.map((m) => m.id));
              const roots = filteredMembers.filter(
                (m) => !m.primaryManagerId || !memberIds.has(m.primaryManagerId) || m.primaryManagerId === m.id
              );
              const renderNode = (node: OrgMember, depth: number, visited: Set<string>): React.ReactNode => {
                if (visited.has(node.id) || depth > 5) return null;
                const nextVisited = new Set(visited);
                nextVisited.add(node.id);
                const children = filteredMembers.filter(
                  (c) => c.id !== node.id && c.primaryManagerId === node.id
                );
                const backupNames = node.managerIds
                  .filter((id) => id !== node.primaryManagerId)
                  .map((id) => members.find((x) => x.id === id)?.displayName)
                  .filter(Boolean);
                return (
                  <div key={node.id} className="space-y-1.5">
                    <div
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-2 text-xs"
                      style={{ marginLeft: `${depth * 22}px` }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 uppercase">
                          {node.role}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">{node.displayName}</span>
                        <span className="text-slate-500">· {node.title}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        {backupNames.length > 0 && <span>Backups: {backupNames.join(', ')}</span>}
                        <span className="font-mono">{children.length} direct</span>
                      </div>
                    </div>
                    {children.map((ch) => renderNode(ch, depth + 1, nextVisited))}
                  </div>
                );
              };
              return roots.length === 0 ? (
                <p className="text-xs text-slate-500">No members match current filters.</p>
              ) : (
                <div className="space-y-2">{roots.map((r) => renderNode(r, 0, new Set()))}</div>
              );
            })()}
          </div>
        )}

        {directoryView === 'table' && (
        <div className="crewos-surface rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/60">
                <th className="py-3.5 px-4 font-semibold">Member &amp; Contact</th>
                <th className="py-3.5 px-4 font-semibold">Access Tier &amp; Perks</th>
                <th className="py-3.5 px-4 font-semibold">Workspace &amp; Departments</th>
                <th className="py-3.5 px-4 font-semibold text-right">Governance Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {filteredMembers.map((m) => {
                const isTargetAdmin = m.role === 'owner' || m.role === 'admin';
                const blockedByAdminImmunity = !isAdmin && isTargetAdmin;
                const isEditing = editingMemberId === m.id && editDraft;
                const memberDepts = m.departmentIds
                  .map((id) => departments.find((d) => d.id === id))
                  .filter(Boolean) as Department[];

                const quickWaUrl = m.whatsappPhone
                  ? buildWhatsAppShareUrl(
                      m.whatsappPhone,
                      `Hi ${m.displayName}, reaching out from CrewOS (${workspaces.find((w) => m.workspaceIds.includes(w.id))?.name || 'Workspace'}).`
                    )
                  : null;

                return (
                  <React.Fragment key={m.id}>
                    <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{m.displayName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {m.title}
                          {m.email ? ` · ${m.email}` : ''}
                        </p>
                        {quickWaUrl && (
                          <a
                            href={quickWaUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 hover:underline mt-0.5"
                          >
                            <Phone className="w-3 h-3" />
                            {m.whatsappPhone}
                          </a>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {isTargetAdmin ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400">
                            <Lock className="w-3.5 h-3.5" />
                            <span className="capitalize">{m.role} · All Powers (Immune)</span>
                          </div>
                        ) : m.permissions.length > 0 ? (
                          <div>
                            <p className="text-xs font-semibold text-teal-600 dark:text-teal-400 inline-flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Delegated Lead · {m.permissions.length} perk{m.permissions.length === 1 ? '' : 's'}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[260px]">
                              {m.permissions
                                .slice(0, 3)
                                .map((k) => MEMBER_PERMISSION_CATALOG.find((p) => p.key === k)?.label || k)
                                .join(' · ')}
                              {m.permissions.length > 3 ? ` +${m.permissions.length - 3}` : ''}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Employee · Zero Multi-User Powers
                          </span>
                        )}
                        <div className="mt-0.5 text-[11px]">
                          <span
                            className={
                              m.status === 'active'
                                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                : 'text-rose-600 dark:text-rose-400 font-semibold'
                            }
                          >
                            {m.status}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs">
                        <p className="font-mono text-slate-700 dark:text-slate-300">
                          {m.workspaceIds.length > 0
                            ? m.workspaceIds
                                .map((id) => {
                                  const w = workspaces.find((x) => x.id === id);
                                  return w ? `${w.name} (${w.workspaceCode8 || w.code})` : id;
                                })
                                .join(', ')
                            : 'Unassigned'}
                        </p>
                        {memberDepts.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            {memberDepts.map((d) => (
                              <span
                                key={d.id}
                                className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300"
                              >
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: d.accentColor || '#14b8a6' }}
                                />
                                {d.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-3">
                        {blockedByAdminImmunity ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Admin Protected
                          </span>
                        ) : (
                          <>
                            {(canTransferPerks || canManageDepts) && (
                              <button
                                type="button"
                                onClick={() => (isEditing ? setEditingMemberId(null) : startEditMember(m))}
                                className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                              >
                                {isEditing ? 'Close' : 'Perks & Scope'}
                              </button>
                            )}
                            {canRemove && m.status === 'active' && !isTargetAdmin && (
                              <button
                                type="button"
                                onClick={() => updateMemberAssignments(m.id, { status: 'offboarded' })}
                                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                              >
                                Offboard
                              </button>
                            )}
                            {canRemove && m.status === 'offboarded' && !isTargetAdmin && (
                              <button
                                type="button"
                                onClick={() => updateMemberAssignments(m.id, { status: 'active' })}
                                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                              >
                                Reactivate
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>

                    {/* Expanded Inline Perks Transfer & Dynamic Department Assignment Drawer */}
                    {isEditing && editDraft && !blockedByAdminImmunity && (
                      <tr className="bg-slate-50/90 dark:bg-slate-950/80">
                        <td colSpan={4} className="p-5 space-y-5">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2.5">
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Title &amp; WhatsApp Contact
                              </label>
                              <input
                                value={editDraft.title}
                                onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                                placeholder="Title"
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                              />
                              <input
                                value={editDraft.whatsappPhone}
                                onChange={(e) => setEditDraft({ ...editDraft, whatsappPhone: e.target.value })}
                                placeholder="WhatsApp number (+...)"
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                              />
                            </div>

                            <div className="space-y-2">
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Assigned Workspaces
                              </label>
                              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                                {visibleWorkspaces.map((w) => (
                                  <label key={w.id} className="flex items-center gap-2 text-xs">
                                    <input
                                      type="checkbox"
                                      checked={editDraft.workspaceIds.includes(w.id)}
                                      disabled={Boolean(lockedWorkspaceId)}
                                      onChange={() =>
                                        setEditDraft({
                                          ...editDraft,
                                          workspaceIds: toggleInList(editDraft.workspaceIds, w.id),
                                        })
                                      }
                                      className="accent-teal-500"
                                    />
                                    <span>
                                      {w.name} ({w.workspaceCode8 || w.code})
                                    </span>
                                  </label>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-2">
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Assigned Dynamic Departments
                              </label>
                              {visibleDepartments.length === 0 ? (
                                <p className="text-xs text-slate-500">No departments created yet.</p>
                              ) : (
                                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                                  {visibleDepartments.map((d) => (
                                    <label key={d.id} className="flex items-center gap-2 text-xs">
                                      <input
                                        type="checkbox"
                                        checked={editDraft.departmentIds.includes(d.id)}
                                        onChange={() =>
                                          setEditDraft({
                                            ...editDraft,
                                            departmentIds: toggleInList(editDraft.departmentIds, d.id),
                                          })
                                        }
                                        className="accent-sky-500"
                                      />
                                      <span
                                        className="w-2 h-2 rounded-full"
                                        style={{ backgroundColor: d.accentColor || '#14b8a6' }}
                                      />
                                      <span>{d.name}</span>
                                    </label>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Granular Transferable Perks Matrix */}
                          {canTransferPerks && !isTargetAdmin && (
                            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-display font-bold text-slate-900 dark:text-white">
                                    Transferable Powers &amp; Perks Matrix ({editDraft.permissions.length} active)
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Grant any operational or administrative power to {m.displayName}. Admin Immunity always prevents authority over Admins/Owners.
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditDraft({
                                        ...editDraft,
                                        permissions: MEMBER_PERMISSION_CATALOG.map((p) => p.key),
                                      })
                                    }
                                    className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                                  >
                                    Grant All Non-Admin Powers
                                  </button>
                                  <span className="text-slate-400">·</span>
                                  <button
                                    type="button"
                                    onClick={() => setEditDraft({ ...editDraft, permissions: [] })}
                                    className="text-[11px] font-semibold text-rose-500 hover:underline"
                                  >
                                    Revoke All (Employee Only)
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {permissionCategories.map((cat) => (
                                  <div key={cat} className="space-y-1.5">
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                      {cat}
                                    </p>
                                    {MEMBER_PERMISSION_CATALOG.filter((p) => p.category === cat).map((perm) => {
                                      const active = editDraft.permissions.includes(perm.key);
                                      return (
                                        <label
                                          key={perm.key}
                                          className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                                            active
                                              ? 'border-teal-500/50 bg-teal-500/10 text-slate-950 dark:text-white'
                                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                                          }`}
                                        >
                                          <input
                                            type="checkbox"
                                            checked={active}
                                            onChange={() =>
                                              setEditDraft({
                                                ...editDraft,
                                                permissions: toggleInList(editDraft.permissions, perm.key),
                                              })
                                            }
                                            className="accent-teal-500 mt-0.5"
                                          />
                                          <div>
                                            <p className="font-semibold leading-tight">{perm.label}</p>
                                            <p className="text-[11px] opacity-75 mt-0.5 leading-snug">
                                              {perm.description}
                                            </p>
                                          </div>
                                        </label>
                                      );
                                    })}
                                  </div>
                                ))}
                              </div>

                              {/* Hierarchical Community Moderation Scope when Moderate Crew Chat is granted */}
                              {editDraft.permissions.includes('manage_channels') && (
                                <div className="p-3.5 rounded-xl border border-teal-500/30 bg-teal-500/5 space-y-2.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                                      Community &amp; Chat Moderation Scope Hierarchy
                                    </p>
                                    <span className="text-[11px] text-slate-500">
                                      Applies to Moderate Crew Chat perk
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                                    {[
                                      {
                                        key: 'entire_workspace' as ChatModerationScope,
                                        title: 'Entire Workspace',
                                        desc: 'Main workspace chat + all departments inside assigned workspace(s).',
                                      },
                                      {
                                        key: 'department_hierarchy' as ChatModerationScope,
                                        title: 'Department Hierarchy',
                                        desc: 'Assigned department(s) plus any child sub-departments under them.',
                                      },
                                      {
                                        key: 'custom_departments' as ChatModerationScope,
                                        title: 'Custom Multi-Department',
                                        desc: 'Only the specific departments selected below.',
                                      },
                                    ].map((opt) => (
                                      <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() =>
                                          setEditDraft({ ...editDraft, chatModerationScope: opt.key })
                                        }
                                        className={`text-left p-2.5 rounded-xl border transition-colors ${
                                          editDraft.chatModerationScope === opt.key
                                            ? 'border-teal-500 bg-teal-500/15 text-slate-950 dark:text-white'
                                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                                        }`}
                                      >
                                        <p className="font-semibold">{opt.title}</p>
                                        <p className="text-[11px] opacity-80 mt-0.5 leading-snug">{opt.desc}</p>
                                      </button>
                                    ))}
                                  </div>

                                  {editDraft.chatModerationScope === 'custom_departments' && (
                                    <div className="pt-1 space-y-1.5">
                                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                        Select Departments to Moderate ({editDraft.chatModerationDepartmentIds.length}):
                                      </p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {visibleDepartments.map((d) => {
                                          const checked = editDraft.chatModerationDepartmentIds.includes(d.id);
                                          return (
                                            <button
                                              key={d.id}
                                              type="button"
                                              onClick={() =>
                                                setEditDraft({
                                                  ...editDraft,
                                                  chatModerationDepartmentIds: toggleInList(
                                                    editDraft.chatModerationDepartmentIds,
                                                    d.id
                                                  ),
                                                })
                                              }
                                              className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                                                checked
                                                  ? 'border-teal-500 bg-teal-500 text-slate-950 font-semibold'
                                                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                              }`}
                                            >
                                              {d.name}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemberId(null);
                                setEditDraft(null);
                              }}
                              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveMember}
                              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold"
                            >
                              Save &amp; Sync Perks Live
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* ONE-TIME WHATSAPP CREDENTIAL HANDOFF MODAL (Password kept strictly in memory!) */}
      <AnimatePresence>
        {receipt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-lg rounded-3xl border border-emerald-500/40 bg-white dark:bg-[#0B1121] p-6 sm:p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-display font-bold text-slate-950 dark:text-white">
                      Account Created for {receipt.displayName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Send their 8-digit Workspace ID &amp; credentials directly via WhatsApp.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Workspace</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{receipt.workspaceName}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">8-Digit Workspace ID</span>
                  <span className="font-mono font-bold text-sm tracking-[0.18em] text-teal-600 dark:text-teal-400 inline-flex items-center gap-1 tabular-nums">
                    <Hash className="w-3.5 h-3.5" />
                    {receipt.workspaceCode8}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Login Email</span>
                  <span className="font-mono text-slate-900 dark:text-slate-100">{receipt.email}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Initial Password</span>
                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                    {receipt.tempPassword}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">WhatsApp Number</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">{receipt.whatsappPhone}</span>
                </div>
                {receipt.departmentNames.length > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Department(s)</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {receipt.departmentNames.join(', ')}
                    </span>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Security Notice: This temporary password exists only in browser memory right now and is never stored in Firestore. Share it via WhatsApp before closing.
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {(() => {
                  const waUrl = buildWhatsAppShareUrl(receipt.whatsappPhone, buildShareText(receipt));
                  return waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 py-3 min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg shadow-emerald-500/20"
                    >
                      <Send className="w-4 h-4" />
                      Share on WhatsApp
                    </a>
                  ) : null;
                })()}
                <button
                  type="button"
                  onClick={() => handleCopyReceipt(receipt)}
                  className="px-4 py-3 min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:border-teal-500/50"
                >
                  {copiedReceipt ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  {copiedReceipt ? 'Copied!' : 'Copy Details'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
