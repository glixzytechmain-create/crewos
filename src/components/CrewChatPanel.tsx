import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import {
  Hash,
  Megaphone,
  Send,
  Pin,
  Sparkles,
  X,
  Plus,
  Building2,
  Layers,
  ShieldCheck,
  Trash2,
  RefreshCw,
  Settings2,
  Lock,
} from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { auth, db, getAuthHeader, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Channel, ChannelMessage, Task } from '../types/crewos';

interface TaskDraftModalState {
  title: string;
  description: string;
  priority: Task['priority'];
  dueDate: string;
  workspaceId: string;
  assigneeMemberId: string;
  mode: string;
}

export function CrewChatPanel() {
  const {
    activeOrgId,
    actingMember,
    isAdmin,
    hasPerk,
    members,
    workspaces,
    departments,
    channels,
    canModerateChannel,
    createChannel,
    updateChannelSettings,
    togglePinMessage,
    moderateDeleteMessage,
    ensureSmartFunnelChannels,
    createTask,
    pushToast,
  } = useCrewOS();

  const visibleChannels = useMemo(() => {
    if (!actingMember) return [];
    if (isAdmin) return channels;
    return channels.filter((c) => {
      if (c.kind === 'announcement') return true;
      if (canModerateChannel(c)) return true;
      if (c.kind === 'workspace') {
        const wsId = c.scopeId || c.workspaceId || '';
        return Boolean(wsId && actingMember.workspaceIds.includes(wsId));
      }
      if (c.kind === 'department') {
        return Boolean(c.scopeId && actingMember.departmentIds.includes(c.scopeId));
      }
      if (c.kind === 'team') {
        return Boolean(c.scopeId && actingMember.teamIds.includes(c.scopeId));
      }
      return c.memberIds.includes(actingMember.id);
    });
  }, [channels, actingMember, isAdmin, canModerateChannel]);

  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const activeChannel = visibleChannels.find((c) => c.id === selectedChannelId) ?? visibleChannels[0] ?? null;

  const [messages, setMessages] = useState<ChannelMessage[]>([]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [syncingFunnel, setSyncingFunnel] = useState(false);

  const [showNewChannel, setShowNewChannel] = useState(false);
  const [newChName, setNewChName] = useState('');
  const [newChKind, setNewChKind] = useState<Channel['kind']>('department');
  const [newChWsId, setNewChWsId] = useState(workspaces[0]?.id || '');
  const [newChDeptId, setNewChDeptId] = useState(departments[0]?.id || '');
  const [newChDesc, setNewChDesc] = useState('');
  const [showChannelSettings, setShowChannelSettings] = useState(false);

  // Chat-to-Task draft-only Copilot modal
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [taskDraft, setTaskDraft] = useState<TaskDraftModalState | null>(null);

  // Real-time Firestore listener for selected channel messages
  useEffect(() => {
    if (!activeOrgId || !activeChannel || !actingMember) {
      setMessages([]);
      return;
    }
    const msgPath = `orgs/${activeOrgId}/channels/${activeChannel.id}/messages`;
    const q = query(
      collection(db, msgPath),
      where('orgId', '==', activeOrgId),
      where('channelId', '==', activeChannel.id)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ChannelMessage);
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return at - bt;
        });
        setMessages(list);
      },
      (err) => {
        if (!auth.currentUser) return;
        handleFirestoreError(err, OperationType.LIST, msgPath);
      }
    );
    return () => unsub();
  }, [activeOrgId, activeChannel, actingMember]);

  if (!actingMember) return null;

  const canManageChannels = isAdmin || hasPerk('manage_channels');
  const canDraftTask = isAdmin || hasPerk('manage_tasks') || hasPerk('use_copilot');
  const isModeratorHere = activeChannel ? canModerateChannel(activeChannel) : false;
  const postingMode: 'everyone' | 'mods' | 'admins' = activeChannel
    ? activeChannel.postRoles.includes('employee')
      ? 'everyone'
      : activeChannel.postRoles.includes('manager')
        ? 'mods'
        : 'admins'
    : 'everyone';
  const canPost = activeChannel
    ? isAdmin ||
      (postingMode === 'everyone' && activeChannel.kind !== 'announcement') ||
      (postingMode === 'mods' && isModeratorHere)
    : false;

  const announcementChannels = visibleChannels.filter((c) => c.kind === 'announcement');
  const otherChannels = visibleChannels.filter(
    (c) => c.kind !== 'announcement' && c.kind !== 'workspace' && c.kind !== 'department'
  );

  const visibleWorkspaces = isAdmin
    ? workspaces
    : workspaces.filter(
        (w) =>
          actingMember.workspaceIds.includes(w.id) ||
          visibleChannels.some((c) => c.workspaceId === w.id || c.scopeId === w.id)
      );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannel || !body.trim() || !canPost) return;
    setSending(true);
    const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const path = `orgs/${activeOrgId}/channels/${activeChannel.id}/messages/${msgId}`;
    try {
      await setDoc(doc(db, path), {
        id: msgId,
        orgId: activeOrgId,
        channelId: activeChannel.id,
        authorMemberId: actingMember.id,
        authorName: actingMember.displayName,
        authorRole: actingMember.role,
        body: body.trim().slice(0, 2000),
        pinned: false,
        createdAt: serverTimestamp(),
      });
      setBody('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSending(false);
    }
  };

  const handleDraftTaskFromMessage = async (msg: ChannelMessage) => {
    setDraftingId(msg.id);
    try {
      const headers = await getAuthHeader();
      const resp = await fetch('/api/ai/chat-to-task', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messageBody: msg.body,
          workspaces: workspaces.map((w) => ({ id: w.id, name: w.name })),
          members: members
            .filter((m) => m.status === 'active')
            .map((m) => ({ id: m.id, displayName: m.displayName, workspaceIds: m.workspaceIds })),
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.draft) {
        setTaskDraft({ ...data.draft, mode: data.mode });
      } else {
        pushToast('error', data.error || 'Could not draft task.');
      }
    } catch {
      pushToast('error', 'Failed to reach Crew Copilot draft endpoint.');
    } finally {
      setDraftingId(null);
    }
  };

  const handleConfirmDraftTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskDraft) return;
    await createTask({
      title: taskDraft.title,
      description: taskDraft.description,
      priority: taskDraft.priority,
      workspaceId: taskDraft.workspaceId,
      assigneeMemberId: taskDraft.assigneeMemberId,
      dueDate: taskDraft.dueDate,
      checklistLabels: ['Complete drafted operational action'],
    });
    setTaskDraft(null);
  };

  const renderChannelButton = (ch: Channel, badge?: string) => {
    const active = activeChannel?.id === ch.id;
    const mod = canModerateChannel(ch);
    return (
      <button
        key={ch.id}
        type="button"
        onClick={() => setSelectedChannelId(ch.id)}
        className={`w-full text-left px-3 py-2 rounded-xl transition-colors flex items-center justify-between gap-2 ${
          active
            ? 'bg-teal-500 text-slate-950 font-semibold shadow-sm'
            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {ch.kind === 'announcement' ? (
            <Megaphone className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-950' : 'text-teal-500'}`} />
          ) : ch.kind === 'workspace' ? (
            <Building2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-950' : 'text-sky-500'}`} />
          ) : ch.kind === 'department' ? (
            <Layers className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-950' : 'text-amber-500'}`} />
          ) : (
            <Hash className="w-3.5 h-3.5 shrink-0 opacity-70" />
          )}
          <span className="text-xs truncate">{ch.name}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {badge && (
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                active ? 'bg-slate-950/15 text-slate-950' : 'bg-slate-200/80 dark:bg-slate-800 text-slate-500'
              }`}
            >
              {badge}
            </span>
          )}
          {mod && (
            <span title="You can moderate this channel">
              <ShieldCheck className={`w-3.5 h-3.5 ${active ? 'text-slate-950' : 'text-teal-500'}`} />
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Smart Community Funnel · Workspace All-Hands &amp; Department-Scoped Rooms
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            Crew Chat &amp; Community
          </h1>
        </div>
        {canManageChannels && (
          <button
            type="button"
            disabled={syncingFunnel}
            onClick={async () => {
              setSyncingFunnel(true);
              try {
                await ensureSmartFunnelChannels();
              } finally {
                setSyncingFunnel(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-teal-500/50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingFunnel ? 'animate-spin' : ''}`} />
            Sync Workspace &amp; Dept Channels
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch min-h-[540px]">
        {/* Smart Funnel Sidebar */}
        <div className="lg:col-span-4 crewos-surface rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Community Funnel ({visibleChannels.length})
            </span>
            {canManageChannels && (
              <button
                type="button"
                onClick={() => setShowNewChannel((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> New Channel
              </button>
            )}
          </div>

          {showNewChannel && canManageChannels && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newChName.trim()) return;
                const effectiveWsId =
                  newChKind === 'department'
                    ? departments.find((d) => d.id === newChDeptId)?.workspaceId || newChWsId
                    : newChWsId;
                await createChannel({
                  name: newChName,
                  kind: newChKind,
                  description: newChDesc,
                  scopeId:
                    newChKind === 'workspace'
                      ? effectiveWsId
                      : newChKind === 'department'
                        ? newChDeptId
                        : undefined,
                  workspaceId: effectiveWsId || undefined,
                });
                setNewChName('');
                setNewChDesc('');
                setShowNewChannel(false);
              }}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 space-y-2"
            >
              <input
                value={newChName}
                onChange={(e) => setNewChName(e.target.value)}
                placeholder="channel-name"
                required
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <select
                value={newChKind}
                onChange={(e) => setNewChKind(e.target.value as Channel['kind'])}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="department">Department-Only Chat</option>
                <option value="workspace">Workspace Main / All-Staff Chat</option>
                <option value="announcement">Org Announcement (Mods/Admins Post)</option>
              </select>

              {newChKind === 'workspace' && (
                <select
                  value={newChWsId}
                  onChange={(e) => setNewChWsId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      Workspace: {w.name}
                    </option>
                  ))}
                </select>
              )}

              {newChKind === 'department' && (
                <select
                  value={newChDeptId}
                  onChange={(e) => setNewChDeptId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      Dept: {d.name}
                    </option>
                  ))}
                </select>
              )}

              <input
                value={newChDesc}
                onChange={(e) => setNewChDesc(e.target.value)}
                placeholder="Purpose (optional)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <button
                type="submit"
                className="w-full py-1.5 rounded-lg bg-teal-500 text-slate-950 text-xs font-bold"
              >
                Create Channel
              </button>
            </form>
          )}

          {/* Announcements */}
          {announcementChannels.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Organization Broadcast
              </p>
              {announcementChannels.map((ch) => renderChannelButton(ch, 'Org'))}
            </div>
          )}

          {/* Per-Workspace Smart Funnel (Main Chat + Department Rooms) */}
          {visibleWorkspaces.map((ws) => {
            const wsMainChannels = visibleChannels.filter(
              (c) => c.kind === 'workspace' && (c.scopeId === ws.id || c.workspaceId === ws.id)
            );
            const wsDeptChannels = visibleChannels.filter((c) => {
              if (c.kind !== 'department') return false;
              const dept = departments.find((d) => d.id === c.scopeId);
              return (c.workspaceId || dept?.workspaceId) === ws.id;
            });

            if (wsMainChannels.length === 0 && wsDeptChannels.length === 0) return null;

            return (
              <div key={ws.id} className="space-y-1.5 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                  <span className="truncate">{ws.name}</span>
                  <span className="font-mono">{ws.code}</span>
                </p>
                {wsMainChannels.map((ch) => renderChannelButton(ch, 'All Staff'))}
                {wsDeptChannels.length > 0 && (
                  <div className="pl-3 space-y-1 border-l-2 border-slate-200 dark:border-slate-800 ml-2">
                    {wsDeptChannels.map((ch) => renderChannelButton(ch, 'Dept'))}
                  </div>
                )}
              </div>
            );
          })}

          {otherChannels.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
              <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Team &amp; Direct Rooms
              </p>
              {otherChannels.map((ch) => renderChannelButton(ch))}
            </div>
          )}
        </div>

        {/* Message Timeline */}
        <div className="lg:col-span-8 crewos-surface rounded-2xl flex flex-col">
          {activeChannel ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>#{activeChannel.name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                      {activeChannel.kind === 'workspace'
                        ? 'All Workspace Staff'
                        : activeChannel.kind === 'department'
                          ? 'Department Only'
                          : activeChannel.kind}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{activeChannel.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  {postingMode !== 'everyone' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      <Lock className="w-3 h-3" />
                      {postingMode === 'admins' ? 'Admins Only' : 'Admins & Mods Only'}
                    </span>
                  )}
                  {isModeratorHere && (
                    <>
                      <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {isAdmin
                          ? 'Admin'
                          : `Mod (${(actingMember.chatModerationScope || 'entire_workspace').replace(/_/g, ' ')})`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowChannelSettings((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-teal-500/50"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        Settings
                      </button>
                    </>
                  )}
                </div>
              </div>

              {showChannelSettings && isModeratorHere && (
                <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Who can send messages here?</p>
                    <p className="text-[11px] text-slate-500">
                      Enforced in both UI and Firestore Security Rules.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      {
                        key: 'everyone' as const,
                        label: 'Everyone in Channel',
                        roles: ['owner', 'admin', 'manager', 'employee', 'safety_officer'],
                        disabled: activeChannel.kind === 'announcement',
                      },
                      {
                        key: 'mods' as const,
                        label: 'Admins & Moderators Only',
                        roles: ['owner', 'admin', 'manager'],
                        disabled: false,
                      },
                      {
                        key: 'admins' as const,
                        label: 'Admins Only',
                        roles: ['owner', 'admin'],
                        disabled: !isAdmin,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => updateChannelSettings(activeChannel.id, { postRoles: opt.roles })}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-40 ${
                          postingMode === opt.key
                            ? 'bg-teal-500 text-slate-950 border-teal-500'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-teal-500/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[400px]">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">No messages in this channel yet.</p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border space-y-1.5 ${
                        m.pinned
                          ? 'border-teal-500/40 bg-teal-500/5'
                          : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">{m.authorName}</span>
                          {m.authorRole && (
                            <span className="text-slate-500 capitalize">· {m.authorRole}</span>
                          )}
                          {m.pinned && (
                            <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium">
                              <Pin className="w-3 h-3" /> Pinned
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5">
                          {isModeratorHere && !m.deleted && (
                            <>
                              <button
                                type="button"
                                onClick={() => togglePinMessage(activeChannel.id, m.id, !m.pinned)}
                                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-teal-500"
                              >
                                <Pin className="w-3 h-3" />
                                {m.pinned ? 'Unpin' : 'Pin'}
                              </button>
                              <button
                                type="button"
                                onClick={() => moderateDeleteMessage(activeChannel.id, m.id)}
                                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-500"
                              >
                                <Trash2 className="w-3 h-3" />
                                Remove
                              </button>
                            </>
                          )}
                          {canDraftTask && !m.deleted && (
                            <button
                              type="button"
                              disabled={draftingId === m.id}
                              onClick={() => handleDraftTaskFromMessage(m)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                            >
                              <Sparkles className="w-3 h-3" />
                              {draftingId === m.id ? 'Drafting...' : 'Draft Task'}
                            </button>
                          )}
                        </div>
                      </div>
                      {m.deleted ? (
                        <p className="text-xs italic text-slate-400">[Message removed by moderator]</p>
                      ) : (
                        <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                          {m.body}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800">
                {canPost ? (
                  <form onSubmit={handleSend} className="flex items-center gap-2.5">
                    <input
                      type="text"
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder={`Message #${activeChannel.name}...`}
                      maxLength={2000}
                      className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      disabled={sending || !body.trim()}
                      className="min-h-[44px] px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </form>
                ) : (
                  <div className="text-xs text-slate-500 py-2">
                    Read-only channel: Only organization leadership or scoped moderators can post in #{activeChannel.name}.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">Select a channel to view messages.</div>
          )}
        </div>
      </div>

      {/* Chat-to-Task Draft Confirmation Modal */}
      {taskDraft && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmDraftTask}
            className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Review Copilot Task Draft
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Draft-only extraction ({taskDraft.mode}). Confirm or edit before creating task.
                </p>
              </div>
              <button type="button" onClick={() => setTaskDraft(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Title</label>
                <input
                  type="text"
                  required
                  value={taskDraft.title}
                  onChange={(e) => setTaskDraft({ ...taskDraft, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Description</label>
                <textarea
                  rows={2}
                  value={taskDraft.description}
                  onChange={(e) => setTaskDraft({ ...taskDraft, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <select
                  value={taskDraft.workspaceId}
                  onChange={(e) => setTaskDraft({ ...taskDraft, workspaceId: e.target.value })}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
                <select
                  value={taskDraft.assigneeMemberId}
                  onChange={(e) => setTaskDraft({ ...taskDraft, assigneeMemberId: e.target.value })}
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
                  value={taskDraft.dueDate}
                  onChange={(e) => setTaskDraft({ ...taskDraft, dueDate: e.target.value })}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTaskDraft(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Discard Draft
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                Confirm &amp; Create Task
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
