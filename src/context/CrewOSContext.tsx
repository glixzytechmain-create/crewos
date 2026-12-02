import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import confetti from 'canvas-confetti';
import {
  auth,
  db,
  formatFirebaseAuthError,
  generateWorkspaceCode8,
  getAuthHeader,
  handleFirestoreError,
  isEmailPasswordDisabledError,
  OperationType,
  provisionEmployeeAuthAccount,
  signInWithEmail,
  signInWithGoogle,
  signOutCrewOS,
  signUpAdminWithEmail,
  testFirestoreConnection,
} from '../lib/firebase';
import { getMemberBalance, validateLeaveSubmission } from '../lib/leaveMath';
import type {
  AttendanceEvent,
  AttendanceSession,
  AuditLog,
  Channel,
  ChatModerationScope,
  ChecklistItem,
  Department,
  GeofenceZone,
  LeaveCategory,
  LeaveLedgerEntry,
  LeaveRequest,
  ManagerKeyRequest,
  MemberPermission,
  Organization,
  OrgInvite,
  OrgMember,
  OrgRole,
  ProvisionedEmployeeReceipt,
  Shift,
  Task,
  Team,
  Workspace,
  WorkspaceCodeIndex,
  WorkstationResource,
} from '../types/crewos';

export type SurfaceMode = 'employee' | 'manager' | 'admin';

export interface ToastNotice {
  id: string;
  tone: 'success' | 'error' | 'info' | 'warning';
  text: string;
}

export interface UserOrgSummary {
  orgId: string;
  name: string;
  role: OrgRole;
}

export interface ParsedInviteLink {
  orgId: string;
  inviteId: string;
  rawToken: string;
}

interface UserProfileDoc {
  uid: string;
  displayName: string;
  avatarInitials: string;
  activeOrgId?: string;
  orgIds: string[];
}

interface WorkspaceLoginResult {
  ok: boolean;
  error?: string;
  emailPasswordDisabled?: boolean;
  needsDepartmentSelection?: boolean;
}

interface AdminAuthResult {
  ok: boolean;
  error?: string;
  emailPasswordDisabled?: boolean;
}

interface EnrollEmployeeResult {
  ok: boolean;
  receipt?: ProvisionedEmployeeReceipt;
  error?: string;
  emailPasswordDisabled?: boolean;
}

interface CrewOSContextValue {
  user: User | null;
  authReady: boolean;
  profileReady: boolean;
  firestoreConnected: boolean;
  loadingOrg: boolean;
  orgError: string | null;
  darkMode: boolean;
  toggleDarkMode: () => void;

  // Multi-Org & Workspace / Department Session State
  userProfile: UserProfileDoc | null;
  userOrgs: UserOrgSummary[];
  activeOrgId: string;
  sessionWorkspaceId: string;
  activeDepartmentId: string;
  needsDepartmentSession: boolean;
  selectDepartmentSession: (departmentId: string) => void;
  clearDepartmentSession: () => void;
  playRoleWorkspaceId: string; // 'all' or specific workspaceId for Admin Play the Role
  setPlayRoleWorkspaceId: (wsId: string) => void;

  pendingInviteFromUrl: ParsedInviteLink | null;
  clearPendingInviteFromUrl: () => void;
  showOrgOnboarding: boolean;
  setShowOrgOnboarding: (open: boolean) => void;

  // Tenant Data (100% Real Firestore)
  org: Organization | null;
  members: OrgMember[];
  departments: Department[];
  teams: Team[];
  workspaces: Workspace[];
  invites: OrgInvite[];
  managerKeyRequests: ManagerKeyRequest[];
  attendanceSessions: AttendanceSession[];
  attendanceEvents: AttendanceEvent[];
  leaveRequests: LeaveRequest[];
  leaveLedgers: LeaveLedgerEntry[];
  shifts: Shift[];
  tasks: Task[];
  channels: Channel[];
  resources: WorkstationResource[];
  auditLogs: AuditLog[];

  // Authenticated Member & Strict Permission Gates
  actingMember: OrgMember | null;
  isAdmin: boolean;
  hasAnyDelegatedPerks: boolean;
  hasPerk: (perk: MemberPermission) => boolean;
  surface: SurfaceMode;
  setSurface: (s: SurfaceMode) => void;

  // Dedicated Auth Flows (Admin Portal vs Workspace Login)
  loginAdminWithGoogle: () => Promise<AdminAuthResult>;
  loginAdminWithEmail: (email: string, password: string) => Promise<AdminAuthResult>;
  signUpAdminWithEmailFlow: (fullName: string, email: string, password: string) => Promise<AdminAuthResult>;
  loginWorkspaceAccount: (params: {
    workspaceCode8: string;
    email: string;
    password: string;
  }) => Promise<WorkspaceLoginResult>;
  logout: () => Promise<void>;

  createOrganization: (params: {
    orgName: string;
    timezone: string;
    ownerTitle: string;
    workingWeek: string[];
    firstWorkspaceName?: string;
    firstWorkspaceAddress?: string;
    firstWorkspaceLat?: number;
    firstWorkspaceLng?: number;
    firstWorkspaceRadiusMeters?: number;
    extraLocations?: Array<{
      name: string;
      centerLat: number;
      centerLng: number;
      radiusMeters: number;
    }>;
  }) => Promise<{ ok: boolean; orgId?: string; workspaceCode8?: string; error?: string }>;
  switchOrganization: (orgId: string) => Promise<void>;
  acceptInvite: (params: {
    orgId: string;
    inviteId: string;
    rawToken: string;
    fullName: string;
    title: string;
  }) => Promise<{ ok: boolean; error?: string }>;

  // Notifications
  toasts: ToastNotice[];
  pushToast: (tone: ToastNotice['tone'], text: string) => void;
  dismissToast: (id: string) => void;

  // Audit
  writeAuditLog: (params: {
    action: string;
    targetType: string;
    targetId: string;
    summary: string;
    severity?: 'info' | 'warning' | 'security';
  }) => Promise<void>;

  // Org, Dynamic Departments, Employee Provisioning & Perks
  updateOrgSettings: (
    patch: Partial<
      Pick<
        Organization,
        | 'name'
        | 'timezone'
        | 'locale'
        | 'workingWeek'
        | 'requirePinOnClockOut'
        | 'gracePeriodMinutes'
        | 'roundingPolicy'
        | 'holidays'
        | 'blackoutDates'
      >
    >
  ) => Promise<void>;
  createDepartment: (params: {
    workspaceId: string;
    name: string;
    description?: string;
    accentColor: string;
    leadMemberId?: string;
    parentDepartmentId?: string;
  }) => Promise<void>;
  updateDepartment: (
    departmentId: string,
    patch: Partial<
      Pick<Department, 'name' | 'description' | 'accentColor' | 'leadMemberId' | 'workspaceId' | 'parentDepartmentId' | 'status'>
    >
  ) => Promise<void>;
  deleteDepartment: (departmentId: string) => Promise<void>;
  completeMyOnboarding: (params: { phone?: string; emergencyContact: string }) => Promise<{ ok: boolean; error?: string }>;
  createTeam: (name: string, department: string, leadMemberId: string) => Promise<void>;

  enrollEmployeeAccount: (params: {
    displayName: string;
    email: string;
    tempPassword: string;
    whatsappPhone: string;
    title: string;
    workspaceIds: string[];
    departmentIds: string[];
    permissions: MemberPermission[];
    chatModerationScope?: ChatModerationScope;
    chatModerationDepartmentIds?: string[];
    primaryManagerId: string;
  }) => Promise<EnrollEmployeeResult>;

  updateMemberAssignments: (
    memberId: string,
    patch: Partial<
      Pick<
        OrgMember,
        | 'role'
        | 'status'
        | 'teamIds'
        | 'departmentIds'
        | 'workspaceIds'
        | 'managerIds'
        | 'primaryManagerId'
        | 'permissions'
        | 'chatModerationScope'
        | 'chatModerationDepartmentIds'
        | 'title'
        | 'whatsappPhone'
      >
    >
  ) => Promise<void>;
  createInvite: (params: {
    targetRole: Exclude<OrgRole, 'owner'>;
    targetEmail: string;
    teamIds: string[];
    workspaceIds: string[];
    primaryManagerId: string;
    expiresHours: number;
  }) => Promise<{ inviteId: string; rawToken: string; shareUrl: string; inviteCode: string }>;
  revokeInvite: (inviteId: string) => Promise<void>;

  // Workspaces (Auto 8-Digit Workspace ID) & Geofences
  createWorkspace: (params: {
    name: string;
    code: string;
    address: string;
    timezone: string;
    centerLat: number;
    centerLng: number;
    radiusMeters: number;
    extraLocations?: Array<{
      name: string;
      centerLat: number;
      centerLng: number;
      radiusMeters: number;
    }>;
  }) => Promise<{ ok: boolean; workspaceCode8?: string }>;
  ensureWorkspaceCode8: (workspaceId: string) => Promise<string | null>;
  updateWorkspaceGeofences: (workspaceId: string, geofences: GeofenceZone[]) => Promise<void>;

