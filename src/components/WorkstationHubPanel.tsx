import React, { useMemo, useState } from 'react';
import { BookOpen, Search, Eye, Flag, Plus, ShieldAlert, Building2, Clock, PhoneCall } from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import type { OrgRole, WorkstationResource } from '../types/crewos';

function isResourceVisibleFor(
  res: WorkstationResource,
  role: OrgRole,
  workspaceIds: string[],
  teamIds: string[]
): boolean {
  if (!res.active) return false;
  if (res.visibilityScope === 'org') return true;
  if (res.visibilityScope === 'role') return res.visibilityTargets.includes(role);
  if (res.visibilityScope === 'workspace') {
    return res.visibilityTargets.some((t) => workspaceIds.includes(t));
  }
  if (res.visibilityScope === 'team') {
    return res.visibilityTargets.some((t) => teamIds.includes(t));
  }
  return false;
}

export function WorkstationHubPanel({ canEdit }: { canEdit: boolean }) {
  const {
    activeOrgId,
    actingMember,
    isAdmin,
    playRoleWorkspaceId,
    workspaces,
    teams,
    resources,
    createResource,
    toggleResourceActive,
    reportBrokenResource,
  } = useCrewOS();

  const [queryText, setQueryText] = useState('');
  const [previewRole, setPreviewRole] = useState<OrgRole | 'actual'>('actual');
  const [previewWsId, setPreviewWsId] = useState<string>('actual');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add resource state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [resourceType, setResourceType] = useState<WorkstationResource['resourceType']>('sop');
  const [destination, setDestination] = useState('internal://sop/new-guide');
  const [collectionName, setCollectionName] = useState('Operations');
  const [visibilityScope, setVisibilityScope] = useState<WorkstationResource['visibilityScope']>('org');
  const [visibilityTarget, setVisibilityTarget] = useState(workspaces[0]?.id || '');

  const effectiveRole: OrgRole =
    canEdit && previewRole !== 'actual' ? previewRole : actingMember?.role || 'employee';
  const effectiveWsIds: string[] =
    canEdit && previewWsId !== 'actual' ? [previewWsId] : actingMember?.workspaceIds || [];
  const effectiveTeamIds = actingMember?.teamIds || [];

  const filteredResources = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return resources
      .filter((r) => {
        if (canEdit && previewRole === 'actual' && previewWsId === 'actual') {
          // Editors viewing actual see everything (with active/inactive label)
          return true;
        }
        return isResourceVisibleFor(r, effectiveRole, effectiveWsIds, effectiveTeamIds);
      })
      .filter(
        (r) =>
          !q ||
          r.title.toLowerCase().includes(q) ||
          (r.description || '').toLowerCase().includes(q) ||
          r.collectionName.toLowerCase().includes(q)
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [resources, canEdit, previewRole, previewWsId, effectiveRole, effectiveWsIds, effectiveTeamIds, queryText]);

  const myWorkspaces = useMemo(() => {
    if (!actingMember) return workspaces;
    if (isAdmin) {
      return playRoleWorkspaceId && playRoleWorkspaceId !== 'all'
        ? workspaces.filter((w) => w.id === playRoleWorkspaceId)
        : workspaces;
    }
    return workspaces.filter((w) => actingMember.workspaceIds.includes(w.id));
  }, [actingMember, isAdmin, playRoleWorkspaceId, workspaces]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createResource({
      title: title.trim(),
      description: description.trim(),
      resourceType,
      destination: destination.trim(),
      collectionName: collectionName.trim() || 'General',
      visibilityScope,
      visibilityTargets: visibilityScope === 'org' ? [activeOrgId] : [visibilityTarget],
      pinned: false,
      active: true,
    });
    setTitle('');
    setDescription('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Workspace DNA &amp; Role-Scoped Operational Resources
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            Workstation Hub
          </h1>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B132B] dark:bg-teal-600 text-white text-xs font-semibold hover:opacity-90 self-start whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Resource
          </button>
        )}
      </div>

      {/* Workspace DNA Cards (with generated architectural workspace photos) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {myWorkspaces.map((ws) => (
          <div
            key={ws.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
          >
            <div className="relative h-40 bg-slate-900 overflow-hidden">
              {ws.imageUrl ? (
                <img
                  src={ws.imageUrl}
                  alt={`${ws.name} interior operations view`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">
                  <Building2 className="w-10 h-10" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <div className="text-xs font-mono text-teal-300">{ws.code} · {ws.timezone}</div>
                <div className="text-lg font-bold font-display leading-snug">{ws.name}</div>
              </div>
            </div>
            <div className="p-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <div>{ws.address}</div>
              {ws.operatingHours && (
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>{ws.operatingHours}</span>
                </div>
              )}
              {ws.emergencyInfo && (
                <div className="flex items-start gap-1.5 text-amber-800 dark:text-amber-300 pt-1">
                  <PhoneCall className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{ws.emergencyInfo}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Admin/Manager Add Resource Form */}
      {showAddForm && canEdit && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Publish Scoped Resource</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resource title"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={collectionName}
              onChange={(e) => setCollectionName(e.target.value)}
              placeholder="Collection (e.g. Policies, SoHo Ops)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description of this SOP, link, or contact card..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as WorkstationResource['resourceType'])}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
            >
              <option value="sop">SOP Document</option>
              <option value="link">External Link</option>
              <option value="form">Form</option>
              <option value="page">Internal Page</option>
              <option value="contact">Contact Card</option>
            </select>
            <input
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="https://... or internal://..."
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
            />
            <select
              value={visibilityScope}
              onChange={(e) => {
                const next = e.target.value as WorkstationResource['visibilityScope'];
                setVisibilityScope(next);
                if (next === 'workspace') setVisibilityTarget(workspaces[0]?.id || '');
                if (next === 'team') setVisibilityTarget(teams[0]?.id || '');
                if (next === 'role') setVisibilityTarget('manager');
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
            >
              <option value="org">Visible: Entire Org</option>
              <option value="workspace">Visible: Specific Workspace</option>
              <option value="team">Visible: Specific Team</option>
              <option value="role">Visible: Specific Role</option>
            </select>
            {visibilityScope !== 'org' && (
              <select
                value={visibilityTarget}
                onChange={(e) => setVisibilityTarget(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                {visibilityScope === 'workspace' &&
                  workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                {visibilityScope === 'team' &&
                  teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                {visibilityScope === 'role' && (
                  <>
                    <option value="manager">Managers</option>
                    <option value="admin">Admins</option>
                    <option value="employee">Employees</option>
                  </>
                )}
              </select>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
            >
              Publish Resource
            </button>
            <button type="button" onClick={() => setShowAddForm(false)} className="px-3 py-2 text-xs text-slate-500">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search + Preview-as-Role / Workspace Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search SOPs, collections, or contacts..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Eye className="w-4 h-4 text-teal-600 shrink-0" />
            <span className="text-slate-500">Preview as:</span>
            <select
              value={previewRole}
              onChange={(e) => setPreviewRole(e.target.value as OrgRole | 'actual')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
            >
              <option value="actual">All (Editor View)</option>
              <option value="employee">Employee</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={previewWsId}
              onChange={(e) => setPreviewWsId(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
            >
              <option value="actual">Assigned Workspaces</option>
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Resource List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {filteredResources.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No resources match the current search or visibility scope.
          </div>
        ) : (
          filteredResources.map((res) => (
            <div key={res.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-teal-600 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{res.title}</h3>
                  {!res.active && <span className="text-xs text-red-600 font-medium">· Disabled</span>}
                  {res.brokenReported && (
                    <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400 font-medium">
                      <ShieldAlert className="w-3.5 h-3.5" /> Link flagged
                    </span>
                  )}
                </div>
                {res.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">{res.description}</p>
                )}
                <div className="text-[11px] text-slate-500 font-mono">
                  {res.collectionName} · {res.resourceType.toUpperCase()} · Scope: {res.visibilityScope} (
                  {res.visibilityTargets.join(', ')})
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => reportBrokenResource(res.id)}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-amber-700"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report Broken
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => toggleResourceActive(res.id, !res.active)}
                    className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    {res.active ? 'Disable' : 'Enable'}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