  // Attendance Events & Sessions
  recordAttendanceEvent: (params: {
    sessionId?: string;
    employeeId: string;
    workspaceId: string;
    eventType: AttendanceEvent['eventType'];
    reason?: string;
    distanceMeters?: number;
    accuracyMeters?: number;
    serverTimestampIso?: string;
  }) => Promise<void>;
  persistManagerKeyRequest: (req: Omit<ManagerKeyRequest, 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateManagerKeyRequest: (
    challengeId: string,
    patch: Partial<Pick<ManagerKeyRequest, 'status' | 'attempts' | 'expiresAtIso'>>
  ) => Promise<void>;
  createAttendanceSession: (session: Omit<AttendanceSession, 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateAttendanceSession: (
    sessionId: string,
    patch: Partial<Pick<AttendanceSession, 'status' | 'clockOutAt' | 'breakStartedAt' | 'breakMinutes' | 'overrideReason'>>
  ) => Promise<void>;
  reviewAttendanceCorrection: (params: {
    correctionEventId: string;
    decision: 'approved' | 'rejected';
    reviewerNote: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  manualAttendanceOverride: (params: {
    employeeId: string;
    workspaceId: string;
    action: 'clock_in' | 'clock_out';
    reason: string;
  }) => Promise<{ ok: boolean; error?: string }>;

  // Leave & Atomic Ledger Transactions
  submitLeaveRequest: (params: {
    category: LeaveCategory;
    startDate: string;
    endDate: string;
    isPartialDay: boolean;
    hours?: number;
    privateReason: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  decideLeaveRequest: (
    requestId: string,
    decision: 'approved' | 'rejected' | 'changes_requested' | 'cancelled',
    reviewerComment: string
  ) => Promise<{ ok: boolean; error?: string }>;
  readPrivateLeaveReason: (requestId: string) => Promise<string | null>;

  // Shifts
  createShift: (params: {
    title: string;
    workspaceId: string;
    teamId: string;
    assignedMemberId: string;
    date: string;
    startTime: string;
    endTime: string;
    breakMinutes: number;
    status: 'draft' | 'published';
  }) => Promise<{ ok: boolean; error?: string }>;
  updateShiftStatus: (shiftId: string, status: Shift['status'], assignedMemberId?: string) => Promise<void>;

  // Tasks
  createTask: (params: {
    title: string;
    description: string;
    priority: Task['priority'];
    workspaceId: string;
    teamId?: string;
    assigneeMemberId: string;
    dueDate: string;
    checklistLabels: string[];
  }) => Promise<void>;
  updateTaskProgress: (
    taskId: string,
    status: Task['status'],
    checklistItems: ChecklistItem[],
    verificationComment?: string
  ) => Promise<void>;

  // Channels & Smart Community Funnel
  canModerateChannel: (channel: Channel) => boolean;
  createChannel: (params: {
    name: string;
    kind: Channel['kind'];
    description: string;
    scopeId?: string;
    workspaceId?: string;
  }) => Promise<void>;
  updateChannelSettings: (
    channelId: string,
    patch: Partial<Pick<Channel, 'name' | 'description' | 'postRoles'>>
  ) => Promise<void>;
  togglePinMessage: (channelId: string, messageId: string, pinned: boolean) => Promise<void>;
  moderateDeleteMessage: (channelId: string, messageId: string) => Promise<void>;
  ensureSmartFunnelChannels: () => Promise<void>;

  // Workstation Hub Resources
  createResource: (
    params: Omit<WorkstationResource, 'id' | 'orgId' | 'createdAt' | 'updatedAt' | 'ownerMemberId' | 'brokenReported'>
  ) => Promise<void>;
  toggleResourceActive: (resourceId: string, active: boolean) => Promise<void>;
  reportBrokenResource: (resourceId: string) => Promise<void>;
}

const CrewOSContext = createContext<CrewOSContextValue | null>(null);

const SESSION_WS_KEY = 'crewos_session_ws_id';
const SESSION_DEPT_KEY = 'crewos_session_dept_id';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'crew-org';
}

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/);
  return (
    parts
      .map((p) => p[0] || '')
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U'
  );
}

export function parseInviteCode(raw: string): ParsedInviteLink | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  let code = cleaned;
  try {
    if (cleaned.includes('invite=')) {
      const url = new URL(cleaned.startsWith('http') ? cleaned : `https://crewos.local/?${cleaned.split('?').pop()}`);
      code = url.searchParams.get('invite') || cleaned;
    }
  } catch {
    // fallback to colon parsing
  }
  const parts = code.split(':');
  if (parts.length !== 3) return null;
  const [orgId, inviteId, rawToken] = parts.map((p) => p.trim());
  if (!orgId || !inviteId || !rawToken) return null;
  return { orgId, inviteId, rawToken };
}

async function allocateUniqueWorkspaceCode8(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const candidate = generateWorkspaceCode8();
    try {
      const snap = await getDoc(doc(db, 'workspaceCodes', candidate));
      if (!snap.exists()) return candidate;
    } catch {
      return candidate;
    }
  }
  return generateWorkspaceCode8();
}

export function CrewOSProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState(true);
  const [loadingOrg, setLoadingOrg] = useState(false);
  const [orgError, setOrgError] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem('crewos_theme');
    return saved ? saved === 'dark' : true;
  });

  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [userOrgs, setUserOrgs] = useState<UserOrgSummary[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string>('');
  const [verifiedOrgId, setVerifiedOrgId] = useState<string>('');
  const [showOrgOnboarding, setShowOrgOnboarding] = useState(false);

  // Track every active Firestore onSnapshot unsubscribe so logout() can tear them down
  // synchronously BEFORE Firebase Auth revokes the token (preventing permission error storms).
  const activeUnsubsRef = useRef<Set<() => void>>(new Set());

  const trackUnsub = useCallback((unsub: () => void) => {
    activeUnsubsRef.current.add(unsub);
    return () => {
      activeUnsubsRef.current.delete(unsub);
      unsub();
    };
  }, []);

  const detachAllListeners = useCallback(() => {
    activeUnsubsRef.current.forEach((unsub) => {
      try {
        unsub();
      } catch {
        // Ignore already-closed listener
      }
    });
    activeUnsubsRef.current.clear();
  }, []);

  const [sessionWorkspaceId, setSessionWorkspaceId] = useState<string>(() =>
    typeof window !== 'undefined' ? window.sessionStorage.getItem(SESSION_WS_KEY) || '' : ''
  );
  const [activeDepartmentId, setActiveDepartmentId] = useState<string>(() =>
    typeof window !== 'undefined' ? window.sessionStorage.getItem(SESSION_DEPT_KEY) || '' : ''
  );
  const [playRoleWorkspaceId, setPlayRoleWorkspaceId] = useState<string>('all');

  const [pendingInviteFromUrl, setPendingInviteFromUrl] = useState<ParsedInviteLink | null>(() => {
    if (typeof window === 'undefined') return null;
    const param = new URLSearchParams(window.location.search).get('invite');
    return param ? parseInviteCode(param) : null;
  });

  const clearPendingInviteFromUrl = useCallback(() => {
    setPendingInviteFromUrl(null);
    if (typeof window !== 'undefined' && window.location.search.includes('invite=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, []);

  // Tenant data
  const [org, setOrg] = useState<Organization | null>(null);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [invites, setInvites] = useState<OrgInvite[]>([]);
  const [managerKeyRequests, setManagerKeyRequests] = useState<ManagerKeyRequest[]>([]);
  const [attendanceSessions, setAttendanceSessions] = useState<AttendanceSession[]>([]);
  const [attendanceEvents, setAttendanceEvents] = useState<AttendanceEvent[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [leaveLedgers, setLeaveLedgers] = useState<LeaveLedgerEntry[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [resources, setResources] = useState<WorkstationResource[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [surface, setSurface] = useState<SurfaceMode>('admin');
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const pushToast = useCallback((tone: ToastNotice['tone'], text: string) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('crewos_theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('crewos_theme', 'light');
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((d) => !d), []);

  // Startup connection & auth listener
  useEffect(() => {
    testFirestoreConnection().then(setFirestoreConnected);
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setUserProfile(null);
        setUserOrgs([]);
        setActiveOrgId('');
        setVerifiedOrgId('');
        setOrg(null);
        setMembers([]);
        setDepartments([]);
        setWorkspaces([]);
        setSessionWorkspaceId('');
        setActiveDepartmentId('');
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(SESSION_WS_KEY);
          window.sessionStorage.removeItem(SESSION_DEPT_KEY);
        }
        setProfileReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Load real /users/{uid} profile
  useEffect(() => {
    if (!authReady || !user) return;
    setProfileReady(false);
    const userRef = doc(db, 'users', user.uid);
    const unsub = trackUnsub(
      onSnapshot(
        userRef,
        (snap) => {
          // Ignore local latency-compensated snapshots while an org creation WriteBatch
          // is still in flight; otherwise subcollection listeners fire before userLinks/{uid}
          // exists on the server and fail with Missing or insufficient permissions.
          if (snap.metadata.hasPendingWrites) {
            return;
          }
          if (snap.exists()) {
            const raw = snap.data() as Partial<UserProfileDoc>;
            const orgIds = Array.isArray(raw.orgIds)
              ? raw.orgIds
              : raw.activeOrgId
                ? [raw.activeOrgId]
                : [];
            const profile: UserProfileDoc = {
              uid: user.uid,
              displayName: raw.displayName || user.displayName || 'Crew Member',
              avatarInitials: raw.avatarInitials || getInitials(user.displayName || 'U'),
              activeOrgId: raw.activeOrgId || orgIds[0] || '',
              orgIds,
            };
            setUserProfile(profile);
            setActiveOrgId((prev) => {
              if (prev && orgIds.includes(prev)) return prev;
              return profile.activeOrgId || orgIds[0] || '';
            });
          } else {
            setUserProfile(null);
            setActiveOrgId('');
          }
          setProfileReady(true);
        },
        (err) => {
          if (!auth.currentUser) return;
          console.error('User profile listener error:', err);
          setProfileReady(true);
        }
      )
    );
    return () => unsub();
  }, [authReady, user, trackUnsub]);

  // Resolve lightweight summaries for all orgs the user belongs to
  useEffect(() => {
    if (!user || !userProfile || userProfile.orgIds.length === 0) {
      setUserOrgs([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const summaries: UserOrgSummary[] = [];
      for (const oid of userProfile.orgIds) {
        try {
          const [orgSnap, linkSnap] = await Promise.all([
            getDoc(doc(db, 'orgs', oid)),
            getDoc(doc(db, `orgs/${oid}/userLinks/${user.uid}`)),
          ]);
          if (orgSnap.exists() && linkSnap.exists() && linkSnap.data().status === 'active') {
            summaries.push({
              orgId: oid,
              name: String(orgSnap.data().name || oid),
              role: linkSnap.data().role as OrgRole,
            });
          }
        } catch {
          // Skip orgs where membership was offboarded
        }
      }
      if (!cancelled) {
        setUserOrgs(summaries);
        if (summaries.length === 0) {
          setActiveOrgId('');
        } else if (!summaries.some((s) => s.orgId === activeOrgId)) {
          setActiveOrgId(summaries[0].orgId);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, userProfile, activeOrgId]);

  // Master Gate Verification: confirm orgs/{activeOrgId}/userLinks/{uid} is committed & active
  // on the server BEFORE attaching any subcollection listeners (prevents race/offboarded errors).
  useEffect(() => {
    if (!authReady || !user || !profileReady || !activeOrgId) {
      setVerifiedOrgId('');
      return;
    }

    setVerifiedOrgId('');
    setLoadingOrg(true);
    setOrgError(null);

    const linkRef = doc(db, `orgs/${activeOrgId}/userLinks/${user.uid}`);
    const unsub = trackUnsub(
      onSnapshot(
        linkRef,
        (snap) => {
          // Wait for server confirmation if write batch is still committing
          if (snap.metadata.hasPendingWrites) {
            return;
          }
          if (snap.exists() && snap.data()?.status === 'active') {
            setVerifiedOrgId(activeOrgId);
            setOrgError(null);
          } else {
            setVerifiedOrgId('');
            setOrg(null);
            setLoadingOrg(false);
          }
        },
        (err) => {
          if (!auth.currentUser) return;
          console.error(`Membership verification error on orgs/${activeOrgId}/userLinks/${user.uid}:`, err);
          setVerifiedOrgId('');
          setLoadingOrg(false);
        }
      )
    );

    return () => unsub();
  }, [authReady, user, profileReady, activeOrgId, trackUnsub]);

  // Real-time Firestore listeners for the server-verified active organization
  useEffect(() => {
    if (!authReady || !user || !profileReady || !verifiedOrgId) {
      setOrg(null);
      setMembers([]);
      setDepartments([]);
      setTeams([]);
      setWorkspaces([]);
      setInvites([]);
      setManagerKeyRequests([]);
      setAttendanceSessions([]);
      setAttendanceEvents([]);
      setLeaveRequests([]);
      setLeaveLedgers([]);
      setShifts([]);
      setTasks([]);
      setChannels([]);
      setResources([]);
      setAuditLogs([]);
      if (!activeOrgId) {
        setLoadingOrg(false);
      }
      return;
    }

    setLoadingOrg(true);
    setOrgError(null);
    const base = `orgs/${verifiedOrgId}`;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      trackUnsub(
        onSnapshot(
          doc(db, 'orgs', verifiedOrgId),
          (snap) => {
            setOrg(snap.exists() ? (snap.data() as Organization) : null);
            setLoadingOrg(false);
          },
          (err) => {
            if (!auth.currentUser) return;
            setOrgError(err.message || 'Unable to access organization.');
            setLoadingOrg(false);
          }
        )
      )
    );

    const bindCollection = <T,>(
      subPath: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      ignorePermissionError = false,
      transform?: (raw: T) => T
    ) => {
      const fullPath = `${base}/${subPath}`;
      const q = query(collection(db, fullPath), where('orgId', '==', verifiedOrgId));
      const u = trackUnsub(
        onSnapshot(
          q,
          (snap) => {
            const rows = snap.docs.map((d) => {
              const data = d.data() as T;
              return transform ? transform(data) : data;
            });
            setter(rows);
          },
          (err) => {
            if (!auth.currentUser) {
              setter([]);
              return;
            }
            if (ignorePermissionError) {
              setter([]);
              return;
            }
            console.error(`Listener error on ${fullPath}:`, err);
            setOrgError(err.message || `Permission error reading ${subPath}`);
          }
        )
      );
      unsubs.push(u);
    };

    bindCollection<OrgMember>('members', setMembers, false, (m) => ({
      ...m,
      departmentIds: Array.isArray(m.departmentIds) ? m.departmentIds : [],
      permissions: Array.isArray(m.permissions) ? m.permissions : [],
      workspaceIds: Array.isArray(m.workspaceIds) ? m.workspaceIds : [],
      teamIds: Array.isArray(m.teamIds) ? m.teamIds : [],
      managerIds: Array.isArray(m.managerIds) ? m.managerIds : [],
    }));
    bindCollection<Department>('departments', setDepartments, true);
    bindCollection<Team>('teams', setTeams, true);
    bindCollection<Workspace>('workspaces', setWorkspaces, false, (w) => ({
      ...w,
      workspaceCode8: w.workspaceCode8 || '',
    }));
    bindCollection<OrgInvite>('invites', setInvites, true);
    bindCollection<ManagerKeyRequest>('managerKeyRequests', setManagerKeyRequests);
    bindCollection<AttendanceSession>('attendanceSessions', setAttendanceSessions);
    bindCollection<AttendanceEvent>('attendanceEvents', setAttendanceEvents);
    bindCollection<LeaveRequest>('leaveRequests', setLeaveRequests);
    bindCollection<LeaveLedgerEntry>('leaveLedgers', setLeaveLedgers);
    bindCollection<Shift>('shifts', setShifts);
    bindCollection<Task>('tasks', setTasks);
    bindCollection<Channel>('channels', setChannels);
    bindCollection<WorkstationResource>('resources', setResources);
    bindCollection<AuditLog>('auditLogs', setAuditLogs, true);

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, profileReady, verifiedOrgId, activeOrgId, trackUnsub]);

  // Authenticated member in active organization
  const actingMember = useMemo(() => {
    if (!user || members.length === 0) return null;
    return members.find((m) => m.userId === user.uid && m.status === 'active') ?? null;
  }, [user, members]);

  const isAdmin = useMemo(
    () => actingMember?.role === 'owner' || actingMember?.role === 'admin',
    [actingMember]
  );

  const hasAnyDelegatedPerks = useMemo(() => {
    if (isAdmin) return true;
    return Boolean(actingMember && actingMember.permissions.length > 0);
  }, [isAdmin, actingMember]);

  const hasPerk = useCallback(
    (perk: MemberPermission): boolean => {
      if (!actingMember) return false;
      if (actingMember.role === 'owner' || actingMember.role === 'admin') return true;
      return actingMember.permissions.includes(perk);
    },
    [actingMember]
  );

  // Determine whether a delegated manager must explicitly choose/confirm their department session
  const memberDepartments = useMemo(() => {
    if (!actingMember) return [];
    return departments.filter((d) => {
      const matchesWs = !sessionWorkspaceId || d.workspaceId === sessionWorkspaceId;
      return matchesWs && actingMember.departmentIds.includes(d.id);
    });
  }, [actingMember, departments, sessionWorkspaceId]);

  const needsDepartmentSession = useMemo(() => {
    if (!actingMember || isAdmin) return false;
    if (!hasAnyDelegatedPerks) return false;
    if (memberDepartments.length === 0) return false;
    if (activeDepartmentId && memberDepartments.some((d) => d.id === activeDepartmentId)) return false;
    return true;
  }, [actingMember, isAdmin, hasAnyDelegatedPerks, memberDepartments, activeDepartmentId]);

  const selectDepartmentSession = useCallback((departmentId: string) => {
    setActiveDepartmentId(departmentId);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(SESSION_DEPT_KEY, departmentId);
    }
  }, []);

  const clearDepartmentSession = useCallback(() => {
    setActiveDepartmentId('');
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(SESSION_DEPT_KEY);
    }
  }, []);

  // Automatically enforce surface strictly based on Admin vs Delegated Perks vs Employee (ZERO top-bar role switcher!)
  useEffect(() => {
    if (!actingMember) return;
    if (isAdmin) {
      setSurface('admin');
    } else if (hasAnyDelegatedPerks) {
      setSurface('manager');
    } else {
      setSurface('employee');
    }
  }, [actingMember, isAdmin, hasAnyDelegatedPerks]);

  // Dedicated Admin Auth Flows
  const loginAdminWithGoogle = useCallback(async (): Promise<AdminAuthResult> => {
    try {
      await signInWithGoogle();
      setSessionWorkspaceId('');
      setActiveDepartmentId('');
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(SESSION_WS_KEY);
        window.sessionStorage.removeItem(SESSION_DEPT_KEY);
      }
      return { ok: true };
    } catch (err) {
      const msg = formatFirebaseAuthError(err);
      pushToast('error', msg);
      return { ok: false, error: msg };
    }
  }, [pushToast]);

  const loginAdminWithEmail = useCallback(
    async (email: string, password: string): Promise<AdminAuthResult> => {
      try {
        await signInWithEmail(email, password);
        setSessionWorkspaceId('');
        setActiveDepartmentId('');
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(SESSION_WS_KEY);
          window.sessionStorage.removeItem(SESSION_DEPT_KEY);
        }
        return { ok: true };
      } catch (err) {
        const msg = formatFirebaseAuthError(err);
        return { ok: false, error: msg, emailPasswordDisabled: isEmailPasswordDisabledError(err) };
      }
    },
    []
  );

  const signUpAdminWithEmailFlow = useCallback(
    async (fullName: string, email: string, password: string): Promise<AdminAuthResult> => {
      try {
        await signUpAdminWithEmail(email, password, fullName);
        setSessionWorkspaceId('');
        setActiveDepartmentId('');
        return { ok: true };
      } catch (err) {
        const msg = formatFirebaseAuthError(err);
        return { ok: false, error: msg, emailPasswordDisabled: isEmailPasswordDisabledError(err) };
      }
    },
    []
  );

  // Dedicated Workspace Login (8-Digit Workspace ID + Email + Password — ZERO self-signup / Google)
  const loginWorkspaceAccount = useCallback(
    async (params: {
      workspaceCode8: string;
      email: string;
      password: string;
    }): Promise<WorkspaceLoginResult> => {
      const cleanCode = params.workspaceCode8.replace(/\D/g, '');
      if (cleanCode.length !== 8) {
        return { ok: false, error: 'Enter the exact 8-digit Workspace ID provided by your Admin.' };
      }

      try {
        const cred = await signInWithEmail(params.email, params.password);
        const uid = cred.user.uid;

        // 1. Resolve exact 8-digit Workspace ID
        const codeSnap = await getDoc(doc(db, 'workspaceCodes', cleanCode));
        if (!codeSnap.exists()) {
          await signOutCrewOS();
          return {
            ok: false,
            error: `Workspace ID ${cleanCode} was not found. Check the 8-digit code from your Admin.`,
          };
        }
        const codeData = codeSnap.data() as WorkspaceCodeIndex;
        if (codeData.status !== 'active') {
          await signOutCrewOS();
          return { ok: false, error: 'This workspace is currently inactive.' };
        }

        // 2. Verify active membership + workspace assignment inside that organization
        const linkSnap = await getDoc(doc(db, `orgs/${codeData.orgId}/userLinks/${uid}`));
        if (!linkSnap.exists() || linkSnap.data().status !== 'active') {
          await signOutCrewOS();
          return {
            ok: false,
            error: 'Your account is not active in this workspace. Contact your Workspace Admin.',
          };
        }

        const linkData = linkSnap.data() as {
          role: OrgRole;
          workspaceIds?: string[];
          departmentIds?: string[];
          permissions?: MemberPermission[];
        };
        const isTargetOrgAdmin = linkData.role === 'owner' || linkData.role === 'admin';
        const assignedWorkspaces = Array.isArray(linkData.workspaceIds) ? linkData.workspaceIds : [];

        if (!isTargetOrgAdmin && assignedWorkspaces.length > 0 && !assignedWorkspaces.includes(codeData.workspaceId)) {
          await signOutCrewOS();
          return {
            ok: false,
            error: `Your account is not assigned to Workspace ${cleanCode} (${codeData.workspaceName}).`,
          };
        }

        // 3. Upsert owner's own /users/{uid} index so real-time tenant streams attach immediately
        const userRef = doc(db, 'users', uid);
        const existingUserSnap = await getDoc(userRef);
        const displayName = (cred.user.displayName || params.email.split('@')[0] || 'Crew Member').slice(0, 120);
        const ts = serverTimestamp();

        if (existingUserSnap.exists()) {
          const prevOrgs = Array.isArray(existingUserSnap.data().orgIds)
            ? (existingUserSnap.data().orgIds as string[])
            : [];
          const nextOrgs = Array.from(new Set([...prevOrgs, codeData.orgId])).slice(0, 20);
          await updateDoc(userRef, {
            displayName,
            avatarInitials: getInitials(displayName),
            activeOrgId: codeData.orgId,
            orgIds: nextOrgs,
            updatedAt: ts,
          });
        } else {
          await setDoc(userRef, {
            uid,
            displayName,
            avatarInitials: getInitials(displayName),
            activeOrgId: codeData.orgId,
            orgIds: [codeData.orgId],
            createdAt: ts,
            updatedAt: ts,
          });
        }

        await setDoc(
          doc(db, `users/${uid}/private/profile`),
          {
            uid,
            email: cred.user.email || params.email.trim(),
            updatedAt: ts,
          },
          { merge: true }
        );

        // Lock workspace session & clear prior department selection so delegated managers choose department cleanly
        setSessionWorkspaceId(codeData.workspaceId);
        setActiveDepartmentId('');
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem(SESSION_WS_KEY, codeData.workspaceId);
          window.sessionStorage.removeItem(SESSION_DEPT_KEY);
        }
        setActiveOrgId(codeData.orgId);

        const hasPerks = isTargetOrgAdmin || (Array.isArray(linkData.permissions) && linkData.permissions.length > 0);
        const assignedDepts = Array.isArray(linkData.departmentIds) ? linkData.departmentIds : [];
        pushToast('success', `Signed into ${codeData.workspaceName} (${cleanCode}).`);

        return {
          ok: true,
          needsDepartmentSelection: !isTargetOrgAdmin && hasPerks && assignedDepts.length > 0,
        };
      } catch (err) {
        const msg = formatFirebaseAuthError(err);
        return {
          ok: false,
          error: msg,
          emailPasswordDisabled: isEmailPasswordDisabledError(err),
        };
      }
    },
    [pushToast]
  );

  const logout = useCallback(async () => {
    // Synchronously detach all Firestore listeners BEFORE revoking Firebase Auth token
    // so open streams never fire Missing or insufficient permissions errors during sign-out.
    detachAllListeners();
    setVerifiedOrgId('');
    setActiveOrgId('');
    setOrgError(null);
    setSessionWorkspaceId('');
    setActiveDepartmentId('');
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(SESSION_WS_KEY);
      window.sessionStorage.removeItem(SESSION_DEPT_KEY);
    }
    await signOutCrewOS();
  }, [detachAllListeners]);

  // Day-1 Production: Create a real organization + auto-generated 8-digit first workspace
  const createOrganization = useCallback(
    async (params: {
      orgName: string;
      timezone: string;
      ownerTitle: string;
      workingWeek: string[];
      firstWorkspaceName?: string;
      firstWorkspaceAddress?: string;
      firstWorkspaceLat?: number;
      firstWorkspaceLng?: number;
      firstWorkspaceRadiusMeters?: number;
      extraLocations?: Array<{
        name: string;
        centerLat: number;
        centerLng: number;
        radiusMeters: number;
      }>;
    }) => {
      if (!user) return { ok: false, error: 'You must be signed in.' };
      const cleanName = params.orgName.trim();
      if (cleanName.length < 2) {
        return { ok: false, error: 'Organization name must be at least 2 characters.' };
      }

      const newOrgId = makeId('org');
      const ownerMemberId = makeId('mem');
      const channelId = makeId('ch');
      const auditId = makeId('aud');
      const firstWsId = makeId('ws');
      const firstWsName = (params.firstWorkspaceName || `${cleanName} HQ`).trim().slice(0, 120);
      const firstWsCode8 = await allocateUniqueWorkspaceCode8();
      const firstWsCode = firstWsName
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 6)
        .toUpperCase() || 'HQ01';

      const ts = serverTimestamp();
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Founder').slice(0, 120);
      const existingOrgIds = userProfile?.orgIds ?? [];
      const nextOrgIds = Array.from(new Set([...existingOrgIds, newOrgId])).slice(0, 20);

      const batch = writeBatch(db);

      // 1. Organization root
      batch.set(doc(db, 'orgs', newOrgId), {
        id: newOrgId,
        name: cleanName.slice(0, 120),
        slug: makeSlug(cleanName),
        timezone: params.timezone || 'America/New_York',
        locale: 'en-US',
        workingWeek: params.workingWeek.length > 0 ? params.workingWeek : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        status: 'active',
        ownerUid: user.uid,
        requirePinOnClockOut: false,
        createdAt: ts,
        updatedAt: ts,
      });

      const primaryGeofence: GeofenceZone = {
        id: makeId('gf'),
        name: `${firstWsCode} Primary Location`,
        shape: 'circle',
        centerLat: typeof params.firstWorkspaceLat === 'number' && Number.isFinite(params.firstWorkspaceLat) ? params.firstWorkspaceLat : 37.7749,
        centerLng: typeof params.firstWorkspaceLng === 'number' && Number.isFinite(params.firstWorkspaceLng) ? params.firstWorkspaceLng : -122.4194,
        radiusMeters: Math.max(20, Math.min(2000, Number(params.firstWorkspaceRadiusMeters) || 120)),
        active: true,
      };
      const additionalGeofences: GeofenceZone[] = (params.extraLocations ?? [])
        .filter((loc) => Number.isFinite(loc.centerLat) && Number.isFinite(loc.centerLng))
        .slice(0, 9)
        .map((loc, idx) => ({
          id: makeId(`gf${idx}`),
          name: (loc.name.trim() || `${firstWsCode} Location ${idx + 2}`).slice(0, 60),
          shape: 'circle',
          centerLat: loc.centerLat,
          centerLng: loc.centerLng,
          radiusMeters: Math.max(20, Math.min(2000, Number(loc.radiusMeters) || 100)),
          active: true,
        }));

      // 2. First Workspace with Auto-Generated 8-Digit Workspace ID & multi-location geofences
      batch.set(doc(db, `orgs/${newOrgId}/workspaces/${firstWsId}`), {
        id: firstWsId,
        orgId: newOrgId,
        name: firstWsName,
        code: firstWsCode,
        workspaceCode8: firstWsCode8,
        address: (params.firstWorkspaceAddress || 'Primary Physical Site').trim().slice(0, 240),
        timezone: params.timezone || 'America/New_York',
        operatingHours: 'Mon–Fri 08:00 – 19:00',
        emergencyInfo: 'Contact workspace supervisor or local emergency services.',
        status: 'active',
        geofences: [primaryGeofence, ...additionalGeofences],
        createdAt: ts,
        updatedAt: ts,
      });

      // 3. Exact-ID 8-digit Workspace Code lookup index
      batch.set(doc(db, `workspaceCodes/${firstWsCode8}`), {
        code8: firstWsCode8,
        orgId: newOrgId,
        workspaceId: firstWsId,
        workspaceName: firstWsName,
        orgName: cleanName.slice(0, 120),
        status: 'active',
        updatedAt: ts,
      });

      // 4. Master Gate userLink
      batch.set(doc(db, `orgs/${newOrgId}/userLinks/${user.uid}`), {
        orgId: newOrgId,
        userId: user.uid,
        memberId: ownerMemberId,
        role: 'owner',
        status: 'active',
        workspaceIds: [firstWsId],
        departmentIds: [],
        permissions: [],
        updatedAt: ts,
      });

      // 5. Real Owner Member record
      batch.set(doc(db, `orgs/${newOrgId}/members/${ownerMemberId}`), {
        id: ownerMemberId,
        orgId: newOrgId,
        userId: user.uid,
        email: user.email || '',
        displayName,
        title: (params.ownerTitle.trim() || 'Founder & Operations Owner').slice(0, 100),
        role: 'owner',
        status: 'active',
        teamIds: [],
        departmentIds: [],
        workspaceIds: [firstWsId],
        managerIds: [],
        primaryManagerId: '',
        permissions: [],
        annualLeaveBalance: 15,
        sickLeaveBalance: 10,
        personalLeaveBalance: 5,
        createdBy: user.uid,
        createdAt: ts,
        updatedAt: ts,
      });

      // 6. Official announcements channel + Main Workspace Chat (Smart Funnel)
      batch.set(doc(db, `orgs/${newOrgId}/channels/${channelId}`), {
        id: channelId,
        orgId: newOrgId,
        name: 'announcements',
        kind: 'announcement',
        description: 'Official organization updates (Admins & delegated leads only).',
        postRoles: ['owner', 'admin', 'manager'],
        memberIds: [ownerMemberId],
        createdAt: ts,
        updatedAt: ts,
      });

      const firstWsChannelId = makeId('ch');
      batch.set(doc(db, `orgs/${newOrgId}/channels/${firstWsChannelId}`), {
        id: firstWsChannelId,
        orgId: newOrgId,
        name: `${firstWsCode.toLowerCase()}-main-chat`,
        kind: 'workspace',
        scopeId: firstWsId,
        workspaceId: firstWsId,
        description: `Main workspace chat for all staff in ${firstWsName} across departments.`,
        postRoles: ['owner', 'admin', 'manager', 'employee', 'safety_officer'],
        memberIds: [ownerMemberId],
        createdAt: ts,
        updatedAt: ts,
      });

      // 7. Initial immutable audit log entry
      batch.set(doc(db, `orgs/${newOrgId}/auditLogs/${auditId}`), {
        id: auditId,
        orgId: newOrgId,
        actorUid: user.uid,
        actorMemberId: ownerMemberId,
        actorName: displayName,
        action: 'org.created',
        targetType: 'organization',
        targetId: newOrgId,
        summary: `Initialized "${cleanName}" with workspace "${firstWsName}" (8-digit ID: ${firstWsCode8}).`,
        severity: 'security',
        createdAt: ts,
      });

      // 8. User root index + isolated private profile
      const userDocRef = doc(db, 'users', user.uid);
      if (userProfile) {
        batch.update(userDocRef, {
          displayName,
          avatarInitials: getInitials(displayName),
          activeOrgId: newOrgId,
          orgIds: nextOrgIds,
          updatedAt: ts,
        });
      } else {
        batch.set(userDocRef, {
          uid: user.uid,
          displayName,
          avatarInitials: getInitials(displayName),
          activeOrgId: newOrgId,
          orgIds: nextOrgIds,
          createdAt: ts,
          updatedAt: ts,
        });
      }

      batch.set(
        doc(db, `users/${user.uid}/private/profile`),
        {
          uid: user.uid,
          email: user.email || 'admin@crewos.app',
          updatedAt: ts,
        },
        { merge: true }
      );

      try {
        await batch.commit();
        setActiveOrgId(newOrgId);
        setSurface('admin');
        setShowOrgOnboarding(false);
        confetti({
          particleCount: 55,
          spread: 65,
          origin: { y: 0.65 },
          colors: ['#14b8a6', '#38bdf8', '#f59e0b'],
        });
        pushToast('success', `${cleanName} launched! First Workspace ID: ${firstWsCode8}`);
        return { ok: true, orgId: newOrgId, workspaceCode8: firstWsCode8 };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to create organization.';
        pushToast('error', msg);
        return { ok: false, error: msg };
      }
    },
    [user, userProfile, pushToast]
  );

  // Switch active organization (Admin multi-org switcher)
  const switchOrganization = useCallback(
    async (orgId: string) => {
      if (!user || !orgId) return;
      setActiveOrgId(orgId);
      setPlayRoleWorkspaceId('all');
      setShowOrgOnboarding(false);
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          activeOrgId: orgId,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Local switch still takes effect
      }
    },
    [user]
  );

  // Legacy single-use invite acceptance (kept intact for Admin invite links)
  const acceptInvite = useCallback(
    async (params: {
      orgId: string;
      inviteId: string;
      rawToken: string;
      fullName: string;
      title: string;
    }) => {
      if (!user) return { ok: false, error: 'Sign in first to accept an invite.' };
      try {
        const inviteRef = doc(db, `orgs/${params.orgId}/invites/${params.inviteId}`);
        const inviteSnap = await getDoc(inviteRef);
        if (!inviteSnap.exists()) {
          return { ok: false, error: 'Invite not found or access denied.' };
        }
        const invite = inviteSnap.data() as OrgInvite;
        if (invite.status !== 'pending') {
          return { ok: false, error: `Invite is no longer active (${invite.status}).` };
        }
        if (new Date(invite.expiresAt).getTime() < Date.now()) {
          return { ok: false, error: 'This invite link has expired.' };
        }
        if (invite.targetEmail && invite.targetEmail.toLowerCase() !== (user.email || '').toLowerCase()) {
          return {
            ok: false,
            error: `This invite is locked to ${invite.targetEmail}. You are signed in as ${user.email}.`,
          };
        }

        const headers = await getAuthHeader();
        const verifyResp = await fetch('/api/invites/verify-token', {
          method: 'POST',
          headers,
          body: JSON.stringify({ rawToken: params.rawToken, expectedHash: invite.tokenHash }),
        });
        const verifyData = (await verifyResp.json()) as { valid?: boolean };
        if (!verifyResp.ok || !verifyData.valid) {
          return { ok: false, error: 'Cryptographic invite token verification failed.' };
        }

        const newMemberId = makeId('mem');
        const auditId = makeId('aud');
        const ts = serverTimestamp();
        const displayName = (params.fullName.trim() || user.displayName || 'Crew Member').slice(0, 120);
        const existingOrgIds = userProfile?.orgIds ?? [];
        const nextOrgIds = Array.from(new Set([...existingOrgIds, params.orgId])).slice(0, 20);

        const batch = writeBatch(db);
        batch.update(inviteRef, { status: 'accepted', updatedAt: ts });
        batch.set(doc(db, `orgs/${params.orgId}/userLinks/${user.uid}`), {
          orgId: params.orgId,
          userId: user.uid,
          memberId: newMemberId,
          role: invite.targetRole,
          status: 'active',
          workspaceIds: invite.workspaceIds || [],
          departmentIds: [],
          permissions: [],
          inviteId: params.inviteId,
          updatedAt: ts,
        });
        batch.set(doc(db, `orgs/${params.orgId}/members/${newMemberId}`), {
          id: newMemberId,
          orgId: params.orgId,
          userId: user.uid,
          email: user.email || '',
          displayName,
          title: (params.title.trim() || 'Crew Member').slice(0, 100),
          role: invite.targetRole,
          status: 'active',
          teamIds: invite.teamIds || [],
          departmentIds: [],
          workspaceIds: invite.workspaceIds || [],
          managerIds: invite.primaryManagerId ? [invite.primaryManagerId] : [],
          primaryManagerId: invite.primaryManagerId || '',
          permissions: [],
          annualLeaveBalance: 12,
          sickLeaveBalance: 8,
          personalLeaveBalance: 3,
          createdAt: ts,
          updatedAt: ts,
        });
        batch.set(doc(db, `orgs/${params.orgId}/auditLogs/${auditId}`), {
          id: auditId,
          orgId: params.orgId,
          actorUid: user.uid,
          actorMemberId: newMemberId,
          actorName: displayName,
          action: 'invite.accepted',
          targetType: 'member',
          targetId: newMemberId,
          summary: `${displayName} joined via invite (${params.inviteId}).`,
          severity: 'security',
          createdAt: ts,
        });

        const userDocRef = doc(db, 'users', user.uid);
        if (userProfile) {
          batch.update(userDocRef, {
            displayName,
            avatarInitials: getInitials(displayName),
            activeOrgId: params.orgId,
            orgIds: nextOrgIds,
            updatedAt: ts,
          });
        } else {
          batch.set(userDocRef, {
            uid: user.uid,
            displayName,
            avatarInitials: getInitials(displayName),
            activeOrgId: params.orgId,
            orgIds: nextOrgIds,
            createdAt: ts,
            updatedAt: ts,
          });
        }
        batch.set(
          doc(db, `users/${user.uid}/private/profile`),
          { uid: user.uid, email: user.email || 'user@crewos.app', updatedAt: ts },
          { merge: true }
        );

        await batch.commit();
        clearPendingInviteFromUrl();
        setActiveOrgId(params.orgId);
        setShowOrgOnboarding(false);
        pushToast('success', 'Welcome aboard!');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to accept invite.';
        pushToast('error', msg);
        return { ok: false, error: msg };
      }
    },
    [user, userProfile, clearPendingInviteFromUrl, pushToast]
  );

  // Append-only Audit Log writer
  const writeAuditLog = useCallback(
    async (params: {
      action: string;
      targetType: string;
      targetId: string;
      summary: string;
      severity?: 'info' | 'warning' | 'security';
    }) => {
      if (!user || !actingMember || !activeOrgId) return;
      const logId = makeId('aud');
      const path = `orgs/${activeOrgId}/auditLogs/${logId}`;
      try {
        await setDoc(doc(db, path), {
          id: logId,
          orgId: activeOrgId,
          actorUid: user.uid,
          actorMemberId: actingMember.id,
          actorName: actingMember.displayName,
          action: params.action,
          targetType: params.targetType,
          targetId: params.targetId,
          summary: params.summary.slice(0, 400),
          severity: params.severity ?? 'info',
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, actingMember, activeOrgId]
  );

  // Org Settings
  const updateOrgSettings = useCallback(
    async (
      patch: Partial<
        Pick<
          Organization,
          | 'name'
          | 'timezone'
          | 'locale'
          | 'workingWeek'
          | 'requirePinOnClockOut'
          | 'gracePeriodMinutes'
          | 'roundingPolicy'
          | 'holidays'
          | 'blackoutDates'
        >
      >
    ) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}`;
      try {
        await updateDoc(doc(db, path), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'org.settings_updated',
          targetType: 'organization',
          targetId: activeOrgId,
          summary: `Updated organization settings (${Object.keys(patch).join(', ')}).`,
        });
        pushToast('success', 'Organization settings saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, writeAuditLog, pushToast]
  );

  // Dynamic Departments CRUD (Zero preset departments!)
  const createDepartment = useCallback(
    async (params: {
      workspaceId: string;
      name: string;
      description?: string;
      accentColor: string;
      leadMemberId?: string;
      parentDepartmentId?: string;
    }) => {
      if (!activeOrgId || !actingMember) return;
      const deptId = makeId('dept');
      const path = `orgs/${activeOrgId}/departments/${deptId}`;
      try {
        await setDoc(doc(db, path), {
          id: deptId,
          orgId: activeOrgId,
          workspaceId: params.workspaceId,
          name: params.name.trim().slice(0, 100),
          description: (params.description || '').trim().slice(0, 240),
          accentColor: params.accentColor || '#14b8a6',
          leadMemberId: params.leadMemberId || '',
          parentDepartmentId: params.parentDepartmentId || '',
          status: 'active',
          createdBy: actingMember.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        // Auto-create department-scoped channel in Smart Community Funnel
        const deptChId = makeId('ch');
        await setDoc(doc(db, `orgs/${activeOrgId}/channels/${deptChId}`), {
          id: deptChId,
          orgId: activeOrgId,
          name: `${makeSlug(params.name)}-dept`.slice(0, 60),
          kind: 'department',
          scopeId: deptId,
          workspaceId: params.workspaceId,
          description: `Department-only channel for ${params.name.trim()} staff.`,
          postRoles: ['owner', 'admin', 'manager', 'employee', 'safety_officer'],
          memberIds: [actingMember.id],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
        await writeAuditLog({
          action: 'department.created',
          targetType: 'department',
          targetId: deptId,
          summary: `Created dynamic department "${params.name.trim()}" in workspace ${params.workspaceId}.`,
        });
        pushToast('success', `Department "${params.name.trim()}" added.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [activeOrgId, actingMember, writeAuditLog, pushToast]
  );

  const updateDepartment = useCallback(
    async (
      departmentId: string,
      patch: Partial<
        Pick<Department, 'name' | 'description' | 'accentColor' | 'leadMemberId' | 'workspaceId' | 'parentDepartmentId' | 'status'>
      >
    ) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/departments/${departmentId}`;
      try {
        await updateDoc(doc(db, path), {
          ...patch,
          ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 100) } : {}),
          ...(patch.description !== undefined ? { description: patch.description.trim().slice(0, 240) } : {}),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'department.updated',
          targetType: 'department',
          targetId: departmentId,
          summary: `Updated department ${departmentId} (${Object.keys(patch).join(', ')}).`,
        });
        pushToast('success', 'Department updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, writeAuditLog, pushToast]
  );

  const deleteDepartment = useCallback(
    async (departmentId: string) => {
      if (!activeOrgId) return;
      const dept = departments.find((d) => d.id === departmentId);
      const path = `orgs/${activeOrgId}/departments/${departmentId}`;
      try {
        await deleteDoc(doc(db, path));
        // Clean references from affected non-admin members
        const affected = members.filter((m) => m.departmentIds.includes(departmentId));
        for (const m of affected) {
          if (!isAdmin && (m.role === 'owner' || m.role === 'admin')) continue;
          const nextDepts = m.departmentIds.filter((id) => id !== departmentId);
          await updateDoc(doc(db, `orgs/${activeOrgId}/members/${m.id}`), {
            departmentIds: nextDepts,
            updatedAt: serverTimestamp(),
          });
          if (m.userId) {
            await updateDoc(doc(db, `orgs/${activeOrgId}/userLinks/${m.userId}`), {
              departmentIds: nextDepts,
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          }
        }
        await writeAuditLog({
          action: 'department.deleted',
          targetType: 'department',
          targetId: departmentId,
          summary: `Removed department "${dept?.name || departmentId}".`,
          severity: 'warning',
        });
        pushToast('warning', `Department "${dept?.name || ''}" removed.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [activeOrgId, departments, members, isAdmin, writeAuditLog, pushToast]
  );

  const createTeam = useCallback(
    async (name: string, department: string, leadMemberId: string) => {
      if (!activeOrgId) return;
      const teamId = makeId('team');
      const path = `orgs/${activeOrgId}/teams/${teamId}`;
      try {
        await setDoc(doc(db, path), {
          id: teamId,
          orgId: activeOrgId,
          name: name.trim().slice(0, 100),
          department: department.trim().slice(0, 100),
          leadMemberId,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'team.created',
          targetType: 'team',
          targetId: teamId,
          summary: `Created team "${name.trim()}" in ${department.trim()}.`,
        });
        pushToast('success', `Team "${name.trim()}" created.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [activeOrgId, writeAuditLog, pushToast]
  );

  // Admin / Delegated Manager Direct Employee Account Provisioning (Secondary Auth App — Zero Logout!)
  const enrollEmployeeAccount = useCallback(
    async (params: {
      displayName: string;
      email: string;
      tempPassword: string;
      whatsappPhone: string;
      title: string;
      workspaceIds: string[];
      departmentIds: string[];
      permissions: MemberPermission[];
      chatModerationScope?: ChatModerationScope;
      chatModerationDepartmentIds?: string[];
      primaryManagerId: string;
    }): Promise<EnrollEmployeeResult> => {
      if (!activeOrgId || !actingMember || !org) {
        return { ok: false, error: 'No active organization session.' };
      }
      if (!hasPerk('enroll_employees')) {
        return { ok: false, error: 'You do not have the Enroll Employees perk.' };
      }
      const cleanName = params.displayName.trim();
      const cleanEmail = params.email.trim().toLowerCase();
      if (!cleanName || !cleanEmail || params.tempPassword.length < 6) {
        return { ok: false, error: 'Provide employee name, valid email, and a password of at least 6 characters.' };
      }
      if (params.workspaceIds.length === 0) {
        return { ok: false, error: 'Assign at least one workspace with an 8-digit Workspace ID.' };
      }

      // Enforce zero-default-power unless caller explicitly has permission to transfer perks
      const allowedPermissions: MemberPermission[] = hasPerk('manage_roles_and_perks')
        ? params.permissions
        : [];
      const derivedRole: OrgRole = allowedPermissions.length > 0 ? 'manager' : 'employee';

      const primaryWs = workspaces.find((w) => w.id === params.workspaceIds[0]);
      if (!primaryWs) {
        return { ok: false, error: 'Selected workspace was not found.' };
      }

      let wsCode8 = primaryWs.workspaceCode8;
      if (!wsCode8) {
        // Backfill 8-digit code automatically if workspace predated this upgrade
        const allocated = await allocateUniqueWorkspaceCode8();
        const backfillBatch = writeBatch(db);
        const bTs = serverTimestamp();
        backfillBatch.update(doc(db, `orgs/${activeOrgId}/workspaces/${primaryWs.id}`), {
          workspaceCode8: allocated,
          updatedAt: bTs,
        });
        backfillBatch.set(doc(db, `workspaceCodes/${allocated}`), {
          code8: allocated,
          orgId: activeOrgId,
          workspaceId: primaryWs.id,
          workspaceName: primaryWs.name,
          orgName: org.name,
          status: 'active',
          updatedAt: bTs,
        });
        await backfillBatch.commit();
        wsCode8 = allocated;
      }

      try {
        // 1. Provision real Firebase Auth Email/Password user via secondary app (Admin stays signed in!)
        const { uid } = await provisionEmployeeAuthAccount(cleanEmail, params.tempPassword, cleanName);

        // 2. Write Member + Master Gate userLink + Audit atomically (NEVER persist tempPassword!)
        const memberId = makeId('mem');
        const auditId = makeId('aud');
        const ts = serverTimestamp();
        const batch = writeBatch(db);

        batch.set(doc(db, `orgs/${activeOrgId}/userLinks/${uid}`), {
          orgId: activeOrgId,
          userId: uid,
          memberId,
          role: derivedRole,
          status: 'active',
          workspaceIds: params.workspaceIds,
          departmentIds: params.departmentIds,
          permissions: allowedPermissions,
          updatedAt: ts,
        });

        batch.set(doc(db, `orgs/${activeOrgId}/members/${memberId}`), {
          id: memberId,
          orgId: activeOrgId,
          userId: uid,
          email: cleanEmail,
          whatsappPhone: params.whatsappPhone.trim().slice(0, 40),
          displayName: cleanName.slice(0, 120),
          title: (params.title.trim() || 'Crew Member').slice(0, 100),
          role: derivedRole,
          status: 'active',
          teamIds: [],
          departmentIds: params.departmentIds,
          workspaceIds: params.workspaceIds,
          managerIds: params.primaryManagerId ? [params.primaryManagerId] : [],
          primaryManagerId: params.primaryManagerId || '',
          permissions: allowedPermissions,
          ...(allowedPermissions.includes('manage_channels')
            ? {
                chatModerationScope: params.chatModerationScope || 'entire_workspace',
                chatModerationDepartmentIds: params.chatModerationDepartmentIds || [],
              }
            : {}),
          annualLeaveBalance: 12,
          sickLeaveBalance: 8,
          personalLeaveBalance: 3,
          createdBy: actingMember.id,
          createdAt: ts,
          updatedAt: ts,
        });

        batch.set(doc(db, `orgs/${activeOrgId}/auditLogs/${auditId}`), {
          id: auditId,
          orgId: activeOrgId,
          actorUid: user!.uid,
          actorMemberId: actingMember.id,
          actorName: actingMember.displayName,
          action: 'member.provisioned',
          targetType: 'member',
          targetId: memberId,
          summary: `Enrolled ${cleanName} (${cleanEmail}) into ${primaryWs.name} (${wsCode8}) with ${allowedPermissions.length} perk(s).`,
          severity: 'security',
          createdAt: ts,
        });

        await batch.commit();

        const deptNames = params.departmentIds
          .map((id) => departments.find((d) => d.id === id)?.name)
          .filter(Boolean) as string[];

        confetti({
          particleCount: 45,
          spread: 60,
          origin: { y: 0.65 },
          colors: ['#14b8a6', '#22c55e', '#38bdf8'],
        });
        pushToast('success', `Account created for ${cleanName}. Ready to share on WhatsApp!`);

        // Ephemeral receipt kept strictly in memory for WhatsApp handoff (never persisted!)
        return {
          ok: true,
          receipt: {
            memberId,
            displayName: cleanName,
            email: cleanEmail,
            tempPassword: params.tempPassword,
            whatsappPhone: params.whatsappPhone.trim(),
            workspaceName: primaryWs.name,
            workspaceCode8: wsCode8,
            departmentNames: deptNames,
            orgName: org.name,
            permissions: allowedPermissions,
          },
        };
      } catch (err) {
        const msg = formatFirebaseAuthError(err);
        return {
          ok: false,
          error: msg,
          emailPasswordDisabled: isEmailPasswordDisabledError(err),
        };
      }
    },
    [activeOrgId, actingMember, org, user, workspaces, departments, hasPerk, pushToast]
  );

  // Update Member Perks, Departments, Workspaces, or Offboard (with strict Admin Immunity)
  const updateMemberAssignments = useCallback(
    async (
      memberId: string,
      patch: Partial<
        Pick<
          OrgMember,
          | 'role'
          | 'status'
          | 'teamIds'
          | 'departmentIds'
          | 'workspaceIds'
          | 'managerIds'
          | 'primaryManagerId'
          | 'permissions'
          | 'chatModerationScope'
          | 'chatModerationDepartmentIds'
          | 'title'
          | 'whatsappPhone'
        >
      >
    ) => {
      if (!activeOrgId) return;
      const existing = members.find((m) => m.id === memberId);
      if (!existing) return;

      // Hard Client Guard (mirrored in firestore.rules): Immutable Admin Immunity!
      if (!isAdmin && (existing.role === 'owner' || existing.role === 'admin')) {
        pushToast('error', 'Admin Immunity: Delegated managers cannot modify or remove an Owner/Admin.');
        return;
      }
      if (!isAdmin && (patch.role === 'owner' || patch.role === 'admin')) {
        pushToast('error', 'Admin Immunity: Only an existing Admin/Owner can assign Admin authority.');
        return;
      }

      // Derive role smoothly for non-admins based on whether they have any transferred perks
      const effectivePermissions = patch.permissions !== undefined ? patch.permissions : existing.permissions;
      let effectiveRole = patch.role ?? existing.role;
      if (effectiveRole !== 'owner' && effectiveRole !== 'admin' && patch.permissions !== undefined && !patch.role) {
        effectiveRole = effectivePermissions.length > 0 ? 'manager' : 'employee';
      }

      const finalPatch = {
        ...patch,
        ...(effectiveRole !== existing.role ? { role: effectiveRole } : {}),
      };

      const path = `orgs/${activeOrgId}/members/${memberId}`;
      try {
        await updateDoc(doc(db, path), {
          ...finalPatch,
          updatedAt: serverTimestamp(),
        });

        // Sync userLinks Master Gate atomically so Firestore rules & live UI update instantly!
        if (
          existing.userId &&
          (finalPatch.status ||
            finalPatch.role ||
            finalPatch.permissions !== undefined ||
            finalPatch.workspaceIds !== undefined ||
            finalPatch.departmentIds !== undefined)
        ) {
          await updateDoc(doc(db, `orgs/${activeOrgId}/userLinks/${existing.userId}`), {
            ...(finalPatch.role ? { role: finalPatch.role } : {}),
            ...(finalPatch.status ? { status: finalPatch.status === 'offboarded' ? 'offboarded' : 'active' } : {}),
            ...(finalPatch.permissions !== undefined ? { permissions: finalPatch.permissions } : {}),
            ...(finalPatch.workspaceIds !== undefined ? { workspaceIds: finalPatch.workspaceIds } : {}),
            ...(finalPatch.departmentIds !== undefined ? { departmentIds: finalPatch.departmentIds } : {}),
            updatedAt: serverTimestamp(),
          });
        }

        await writeAuditLog({
          action: finalPatch.status === 'offboarded' ? 'member.offboarded' : 'member.perks_updated',
          targetType: 'member',
          targetId: memberId,
          summary: `Updated ${existing.displayName}: ${Object.keys(finalPatch).join(', ')} (${effectivePermissions.length} perks).`,
          severity: finalPatch.status === 'offboarded' || finalPatch.permissions !== undefined || finalPatch.role ? 'security' : 'info',
        });
        pushToast('success', `Updated ${existing.displayName}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, members, isAdmin, writeAuditLog, pushToast]
  );

  const createInvite = useCallback(
    async (params: {
      targetRole: Exclude<OrgRole, 'owner'>;
      targetEmail: string;
      teamIds: string[];
      workspaceIds: string[];
      primaryManagerId: string;
      expiresHours: number;
    }) => {
      if (!activeOrgId || !actingMember) throw new Error('No active organization.');
      const headers = await getAuthHeader();
      const resp = await fetch('/api/invites/create-token', { method: 'POST', headers });
      if (!resp.ok) throw new Error('Failed to generate cryptographic invite token.');
      const { rawToken, tokenHash } = (await resp.json()) as { rawToken: string; tokenHash: string };

      const inviteId = makeId('inv');
      const expiresAt = new Date(Date.now() + params.expiresHours * 3600_000).toISOString();
      const path = `orgs/${activeOrgId}/invites/${inviteId}`;
      try {
        await setDoc(doc(db, path), {
          id: inviteId,
          orgId: activeOrgId,
          tokenHash,
          targetRole: params.targetRole,
          targetEmail: params.targetEmail.trim(),
          teamIds: params.teamIds,
          workspaceIds: params.workspaceIds,
          primaryManagerId: params.primaryManagerId,
          status: 'pending',
          expiresAt,
          createdBy: actingMember.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const inviteCode = `${activeOrgId}:${inviteId}:${rawToken}`;
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const shareUrl = `${origin}/?invite=${encodeURIComponent(inviteCode)}`;
        pushToast('success', 'Single-use invite created.');
        return { inviteId, rawToken, shareUrl, inviteCode };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [activeOrgId, actingMember, pushToast]
  );

  const revokeInvite = useCallback(
    async (inviteId: string) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/invites/${inviteId}`;
      try {
        await updateDoc(doc(db, path), { status: 'revoked', updatedAt: serverTimestamp() });
        pushToast('warning', 'Invite revoked.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, pushToast]
  );

  // Create Workspace with Auto-Generated 8-Digit Workspace ID & multi-location geofences
  const createWorkspace = useCallback(
    async (params: {
      name: string;
      code: string;
      address: string;
      timezone: string;
      centerLat: number;
      centerLng: number;
      radiusMeters: number;
      extraLocations?: Array<{
        name: string;
        centerLat: number;
        centerLng: number;
        radiusMeters: number;
      }>;
    }): Promise<{ ok: boolean; workspaceCode8?: string }> => {
      if (!activeOrgId || !org) return { ok: false };
      const wsId = makeId('ws');
      const workspaceCode8 = await allocateUniqueWorkspaceCode8();
      const wsPath = `orgs/${activeOrgId}/workspaces/${wsId}`;
      const ts = serverTimestamp();

      const primaryZone: GeofenceZone = {
        id: makeId('gf'),
        name: `${params.code.toUpperCase()} Primary Location`,
        shape: 'circle',
        centerLat: params.centerLat,
        centerLng: params.centerLng,
        radiusMeters: Math.max(20, Math.min(2000, Number(params.radiusMeters) || 100)),
        active: true,
      };
      const extraZones: GeofenceZone[] = (params.extraLocations ?? [])
        .filter((loc) => Number.isFinite(loc.centerLat) && Number.isFinite(loc.centerLng))
        .slice(0, 9)
        .map((loc, idx) => ({
          id: makeId(`gf${idx}`),
          name: (loc.name.trim() || `${params.code.toUpperCase()} Location ${idx + 2}`).slice(0, 60),
          shape: 'circle',
          centerLat: loc.centerLat,
          centerLng: loc.centerLng,
          radiusMeters: Math.max(20, Math.min(2000, Number(loc.radiusMeters) || 100)),
          active: true,
        }));

      const batch = writeBatch(db);
      batch.set(doc(db, wsPath), {
        id: wsId,
        orgId: activeOrgId,
        name: params.name.trim().slice(0, 120),
        code: params.code.trim().toUpperCase().slice(0, 20),
        workspaceCode8,
        address: params.address.trim().slice(0, 240),
        timezone: params.timezone,
        operatingHours: 'Mon–Fri 08:00 – 19:00',
        emergencyInfo: 'Contact site supervisor or dial local emergency services.',
        status: 'active',
        geofences: [primaryZone, ...extraZones],
        createdAt: ts,
        updatedAt: ts,
      });

      batch.set(doc(db, `workspaceCodes/${workspaceCode8}`), {
        code8: workspaceCode8,
        orgId: activeOrgId,
        workspaceId: wsId,
        workspaceName: params.name.trim().slice(0, 120),
        orgName: org.name.slice(0, 120),
        status: 'active',
        updatedAt: ts,
      });

      const wsMainChId = makeId('ch');
      batch.set(doc(db, `orgs/${activeOrgId}/channels/${wsMainChId}`), {
        id: wsMainChId,
        orgId: activeOrgId,
        name: `${params.code.trim().toLowerCase().slice(0, 20)}-main-chat`,
        kind: 'workspace',
        scopeId: wsId,
        workspaceId: wsId,
        description: `Main workspace chat for all staff in ${params.name.trim()} across departments.`,
        postRoles: ['owner', 'admin', 'manager', 'employee', 'safety_officer'],
        memberIds: actingMember ? [actingMember.id] : [],
        createdAt: ts,
        updatedAt: ts,
      });

      if (actingMember && !actingMember.workspaceIds.includes(wsId)) {
        const nextWsIds = [...actingMember.workspaceIds, wsId];
        batch.update(doc(db, `orgs/${activeOrgId}/members/${actingMember.id}`), {
          workspaceIds: nextWsIds,
          updatedAt: ts,
        });
        if (actingMember.userId) {
          batch.update(doc(db, `orgs/${activeOrgId}/userLinks/${actingMember.userId}`), {
            workspaceIds: nextWsIds,
            updatedAt: ts,
          });
        }
      }

      try {
        await batch.commit();
        await writeAuditLog({
          action: 'workspace.created',
          targetType: 'workspace',
          targetId: wsId,
          summary: `Created workspace "${params.name.trim()}" with auto-generated 8-digit ID ${workspaceCode8}.`,
          severity: 'security',
        });
        pushToast('success', `Workspace "${params.name.trim()}" created — 8-Digit ID: ${workspaceCode8}`);
        return { ok: true, workspaceCode8 };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, wsPath);
      }
    },
    [activeOrgId, org, actingMember, writeAuditLog, pushToast]
  );

  // Backfill an 8-digit Workspace ID onto any legacy workspace created before this upgrade
  const ensureWorkspaceCode8 = useCallback(
    async (workspaceId: string): Promise<string | null> => {
      if (!activeOrgId || !org || !isAdmin) return null;
      const ws = workspaces.find((w) => w.id === workspaceId);
      if (!ws) return null;
      if (ws.workspaceCode8) return ws.workspaceCode8;

      const code8 = await allocateUniqueWorkspaceCode8();
      const ts = serverTimestamp();
      const batch = writeBatch(db);
      batch.update(doc(db, `orgs/${activeOrgId}/workspaces/${workspaceId}`), {
        workspaceCode8: code8,
        updatedAt: ts,
      });
      batch.set(doc(db, `workspaceCodes/${code8}`), {
        code8,
        orgId: activeOrgId,
        workspaceId,
        workspaceName: ws.name,
        orgName: org.name,
        status: ws.status,
        updatedAt: ts,
      });
      await batch.commit();
      pushToast('success', `Generated 8-digit Workspace ID ${code8} for ${ws.name}.`);
      return code8;
    },
    [activeOrgId, org, isAdmin, workspaces, pushToast]
  );

  const updateWorkspaceGeofences = useCallback(
    async (workspaceId: string, geofences: GeofenceZone[]) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/workspaces/${workspaceId}`;
      try {
        await updateDoc(doc(db, path), {
          geofences: geofences.slice(0, 10),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'geofence.updated',
          targetType: 'workspace',
          targetId: workspaceId,
          summary: `Updated geofence zones for workspace ${workspaceId} (${geofences.filter((g) => g.active).length} active).`,
          severity: 'security',
        });
        pushToast('success', 'Workspace geofence zones updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, writeAuditLog, pushToast]
  );

  // Attendance
  const recordAttendanceEvent = useCallback(
    async (params: {
      sessionId?: string;
      employeeId: string;
      workspaceId: string;
      eventType: AttendanceEvent['eventType'];
      reason?: string;
      distanceMeters?: number;
      accuracyMeters?: number;
      serverTimestampIso?: string;
    }) => {
      if (!activeOrgId) return;
      const eventId = makeId('evt');
      const path = `orgs/${activeOrgId}/attendanceEvents/${eventId}`;
      try {
        await setDoc(doc(db, path), {
          id: eventId,
          orgId: activeOrgId,
          ...(params.sessionId ? { sessionId: params.sessionId } : {}),
          employeeId: params.employeeId,
          workspaceId: params.workspaceId,
          eventType: params.eventType,
          actorMemberId: actingMember?.id || params.employeeId,
          ...(params.reason ? { reason: params.reason.slice(0, 300) } : {}),
          ...(typeof params.distanceMeters === 'number' ? { distanceMeters: params.distanceMeters } : {}),
          ...(typeof params.accuracyMeters === 'number' ? { accuracyMeters: params.accuracyMeters } : {}),
          serverTimestampIso: params.serverTimestampIso || new Date().toISOString(),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [activeOrgId, actingMember]
  );

  const persistManagerKeyRequest = useCallback(
    async (req: Omit<ManagerKeyRequest, 'createdAt' | 'updatedAt'>) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/managerKeyRequests/${req.id}`;
      try {
        await setDoc(doc(db, path), {
          ...req,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [activeOrgId]
  );

  const updateManagerKeyRequest = useCallback(
    async (
      challengeId: string,
      patch: Partial<Pick<ManagerKeyRequest, 'status' | 'attempts' | 'expiresAtIso'>>
    ) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/managerKeyRequests/${challengeId}`;
      try {
        await updateDoc(doc(db, path), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId]
  );

  const createAttendanceSession = useCallback(
    async (session: Omit<AttendanceSession, 'createdAt' | 'updatedAt'>) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/attendanceSessions/${session.id}`;
      try {
        await setDoc(doc(db, path), {
          ...session,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        confetti({
          particleCount: 40,
          spread: 55,
          origin: { y: 0.7 },
          colors: ['#14b8a6', '#10b981', '#38bdf8'],
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [activeOrgId]
  );

  const updateAttendanceSession = useCallback(
    async (
      sessionId: string,
      patch: Partial<Pick<AttendanceSession, 'status' | 'clockOutAt' | 'breakStartedAt' | 'breakMinutes' | 'overrideReason'>>
    ) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/attendanceSessions/${sessionId}`;
      try {
        await updateDoc(doc(db, path), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId]
  );

  // CORE-01: Employee self-onboarding completion (private emergency contact + checklist flag)
  const completeMyOnboarding = useCallback(
    async (params: { phone?: string; emergencyContact: string }) => {
      if (!user || !activeOrgId || !actingMember) {
        return { ok: false, error: 'Not signed into an active organization.' };
      }
      const cleanEmergency = params.emergencyContact.trim().slice(0, 200);
      if (cleanEmergency.length < 3) {
        return { ok: false, error: 'Enter a valid emergency contact name and number.' };
      }
      try {
        await setDoc(
          doc(db, `users/${user.uid}/private/profile`),
          {
            uid: user.uid,
            email: user.email || actingMember.email || 'member@crewos.app',
            ...(params.phone ? { phone: params.phone.trim().slice(0, 40) } : {}),
            emergencyContact: cleanEmergency,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        await updateDoc(doc(db, `orgs/${activeOrgId}/members/${actingMember.id}`), {
          onboardingCompleted: true,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'member.onboarding_completed',
          targetType: 'member',
          targetId: actingMember.id,
          summary: `${actingMember.displayName} completed onboarding & private emergency contact.`,
        });
        pushToast('success', 'Onboarding checklist completed.');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save onboarding details.';
        pushToast('error', msg);
        return { ok: false, error: msg };
      }
    },
    [user, activeOrgId, actingMember, writeAuditLog, pushToast]
  );

  // CORE-02: Immutable attendance correction review (creates correcting event, never silent mutation)
  const reviewAttendanceCorrection = useCallback(
    async (params: { correctionEventId: string; decision: 'approved' | 'rejected'; reviewerNote: string }) => {
      if (!activeOrgId || !actingMember) return { ok: false, error: 'No active session.' };
      if (!isAdmin && !hasPerk('issue_managerkey_pins')) {
        return { ok: false, error: 'Permission denied: ManagerKey / attendance review perk required.' };
      }
      const orig = attendanceEvents.find((e) => e.id === params.correctionEventId);
      if (!orig) return { ok: false, error: 'Correction request event not found.' };
      const note = params.reviewerNote.trim();
      if (note.length < 3) return { ok: false, error: 'Provide a reviewer note/reason (min 3 characters).' };

      const nowIso = new Date().toISOString();
      const eventId = makeId('ev');
      try {
        await setDoc(doc(db, `orgs/${activeOrgId}/attendanceEvents/${eventId}`), {
          id: eventId,
          orgId: activeOrgId,
          sessionId: orig.sessionId || orig.id,
          employeeId: orig.employeeId,
          workspaceId: orig.workspaceId,
          eventType: params.decision === 'approved' ? 'correction_approved' : 'correction_rejected',
          actorMemberId: actingMember.id,
          reason: `[Ref:${orig.id}] ${note}`.slice(0, 300),
          serverTimestampIso: nowIso,
          createdAt: serverTimestamp(),
        });

        // If approved and the employee has an open session at that workspace, close it cleanly if requested
        if (params.decision === 'approved') {
          const openSess = attendanceSessions.find(
            (s) => s.employeeId === orig.employeeId && s.workspaceId === orig.workspaceId && s.status !== 'checked_out'
          );
          if (openSess) {
            await updateDoc(doc(db, `orgs/${activeOrgId}/attendanceSessions/${openSess.id}`), {
              status: 'checked_out',
              clockOutAt: nowIso,
              overrideReason: `Correction approved: ${note}`.slice(0, 300),
              updatedAt: serverTimestamp(),
            });
          }
        }

        await writeAuditLog({
          action: `attendance.correction_${params.decision}`,
          targetType: 'attendanceEvent',
          targetId: orig.id,
          summary: `${actingMember.displayName} ${params.decision} correction ${orig.id}: ${note}`,
          severity: 'security',
        });
        pushToast('success', `Correction ${params.decision}.`);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to review correction.';
        pushToast('error', msg);
        return { ok: false, error: msg };
      }
    },
    [activeOrgId, actingMember, isAdmin, hasPerk, attendanceEvents, attendanceSessions, writeAuditLog, pushToast]
  );

  // CORE-02: Manual Manager/Admin Attendance Override with mandatory reason & audit log
  const manualAttendanceOverride = useCallback(
    async (params: { employeeId: string; workspaceId: string; action: 'clock_in' | 'clock_out'; reason: string }) => {
      if (!activeOrgId || !actingMember) return { ok: false, error: 'No active session.' };
      if (!isAdmin && !hasPerk('issue_managerkey_pins')) {
        return { ok: false, error: 'Permission denied: ManagerKey / override perk required.' };
      }
      const cleanReason = params.reason.trim();
      if (cleanReason.length < 4) {
        return { ok: false, error: 'Mandatory override reason must be at least 4 characters.' };
      }
      const target = members.find((m) => m.id === params.employeeId);
      if (!target) return { ok: false, error: 'Target member not found.' };

      const nowIso = new Date().toISOString();
      const openSess = attendanceSessions.find(
        (s) => s.employeeId === params.employeeId && s.status !== 'checked_out'
      );

      try {
        let sessionId = openSess?.id || makeId('sess');
        if (params.action === 'clock_in') {
          if (openSess) {
            return { ok: false, error: `${target.displayName} already has an active attendance session.` };
          }
          await setDoc(doc(db, `orgs/${activeOrgId}/attendanceSessions/${sessionId}`), {
            id: sessionId,
            orgId: activeOrgId,
            employeeId: params.employeeId,
            workspaceId: params.workspaceId,
            status: 'checked_in',
            clockInAt: nowIso,
            breakMinutes: 0,
            verificationMethod: 'manager_override',
            verifiedByManagerId: actingMember.id,
            overrideReason: cleanReason.slice(0, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          if (!openSess) {
            return { ok: false, error: `${target.displayName} does not have an active session to clock out.` };
          }
          await updateDoc(doc(db, `orgs/${activeOrgId}/attendanceSessions/${openSess.id}`), {
            status: 'checked_out',
            clockOutAt: nowIso,
            overrideReason: cleanReason.slice(0, 300),
            updatedAt: serverTimestamp(),
          });
        }

        const eventId = makeId('ev');
        await setDoc(doc(db, `orgs/${activeOrgId}/attendanceEvents/${eventId}`), {
          id: eventId,
          orgId: activeOrgId,
          sessionId,
          employeeId: params.employeeId,
          workspaceId: params.workspaceId,
          eventType: 'manager_override',
          actorMemberId: actingMember.id,
          reason: `[${params.action}] ${cleanReason}`.slice(0, 300),
          serverTimestampIso: nowIso,
          createdAt: serverTimestamp(),
        });

        await writeAuditLog({
          action: `attendance.manual_override_${params.action}`,
          targetType: 'attendanceSession',
          targetId: sessionId,
          summary: `${actingMember.displayName} manually ${params.action === 'clock_in' ? 'clocked in' : 'clocked out'} ${target.displayName}: ${cleanReason}`,
          severity: 'security',
        });
        pushToast('success', `Manual ${params.action.replace('_', ' ')} recorded for ${target.displayName}.`);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Manual override failed.';
        pushToast('error', msg);
        return { ok: false, error: msg };
      }
    },
    [activeOrgId, actingMember, isAdmin, hasPerk, members, attendanceSessions, writeAuditLog, pushToast]
  );

  // Leave & Atomic Ledger Transaction
  const submitLeaveRequest = useCallback(
    async (params: {
      category: LeaveCategory;
      startDate: string;
      endDate: string;
      isPartialDay: boolean;
      hours?: number;
      privateReason: string;
    }) => {
      if (!actingMember || !activeOrgId) return { ok: false, error: 'No active member session.' };
      const todayIso = new Date().toISOString().slice(0, 10);
      const combinedBlackouts = Array.from(
        new Set([
          ...(org?.blackoutDates ?? []),
          ...(org?.holidays ?? []).map((h) => h.date),
        ])
      );
      const validation = validateLeaveSubmission({
        employee: actingMember,
        category: params.category,
        startDate: params.startDate,
        endDate: params.endDate,
        isPartialDay: params.isPartialDay,
        hours: params.hours,
        existingRequests: leaveRequests,
        existingShifts: shifts,
        blackoutDates: combinedBlackouts,
        minNoticeDays: params.category === 'annual' ? 1 : 0,
        todayIso,
      });

      if (!validation.valid) {
        return { ok: false, error: validation.error };
      }

      const approverId =
        actingMember.primaryManagerId ||
        members.find((m) => m.permissions.includes('approve_leave') && m.id !== actingMember.id)?.id ||
        members.find((m) => m.role === 'owner' || m.role === 'admin')?.id ||
        actingMember.id;

      const reqId = makeId('lv');
      const ts = serverTimestamp();
      const batch = writeBatch(db);

      batch.set(doc(db, `orgs/${activeOrgId}/leaveRequests/${reqId}`), {
        id: reqId,
        orgId: activeOrgId,
        employeeId: actingMember.id,
        employeeName: actingMember.displayName,
        category: params.category,
        startDate: params.startDate,
        endDate: params.endDate,
        isPartialDay: params.isPartialDay,
        ...(params.isPartialDay ? { hours: params.hours ?? 4 } : {}),
        daysCount: validation.daysCount,
        status: 'pending',
        approverMemberId: approverId,
        hasCoverageConflict: validation.hasCoverageConflict,
        createdAt: ts,
        updatedAt: ts,
      });

      batch.set(doc(db, `orgs/${activeOrgId}/leaveRequests/${reqId}/private/note`), {
        orgId: activeOrgId,
        employeeId: actingMember.id,
        approverMemberId: approverId,
        reasonText: (params.privateReason.trim() || 'No note provided').slice(0, 500),
        createdAt: ts,
      });

      try {
        await batch.commit();
        await writeAuditLog({
          action: 'leave.submitted',
          targetType: 'leaveRequest',
          targetId: reqId,
          summary: `${actingMember.displayName} submitted ${validation.daysCount}d ${params.category} leave (${params.startDate} to ${params.endDate}).`,
        });
        pushToast('success', 'Leave request submitted.');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orgs/${activeOrgId}/leaveRequests/${reqId}`);
      }
    },
    [actingMember, leaveRequests, shifts, members, activeOrgId, writeAuditLog, pushToast]
  );

  const decideLeaveRequest = useCallback(
    async (
      requestId: string,
      decision: 'approved' | 'rejected' | 'changes_requested' | 'cancelled',
      reviewerComment: string
    ) => {
      if (!actingMember || !activeOrgId) return { ok: false, error: 'No active member.' };

      const reqRef = doc(db, `orgs/${activeOrgId}/leaveRequests/${requestId}`);
      try {
        await runTransaction(db, async (tx) => {
          const reqSnap = await tx.get(reqRef);
          if (!reqSnap.exists()) throw new Error('Leave request not found.');
          const reqData = reqSnap.data() as LeaveRequest;

          if (decision !== 'cancelled' && reqData.employeeId === actingMember.id && actingMember.role !== 'owner') {
            throw new Error('Self-approval of leave requests is prohibited by policy.');
          }

          const memRef = doc(db, `orgs/${activeOrgId}/members/${reqData.employeeId}`);
          const memSnap = await tx.get(memRef);
          if (!memSnap.exists()) throw new Error('Employee record not found.');
          const memData = memSnap.data() as OrgMember;

          const balanceField =
            reqData.category === 'annual'
              ? 'annualLeaveBalance'
              : reqData.category === 'sick'
                ? 'sickLeaveBalance'
                : 'personalLeaveBalance';
          const currentBalance = getMemberBalance(memData, reqData.category);

          if (decision === 'approved') {
            if (reqData.status !== 'pending' && reqData.status !== 'changes_requested') {
              throw new Error(`Cannot approve request already in "${reqData.status}" state.`);
            }
            const nextBalance = Number((currentBalance - reqData.daysCount).toFixed(2));
            if (nextBalance < -5) {
              throw new Error('Leave balance would exceed policy overdraft limit.');
            }
            const ledgerId = makeId('ldg');
            tx.update(reqRef, {
              status: 'approved',
              reviewerComment: reviewerComment.trim().slice(0, 300),
              updatedAt: serverTimestamp(),
            });
            tx.update(memRef, {
              [balanceField]: nextBalance,
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, `orgs/${activeOrgId}/leaveLedgers/${ledgerId}`), {
              id: ledgerId,
              orgId: activeOrgId,
              employeeId: reqData.employeeId,
              leaveRequestId: requestId,
              category: reqData.category,
              deltaDays: -reqData.daysCount,
              balanceAfter: nextBalance,
              entryType: 'debit_approved',
              actorMemberId: actingMember.id,
              createdAt: serverTimestamp(),
            });
          } else if (decision === 'cancelled' && reqData.status === 'approved') {
            const nextBalance = Number((currentBalance + reqData.daysCount).toFixed(2));
            const ledgerId = makeId('ldg');
            tx.update(reqRef, {
              status: 'cancelled',
              reviewerComment: reviewerComment.trim().slice(0, 300),
              updatedAt: serverTimestamp(),
            });
            tx.update(memRef, {
              [balanceField]: nextBalance,
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, `orgs/${activeOrgId}/leaveLedgers/${ledgerId}`), {
              id: ledgerId,
              orgId: activeOrgId,
              employeeId: reqData.employeeId,
              leaveRequestId: requestId,
              category: reqData.category,
              deltaDays: reqData.daysCount,
              balanceAfter: nextBalance,
              entryType: 'credit_cancelled',
              actorMemberId: actingMember.id,
              createdAt: serverTimestamp(),
            });
          } else {
            tx.update(reqRef, {
              status: decision,
              reviewerComment: reviewerComment.trim().slice(0, 300),
              updatedAt: serverTimestamp(),
            });
          }
        });

        await writeAuditLog({
          action: `leave.${decision}`,
          targetType: 'leaveRequest',
          targetId: requestId,
          summary: `${actingMember.displayName} marked leave request ${requestId} as ${decision}.`,
          severity: decision === 'approved' ? 'info' : 'warning',
        });
        pushToast('success', `Leave request ${decision.replace('_', ' ')}.`);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Transaction failed.';
        pushToast('error', msg);
        return { ok: false, error: msg };
      }
    },
    [actingMember, activeOrgId, writeAuditLog, pushToast]
  );

  const readPrivateLeaveReason = useCallback(
    async (requestId: string): Promise<string | null> => {
      if (!activeOrgId) return null;
      try {
        const snap = await getDoc(doc(db, `orgs/${activeOrgId}/leaveRequests/${requestId}/private/note`));
        if (!snap.exists()) return null;
        return String(snap.data().reasonText ?? '');
      } catch {
        return null;
      }
    },
    [activeOrgId]
  );

  // Shifts
  const createShift = useCallback(
    async (params: {
      title: string;
      workspaceId: string;
      teamId: string;
      assignedMemberId: string;
      date: string;
      startTime: string;
      endTime: string;
      breakMinutes: number;
      status: 'draft' | 'published';
    }) => {
      if (!actingMember || !activeOrgId) return { ok: false, error: 'Not signed in.' };

      if (params.assignedMemberId) {
        const assignee = members.find((m) => m.id === params.assignedMemberId);
        if (!assignee || assignee.status !== 'active') {
          return { ok: false, error: 'Assigned member is inactive or offboarded.' };
        }
        if (assignee.workspaceIds.length > 0 && !assignee.workspaceIds.includes(params.workspaceId)) {
          return { ok: false, error: `${assignee.displayName} is not assigned to this workspace.` };
        }
        const onLeave = leaveRequests.some(
          (l) =>
            l.employeeId === params.assignedMemberId &&
            l.status === 'approved' &&
            l.startDate <= params.date &&
            l.endDate >= params.date
        );
        if (onLeave) {
          return { ok: false, error: `${assignee.displayName} has approved leave on ${params.date}.` };
        }
        const overlap = shifts.some(
          (s) =>
            s.assignedMemberId === params.assignedMemberId &&
            s.date === params.date &&
            s.status !== 'cancelled' &&
            s.startTime < params.endTime &&
            params.startTime < s.endTime
        );
        if (overlap) {
          return { ok: false, error: `${assignee.displayName} already has an overlapping shift on ${params.date}.` };
        }
      }

      const shiftId = makeId('sh');
      const path = `orgs/${activeOrgId}/shifts/${shiftId}`;
      try {
        await setDoc(doc(db, path), {
          id: shiftId,
          orgId: activeOrgId,
          title: params.title.trim().slice(0, 120),
          workspaceId: params.workspaceId,
          teamId: params.teamId || 'general',
          assignedMemberId: params.assignedMemberId,
          date: params.date,
          startTime: params.startTime,
          endTime: params.endTime,
          timezone: org?.timezone || 'America/New_York',
          breakMinutes: params.breakMinutes,
          status: params.status,
          createdBy: actingMember.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'shift.created',
          targetType: 'shift',
          targetId: shiftId,
          summary: `Created ${params.status} shift "${params.title.trim()}" on ${params.date} (${params.startTime}–${params.endTime}).`,
        });
        pushToast('success', `Shift "${params.title.trim()}" saved.`);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [actingMember, members, leaveRequests, shifts, activeOrgId, org, writeAuditLog, pushToast]
  );

  const updateShiftStatus = useCallback(
    async (shiftId: string, status: Shift['status'], assignedMemberId?: string) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/shifts/${shiftId}`;
      try {
        await updateDoc(doc(db, path), {
          status,
          ...(assignedMemberId !== undefined ? { assignedMemberId } : {}),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'shift.updated',
          targetType: 'shift',
          targetId: shiftId,
          summary: `Updated shift ${shiftId} status to ${status}.`,
        });
        pushToast('success', `Shift marked ${status}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, writeAuditLog, pushToast]
  );

  // Tasks
  const createTask = useCallback(
    async (params: {
      title: string;
      description: string;
      priority: Task['priority'];
      workspaceId: string;
      teamId?: string;
      assigneeMemberId: string;
      dueDate: string;
      checklistLabels: string[];
    }) => {
      if (!actingMember || !activeOrgId) return;
      const taskId = makeId('tsk');
      const path = `orgs/${activeOrgId}/tasks/${taskId}`;
      const checklistItems: ChecklistItem[] = params.checklistLabels
        .filter((l) => l.trim().length > 0)
        .slice(0, 20)
        .map((label, idx) => ({
          id: `chk_${idx + 1}`,
          label: label.trim().slice(0, 120),
          done: false,
        }));

      try {
        await setDoc(doc(db, path), {
          id: taskId,
          orgId: activeOrgId,
          title: params.title.trim().slice(0, 160),
          description: params.description.trim().slice(0, 1000),
          priority: params.priority,
          status: 'open',
          workspaceId: params.workspaceId,
          ...(params.teamId ? { teamId: params.teamId } : {}),
          assigneeMemberId: params.assigneeMemberId,
          creatorMemberId: actingMember.id,
          dueDate: params.dueDate,
          checklistItems,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'task.created',
          targetType: 'task',
          targetId: taskId,
          summary: `Assigned "${params.title.trim()}" (${params.priority}) to ${params.assigneeMemberId}.`,
        });
        pushToast('success', `Task "${params.title.trim()}" assigned.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [actingMember, activeOrgId, writeAuditLog, pushToast]
  );

  const updateTaskProgress = useCallback(
    async (
      taskId: string,
      status: Task['status'],
      checklistItems: ChecklistItem[],
      verificationComment?: string
    ) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/tasks/${taskId}`;
      try {
        await updateDoc(doc(db, path), {
          status,
          checklistItems,
          ...(verificationComment !== undefined ? { verificationComment: verificationComment.slice(0, 400) } : {}),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: `task.${status}`,
          targetType: 'task',
          targetId: taskId,
          summary: `Task ${taskId} moved to ${status}.`,
        });
        pushToast('success', `Task updated (${status.replace('_', ' ')}).`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, writeAuditLog, pushToast]
  );

  // Scoped Channels & Hierarchical Moderation
  const canModerateChannel = useCallback(
    (channel: Channel): boolean => {
      if (!actingMember) return false;
      if (isAdmin) return true;
      if (!hasPerk('manage_channels')) return false;

      const scope: ChatModerationScope = actingMember.chatModerationScope || 'entire_workspace';
      if (scope === 'entire_workspace') {
        if (channel.kind === 'announcement') return true;
        const chWsId =
          channel.workspaceId ||
          (channel.kind === 'workspace' ? channel.scopeId : undefined) ||
          (channel.kind === 'department'
            ? departments.find((d) => d.id === channel.scopeId)?.workspaceId
            : undefined);
        return !chWsId || actingMember.workspaceIds.includes(chWsId);
      }

      if (scope === 'department_hierarchy') {
        if (channel.kind !== 'department' || !channel.scopeId) return false;
        const allowed = new Set<string>(actingMember.departmentIds);
        let added = true;
        while (added) {
          added = false;
          for (const d of departments) {
            if (d.parentDepartmentId && allowed.has(d.parentDepartmentId) && !allowed.has(d.id)) {
              allowed.add(d.id);
              added = true;
            }
          }
        }
        return allowed.has(channel.scopeId);
      }

      if (scope === 'custom_departments') {
        if (channel.kind !== 'department' || !channel.scopeId) return false;
        return (actingMember.chatModerationDepartmentIds || []).includes(channel.scopeId);
      }

      return false;
    },
    [actingMember, isAdmin, hasPerk, departments]
  );

  const createChannel = useCallback(
    async (params: {
      name: string;
      kind: Channel['kind'];
      description: string;
      scopeId?: string;
      workspaceId?: string;
    }) => {
      if (!actingMember || !activeOrgId) return;
      const chId = makeId('ch');
      const path = `orgs/${activeOrgId}/channels/${chId}`;
      try {
        await setDoc(doc(db, path), {
          id: chId,
          orgId: activeOrgId,
          name: params.name.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 60),
          kind: params.kind,
          ...(params.scopeId ? { scopeId: params.scopeId } : {}),
          ...(params.workspaceId ? { workspaceId: params.workspaceId } : {}),
          description: params.description.trim().slice(0, 300),
          postRoles:
            params.kind === 'announcement'
              ? ['owner', 'admin', 'manager']
              : ['owner', 'admin', 'manager', 'employee', 'safety_officer'],
          memberIds: members.filter((m) => m.status === 'active').map((m) => m.id).slice(0, 50),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'channel.created',
          targetType: 'channel',
          targetId: chId,
          summary: `Created #${params.name.trim()} (${params.kind}) channel.`,
        });
        pushToast('success', `Channel #${params.name.trim()} created.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [actingMember, activeOrgId, members, writeAuditLog, pushToast]
  );

  const updateChannelSettings = useCallback(
    async (
      channelId: string,
      patch: Partial<Pick<Channel, 'name' | 'description' | 'postRoles'>>
    ) => {
      if (!activeOrgId || !actingMember) return;
      const ch = channels.find((c) => c.id === channelId);
      if (!ch || !canModerateChannel(ch)) {
        pushToast('error', 'You do not have permission to edit settings for this channel.');
        return;
      }
      const path = `orgs/${activeOrgId}/channels/${channelId}`;
      try {
        await updateDoc(doc(db, path), {
          ...(patch.name !== undefined ? { name: patch.name.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 60) } : {}),
          ...(patch.description !== undefined ? { description: patch.description.trim().slice(0, 300) } : {}),
          ...(patch.postRoles !== undefined ? { postRoles: patch.postRoles } : {}),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'channel.settings_updated',
          targetType: 'channel',
          targetId: channelId,
          summary: `${actingMember.displayName} updated posting settings on #${ch.name}.`,
          severity: 'security',
        });
        pushToast('success', `Updated settings for #${ch.name}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, actingMember, channels, canModerateChannel, writeAuditLog, pushToast]
  );

  const togglePinMessage = useCallback(
    async (channelId: string, messageId: string, pinned: boolean) => {
      if (!activeOrgId) return;
      const ch = channels.find((c) => c.id === channelId);
      if (!ch || !canModerateChannel(ch)) {
        pushToast('error', 'You do not have moderation scope for this channel.');
        return;
      }
      await updateDoc(doc(db, `orgs/${activeOrgId}/channels/${channelId}/messages/${messageId}`), {
        pinned,
      });
    },
    [activeOrgId, channels, canModerateChannel, pushToast]
  );

  const moderateDeleteMessage = useCallback(
    async (channelId: string, messageId: string) => {
      if (!activeOrgId || !actingMember) return;
      const ch = channels.find((c) => c.id === channelId);
      if (!ch || !canModerateChannel(ch)) {
        pushToast('error', 'You do not have moderation scope for this channel.');
        return;
      }
      await updateDoc(doc(db, `orgs/${activeOrgId}/channels/${channelId}/messages/${messageId}`), {
        deleted: true,
        moderatedBy: actingMember.id,
      });
      await writeAuditLog({
        action: 'channel.message_moderated',
        targetType: 'channelMessage',
        targetId: messageId,
        summary: `${actingMember.displayName} removed a message in #${ch.name}.`,
        severity: 'warning',
      });
      pushToast('info', 'Message removed by moderator.');
    },
    [activeOrgId, actingMember, channels, canModerateChannel, writeAuditLog, pushToast]
  );

  const ensureSmartFunnelChannels = useCallback(async () => {
    if (!activeOrgId || !actingMember) return;
    let createdCount = 0;
    const batch = writeBatch(db);
    const ts = serverTimestamp();

    for (const ws of workspaces) {
      const existsWs = channels.some((c) => c.kind === 'workspace' && c.scopeId === ws.id);
      if (!existsWs) {
        const chId = makeId('ch');
        batch.set(doc(db, `orgs/${activeOrgId}/channels/${chId}`), {
          id: chId,
          orgId: activeOrgId,
          name: `${ws.code.toLowerCase()}-main-chat`,
          kind: 'workspace',
          scopeId: ws.id,
          workspaceId: ws.id,
          description: `Main workspace chat for all staff in ${ws.name} across departments.`,
          postRoles: ['owner', 'admin', 'manager', 'employee', 'safety_officer'],
          memberIds: [actingMember.id],
          createdAt: ts,
          updatedAt: ts,
        });
        createdCount++;
      }
    }

    for (const dept of departments) {
      const existsDept = channels.some((c) => c.kind === 'department' && c.scopeId === dept.id);
      if (!existsDept) {
        const chId = makeId('ch');
        batch.set(doc(db, `orgs/${activeOrgId}/channels/${chId}`), {
          id: chId,
          orgId: activeOrgId,
          name: `${makeSlug(dept.name)}-dept`.slice(0, 60),
          kind: 'department',
          scopeId: dept.id,
          workspaceId: dept.workspaceId,
          description: `Department-only channel for ${dept.name} staff.`,
          postRoles: ['owner', 'admin', 'manager', 'employee', 'safety_officer'],
          memberIds: [actingMember.id],
          createdAt: ts,
          updatedAt: ts,
        });
        createdCount++;
      }
    }

    if (createdCount === 0) {
      pushToast('info', 'All workspaces and departments already have Smart Funnel channels.');
      return;
    }
    await batch.commit();
    pushToast('success', `Synced ${createdCount} Smart Funnel channel(s).`);
  }, [activeOrgId, actingMember, workspaces, departments, channels, pushToast]);

  // Workstation Hub Resources
  const createResource = useCallback(
    async (
      params: Omit<WorkstationResource, 'id' | 'orgId' | 'createdAt' | 'updatedAt' | 'ownerMemberId' | 'brokenReported'>
    ) => {
      if (!actingMember || !activeOrgId) return;
      const resId = makeId('res');
      const path = `orgs/${activeOrgId}/resources/${resId}`;
      try {
        await setDoc(doc(db, path), {
          id: resId,
          orgId: activeOrgId,
          title: params.title.trim().slice(0, 140),
          description: (params.description || '').trim().slice(0, 400),
          resourceType: params.resourceType,
          destination: params.destination.trim().slice(0, 500),
          collectionName: params.collectionName.trim().slice(0, 80),
          visibilityScope: params.visibilityScope,
          visibilityTargets: params.visibilityTargets,
          pinned: params.pinned,
          active: params.active,
          brokenReported: false,
          ownerMemberId: actingMember.id,
          ...(params.expiresAt ? { expiresAt: params.expiresAt } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog({
          action: 'resource.created',
          targetType: 'resource',
          targetId: resId,
          summary: `Published Workstation Hub resource "${params.title.trim()}" (${params.visibilityScope}).`,
        });
        pushToast('success', `Resource "${params.title.trim()}" published.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [actingMember, activeOrgId, writeAuditLog, pushToast]
  );

  const toggleResourceActive = useCallback(
    async (resourceId: string, active: boolean) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/resources/${resourceId}`;
      try {
        await updateDoc(doc(db, path), { active, updatedAt: serverTimestamp() });
        pushToast('info', active ? 'Resource reactivated.' : 'Resource archived.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, pushToast]
  );

  const reportBrokenResource = useCallback(
    async (resourceId: string) => {
      if (!activeOrgId) return;
      const path = `orgs/${activeOrgId}/resources/${resourceId}`;
      try {
        await updateDoc(doc(db, path), { brokenReported: true, updatedAt: serverTimestamp() });
        pushToast('warning', 'Reported broken link to operations.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, pushToast]
  );

  const value: CrewOSContextValue = {
    user,
    authReady,
    profileReady,
    firestoreConnected,
    loadingOrg,
    orgError,
    darkMode,
    toggleDarkMode,
    userProfile,
    userOrgs,
    activeOrgId,
    sessionWorkspaceId,
    activeDepartmentId,
    needsDepartmentSession,
    selectDepartmentSession,
    clearDepartmentSession,
    playRoleWorkspaceId,
    setPlayRoleWorkspaceId,
    pendingInviteFromUrl,
    clearPendingInviteFromUrl,
    showOrgOnboarding,
    setShowOrgOnboarding,
    org,
    members,
    departments,
    teams,
    workspaces,
    invites,
    managerKeyRequests,
    attendanceSessions,
    attendanceEvents,
    leaveRequests,
    leaveLedgers,
    shifts,
    tasks,
    channels,
    resources,
    auditLogs,
    actingMember,
    isAdmin,
    hasAnyDelegatedPerks,
    hasPerk,
    surface,
    setSurface,
    loginAdminWithGoogle,
    loginAdminWithEmail,
    signUpAdminWithEmailFlow,
    loginWorkspaceAccount,
    logout,
    createOrganization,
    switchOrganization,
    acceptInvite,
    toasts,
    pushToast,
    dismissToast,
    writeAuditLog,
    updateOrgSettings,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    completeMyOnboarding,
    createTeam,
    enrollEmployeeAccount,
    updateMemberAssignments,
    createInvite,
    revokeInvite,
    createWorkspace,
    ensureWorkspaceCode8,
    updateWorkspaceGeofences,
    recordAttendanceEvent,
    persistManagerKeyRequest,
    updateManagerKeyRequest,
    createAttendanceSession,
    updateAttendanceSession,
    reviewAttendanceCorrection,
    manualAttendanceOverride,
    submitLeaveRequest,
    decideLeaveRequest,
    readPrivateLeaveReason,
    createShift,
    updateShiftStatus,
    createTask,
    updateTaskProgress,
    canModerateChannel,
    createChannel,
    updateChannelSettings,
    togglePinMessage,
    moderateDeleteMessage,
    ensureSmartFunnelChannels,
    createResource,
    toggleResourceActive,
    reportBrokenResource,
  };

  return <CrewOSContext.Provider value={value}>{children}</CrewOSContext.Provider>;
}

export function useCrewOS() {
  const ctx = useContext(CrewOSContext);
  if (!ctx) throw new Error('useCrewOS must be used inside CrewOSProvider');
  return ctx;
}
