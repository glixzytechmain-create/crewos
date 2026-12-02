import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AnomalyAlert,
  AttendanceEvent,
  AuditEntry,
  ChatMessage,
  Employee,
  LeaveRequest,
  ManagerKey,
  PolicySettings,
  Role,
  Shift,
  Site,
  TaskItem,
} from './types'

// Wednesday, Dec 2, 2026 08:05:00 local
export const INITIAL_CLOCK_MS = new Date(2026, 11, 2, 8, 5, 0).getTime()
export const TODAY_STR = '2026-12-02'

export const SITES: Site[] = [
  {
    id: 'site-1',
    name: 'Downtown Site',
    code: 'DT-01',
    address: '410 Mercer St, Sector 4',
    lat: 40.7231,
    lng: -74.0005,
    radiusMeters: 120,
    activeCrewTarget: 8,
  },
  {
    id: 'site-2',
    name: 'Harbor Depot',
    code: 'HD-02',
    address: 'Pier 18, South Slip',
    lat: 40.7012,
    lng: -74.0142,
    radiusMeters: 150,
    activeCrewTarget: 4,
  },
  {
    id: 'site-3',
    name: 'North Yard',
    code: 'NY-03',
    address: '880 Industrial Pkwy',
    lat: 40.7489,
    lng: -73.9851,
    radiusMeters: 200,
    activeCrewTarget: 2,
  },
]

export const EMPLOYEES: Employee[] = [
  { id: 'emp-1', name: 'Amara Okafor', initials: 'AO', roleTitle: 'Lead Rigger', surfaceRole: 'employee', siteId: 'site-1', hourlyRate: 28, phone: '+1 (555) 201-4410', leaveBalanceDays: 6, deviceFingerprint: 'dev-amara-ios18' },
  { id: 'emp-2', name: 'Marcus Vance', initials: 'MV', roleTitle: 'Site Manager', surfaceRole: 'manager', siteId: 'site-1', hourlyRate: 42, phone: '+1 (555) 201-1002', leaveBalanceDays: 12, deviceFingerprint: 'dev-marcus-web' },
  { id: 'emp-3', name: 'Elena Rostova', initials: 'ER', roleTitle: 'Operations Admin', surfaceRole: 'admin', siteId: 'site-1', hourlyRate: 48, phone: '+1 (555) 201-0001', leaveBalanceDays: 14, deviceFingerprint: 'dev-elena-mac' },
  { id: 'emp-4', name: 'Marco Silva', initials: 'MS', roleTitle: 'Forklift Operator', surfaceRole: 'employee', siteId: 'site-1', hourlyRate: 26, phone: '+1 (555) 201-8831', leaveBalanceDays: 4, deviceFingerprint: 'dev-marco-android' },
  { id: 'emp-5', name: 'Priya Patel', initials: 'PP', roleTitle: 'Safety Tech', surfaceRole: 'employee', siteId: 'site-1', hourlyRate: 30, phone: '+1 (555) 201-3392', leaveBalanceDays: 8, deviceFingerprint: 'dev-priya-ios' },
  { id: 'emp-6', name: 'Devon Brooks', initials: 'DB', roleTitle: 'Steel Fabricator', surfaceRole: 'employee', siteId: 'site-1', hourlyRate: 31, phone: '+1 (555) 201-7720', leaveBalanceDays: 5, deviceFingerprint: 'dev-devon-android' },
  { id: 'emp-7', name: 'Lin Wei', initials: 'LW', roleTitle: 'Crane Signal', surfaceRole: 'employee', siteId: 'site-1', hourlyRate: 29, phone: '+1 (555) 201-6619', leaveBalanceDays: 9, deviceFingerprint: 'dev-lin-ios' },
  { id: 'emp-8', name: 'Carlos Mendez', initials: 'CM', roleTitle: 'Concrete Finisher', surfaceRole: 'employee', siteId: 'site-1', hourlyRate: 27, phone: '+1 (555) 201-5512', leaveBalanceDays: 3, deviceFingerprint: 'dev-carlos-android' },
  { id: 'emp-9', name: 'Nadia Hassan', initials: 'NH', roleTitle: 'Dock Coordinator', surfaceRole: 'employee', siteId: 'site-2', hourlyRate: 28, phone: '+1 (555) 201-9940', leaveBalanceDays: 7, deviceFingerprint: 'dev-nadia-ios' },
  { id: 'emp-10', name: 'Samir Koury', initials: 'SK', roleTitle: 'Cargo Loader', surfaceRole: 'employee', siteId: 'site-2', hourlyRate: 24, phone: '+1 (555) 201-4123', leaveBalanceDays: 6, deviceFingerprint: 'dev-samir-android' },
  { id: 'emp-11', name: 'Tessa Lindqvist', initials: 'TL', roleTitle: 'Logistics Tech', surfaceRole: 'employee', siteId: 'site-2', hourlyRate: 27, phone: '+1 (555) 201-2284', leaveBalanceDays: 10, deviceFingerprint: 'dev-tessa-ios' },
  { id: 'emp-12', name: 'Jordan Blake', initials: 'JB', roleTitle: 'Yard Driver', surfaceRole: 'employee', siteId: 'site-3', hourlyRate: 25, phone: '+1 (555) 201-7190', leaveBalanceDays: 5, deviceFingerprint: 'dev-jordan-android' },
  { id: 'emp-13', name: 'Kofi Mensah', initials: 'KM', roleTitle: 'Equipment Tech', surfaceRole: 'employee', siteId: 'site-3', hourlyRate: 29, phone: '+1 (555) 201-6033', leaveBalanceDays: 8, deviceFingerprint: 'dev-kofi-ios' },
  { id: 'emp-14', name: 'Hannah Abbott', initials: 'HA', roleTitle: 'Site Inspector', surfaceRole: 'employee', siteId: 'site-2', hourlyRate: 32, phone: '+1 (555) 201-8401', leaveBalanceDays: 11, deviceFingerprint: 'dev-hannah-ios' },
]

function makeInitialState() {
  const t = INITIAL_CLOCK_MS
  const min = 60 * 1000

  const shifts: Shift[] = [
    // Morning 08:00 - 16:00
    { id: 'sh-1', employeeId: 'emp-1', siteId: 'site-1', date: TODAY_STR, startTime: '08:00', endTime: '16:00', roleLabel: 'Lead Rigger' },
    { id: 'sh-2', employeeId: 'emp-4', siteId: 'site-1', date: TODAY_STR, startTime: '08:00', endTime: '16:00', roleLabel: 'Forklift Operator' },
    { id: 'sh-3', employeeId: 'emp-6', siteId: 'site-1', date: TODAY_STR, startTime: '08:00', endTime: '16:00', roleLabel: 'Steel Fabricator' },
    { id: 'sh-4', employeeId: 'emp-7', siteId: 'site-1', date: TODAY_STR, startTime: '08:00', endTime: '16:00', roleLabel: 'Crane Signal' },
    { id: 'sh-5', employeeId: 'emp-8', siteId: 'site-1', date: TODAY_STR, startTime: '08:00', endTime: '16:00', roleLabel: 'Concrete Finisher' },
    { id: 'sh-6', employeeId: 'emp-9', siteId: 'site-2', date: TODAY_STR, startTime: '08:00', endTime: '16:00', roleLabel: 'Dock Coordinator' },
    { id: 'sh-7', employeeId: 'emp-10', siteId: 'site-2', date: TODAY_STR, startTime: '08:00', endTime: '16:00', roleLabel: 'Cargo Loader' },
    { id: 'sh-8', employeeId: 'emp-12', siteId: 'site-3', date: TODAY_STR, startTime: '08:00', endTime: '16:00', roleLabel: 'Yard Driver' },
    // Afternoon 14:00 - 22:00 (NOT late at 08:05!)
    { id: 'sh-9', employeeId: 'emp-11', siteId: 'site-2', date: TODAY_STR, startTime: '14:00', endTime: '22:00', roleLabel: 'Logistics Tech' },
    { id: 'sh-10', employeeId: 'emp-13', siteId: 'site-3', date: TODAY_STR, startTime: '14:00', endTime: '22:00', roleLabel: 'Equipment Tech' },
    { id: 'sh-11', employeeId: 'emp-14', siteId: 'site-2', date: TODAY_STR, startTime: '14:00', endTime: '22:00', roleLabel: 'Site Inspector' },
    // Tomorrow
    { id: 'sh-12', employeeId: 'emp-1', siteId: 'site-1', date: '2026-12-03', startTime: '08:00', endTime: '16:00', roleLabel: 'Lead Rigger' },
    { id: 'sh-13', employeeId: 'emp-4', siteId: 'site-1', date: '2026-12-03', startTime: '08:00', endTime: '16:00', roleLabel: 'Forklift Operator' },
  ]

  const events: AttendanceEvent[] = [
    { id: 'ev-101', employeeId: 'emp-1', siteId: 'site-1', shiftId: 'sh-1', type: 'clock_in', timestamp: t - 7 * min, method: 'manager_key', keyId: 'key-101', distanceMeters: 18, gpsAccuracyMeters: 9, deviceFingerprint: 'dev-amara-ios18', status: 'verified', receiptHash: '0x9a4f...c12e' },
    { id: 'ev-102', employeeId: 'emp-6', siteId: 'site-1', shiftId: 'sh-3', type: 'clock_in', timestamp: t - 11 * min, method: 'manager_key', keyId: 'key-102', distanceMeters: 24, gpsAccuracyMeters: 12, deviceFingerprint: 'dev-devon-android', status: 'verified', receiptHash: '0x3b1d...88a0' },
    { id: 'ev-103', employeeId: 'emp-7', siteId: 'site-1', shiftId: 'sh-4', type: 'clock_in', timestamp: t - 9 * min, method: 'manager_key', keyId: 'key-103', distanceMeters: 11, gpsAccuracyMeters: 8, deviceFingerprint: 'dev-lin-ios', status: 'verified', receiptHash: '0x7c2e...41b9' },
    { id: 'ev-104', employeeId: 'emp-8', siteId: 'site-1', shiftId: 'sh-5', type: 'clock_in', timestamp: t - 6 * min, method: 'manager_key', keyId: 'key-104', distanceMeters: 31, gpsAccuracyMeters: 14, deviceFingerprint: 'dev-carlos-android', status: 'verified', receiptHash: '0x5d8a...22f1' },
    { id: 'ev-105', employeeId: 'emp-9', siteId: 'site-2', shiftId: 'sh-6', type: 'clock_in', timestamp: t - 14 * min, method: 'manager_key', keyId: 'key-105', distanceMeters: 19, gpsAccuracyMeters: 10, deviceFingerprint: 'dev-nadia-ios', status: 'verified', receiptHash: '0x1e6b...90d4' },
    { id: 'ev-106', employeeId: 'emp-10', siteId: 'site-2', shiftId: 'sh-7', type: 'clock_in', timestamp: t - 8 * min, method: 'manager_key', keyId: 'key-106', distanceMeters: 42, gpsAccuracyMeters: 18, deviceFingerprint: 'dev-samir-android', status: 'verified', receiptHash: '0x4f9c...77e2' },
    { id: 'ev-107', employeeId: 'emp-12', siteId: 'site-3', shiftId: 'sh-8', type: 'clock_in', timestamp: t - 4 * min, method: 'manager_key', keyId: 'key-107', distanceMeters: 28, gpsAccuracyMeters: 11, deviceFingerprint: 'dev-jordan-android', status: 'verified', receiptHash: '0x8a0d...63c5' },
  ]

  const keys: ManagerKey[] = [
    {
      id: 'key-live-1',
      code: '482910',
      employeeId: 'emp-4', // Marco Silva
      siteId: 'site-1',
      issuedBy: 'emp-2',
      issuedAt: t - 15 * 1000,
      expiresAt: t + 45 * 1000,
      status: 'active',
    },
  ]

  const anomalies: AnomalyAlert[] = [
    {
      id: 'anom-1',
      eventId: 'ev-106',
      employeeId: 'emp-10',
      siteId: 'site-2',
      type: 'low_accuracy',
      severity: 'medium',
      explanation: 'Samir Koury checked in at Harbor Depot with 18m GPS accuracy (threshold 15m) near steel container wall.',
      detectedAt: t - 8 * min,
      status: 'open',
    },
  ]

  const leaveRequests: LeaveRequest[] = [
    {
      id: 'lv-1',
      employeeId: 'emp-1',
      type: 'annual',
      startDate: '2026-12-10',
      endDate: '2026-12-11',
      days: 2,
      reason: 'Family travel',
      status: 'pending',
      submittedAt: t - 24 * 60 * min,
    },
    {
      id: 'lv-2',
      employeeId: 'emp-5',
      type: 'sick',
      startDate: TODAY_STR,
      endDate: TODAY_STR,
      days: 1,
      reason: 'Dental appointment',
      status: 'approved',
      submittedAt: t - 18 * 60 * min,
      reviewedBy: 'emp-2',
    },
  ]

  const tasks: TaskItem[] = [
    { id: 'tsk-1', title: 'Inspect crane sling shackles (Bay 2)', siteId: 'site-1', assigneeId: 'emp-1', shiftDate: TODAY_STR, priority: 'high', completed: true, completedAt: t - 2 * min },
    { id: 'tsk-2', title: 'Log perimeter gate seal numbers', siteId: 'site-1', assigneeId: 'emp-1', shiftDate: TODAY_STR, priority: 'normal', completed: false },
    { id: 'tsk-3', title: 'Verify torque on Tower B bolts', siteId: 'site-1', assigneeId: 'emp-1', shiftDate: TODAY_STR, priority: 'high', completed: false },
    { id: 'tsk-4', title: 'Confirm afternoon riggers handoff', siteId: 'site-1', assigneeId: 'emp-1', shiftDate: TODAY_STR, priority: 'normal', completed: false },
    { id: 'tsk-5', title: 'Unload Pier 18 container batch #44', siteId: 'site-2', assigneeId: 'emp-9', shiftDate: TODAY_STR, priority: 'high', completed: false },
  ]

  const messages: ChatMessage[] = [
    { id: 'msg-1', channelId: 'downtown', senderId: 'emp-2', text: 'Morning crew: Bay 2 crane inspection is priority before 09:00.', timestamp: t - 20 * min, isPinned: true },
    { id: 'msg-2', channelId: 'downtown', senderId: 'emp-1', text: 'Shackles inspected and logged. Moving to Tower B.', timestamp: t - 3 * min },
    { id: 'msg-3', channelId: 'all', senderId: 'emp-3', text: 'Reminder: winter PPE checks are active across all 3 sites.', timestamp: t - 45 * min },
    { id: 'msg-4', channelId: 'managers', senderId: 'emp-2', text: 'Marco Silva is 5m late at Downtown; issued ManagerKey 482910.', timestamp: t - 1 * min },
  ]

  const auditTrail: AuditEntry[] = [
    { id: 'aud-1', timestamp: t - 15 * 1000, actorId: 'emp-2', actorRole: 'manager', action: 'ISSUE_MANAGER_KEY', targetId: 'emp-4', details: 'Issued 60s ManagerKey for Marco Silva at Downtown Site', category: 'key' },
    { id: 'aud-2', timestamp: t - 7 * min, actorId: 'emp-1', actorRole: 'employee', action: 'CLOCK_IN_VERIFIED', targetId: 'ev-101', details: 'Amara Okafor clocked in at Downtown Site (18m from center)', category: 'attendance' },
    { id: 'aud-3', timestamp: t - 8 * min, actorId: 'emp-2', actorRole: 'manager', action: 'ANOMALY_FLAGGED', targetId: 'anom-1', details: 'Low GPS accuracy (18m) flagged for Samir Koury at Harbor Depot', category: 'ai' },
  ]

  const policies: PolicySettings = {
    geofenceRadiusDefault: 120,
    keyTtlSeconds: 60,
    maxKeyAttempts: 3,
    requireGpsAccuracyMeters: 15,
    allowOfflineQueue: true,
  }

  return {
    clockMs: t,
    clockRunning: true,
    activeRole: 'employee' as Role,
    activeUserId: 'emp-1',
    sites: SITES,
    employees: EMPLOYEES,
    shifts,
    events,
    keys,
    anomalies,
    leaveRequests,
    tasks,
    messages,
    auditTrail,
    policies,
    offlineMode: false,
    tourOpen: false,
    tourStep: 0,
  }
}

export interface CrewStoreState {
  clockMs: number
  clockRunning: boolean
  activeRole: Role
  activeUserId: string
  sites: Site[]
  employees: Employee[]
  shifts: Shift[]
  events: AttendanceEvent[]
  keys: ManagerKey[]
  anomalies: AnomalyAlert[]
  leaveRequests: LeaveRequest[]
  tasks: TaskItem[]
  messages: ChatMessage[]
  auditTrail: AuditEntry[]
  policies: PolicySettings
  offlineMode: boolean
  tourOpen: boolean
  tourStep: number

  // Clock actions
  tickClock: () => void
  advanceClock: (ms: number) => void
  toggleClockRunning: () => void
  resetDemo: () => void

  // Role & UI actions
  setRole: (role: Role) => void
  setOfflineMode: (offline: boolean) => void
  setTour: (open: boolean, step?: number) => void

  // Core flows
  issueManagerKey: (employeeId: string, siteId: string) => ManagerKey
  attemptCheckIn: (params: {
    employeeId: string
    siteId: string
    code: string
    distanceMeters: number
    gpsAccuracyMeters: number
    deviceFingerprint?: string
  }) => { ok: boolean; error?: string; event: AttendanceEvent }
  clockOut: (employeeId: string) => void
  syncOfflineQueue: () => number
  toggleTask: (taskId: string) => void
  submitLeave: (req: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>) => void
  reviewLeave: (leaveId: string, decision: 'approved' | 'rejected') => void
  sendChat: (channelId: ChatMessage['channelId'], text: string) => void
  resolveAnomaly: (anomalyId: string, decision: 'approved' | 'escalated') => void
  simulateSpoof: (kind: 'gps_spoof' | 'key_reuse' | 'buddy_punch') => AnomalyAlert
  updatePolicies: (patch: Partial<PolicySettings>) => void
  addAudit: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void
}

export const useCrewStore = create<CrewStoreState>()(
  persist(
    (set, get) => ({
      ...makeInitialState(),

      tickClock: () => {
        const { clockRunning, clockMs, keys } = get()
        if (!clockRunning) return
        const nextMs = clockMs + 1000
        const updatedKeys = keys.map((k) =>
          k.status === 'active' && k.expiresAt <= nextMs ? { ...k, status: 'expired' as const } : k
        )
        set({ clockMs: nextMs, keys: updatedKeys })
      },

      advanceClock: (ms) => {
        const nextMs = get().clockMs + ms
        const updatedKeys = get().keys.map((k) =>
          k.status === 'active' && k.expiresAt <= nextMs ? { ...k, status: 'expired' as const } : k
        )
        set({ clockMs: nextMs, keys: updatedKeys })
      },

      toggleClockRunning: () => set((s) => ({ clockRunning: !s.clockRunning })),

      resetDemo: () => set(makeInitialState()),

      setRole: (role) => {
        const userByRole: Record<Role, string> = {
          employee: 'emp-1',
          manager: 'emp-2',
          admin: 'emp-3',
        }
        set({ activeRole: role, activeUserId: userByRole[role] })
      },

      setOfflineMode: (offline) => set({ offlineMode: offline }),

      setTour: (open, step) =>
        set((s) => ({ tourOpen: open, tourStep: step !== undefined ? step : s.tourStep })),

      issueManagerKey: (employeeId, siteId) => {
        const { clockMs, policies, activeUserId, keys, employees, sites } = get()
        const code = String(Math.floor(100000 + Math.random() * 900000))
        const newKey: ManagerKey = {
          id: `key-${Date.now()}`,
          code,
          employeeId,
          siteId,
          issuedBy: activeUserId,
          issuedAt: clockMs,
          expiresAt: clockMs + policies.keyTtlSeconds * 1000,
          status: 'active',
        }
        const emp = employees.find((e) => e.id === employeeId)
        const site = sites.find((s) => s.id === siteId)
        set({
          keys: [newKey, ...keys.map((k) => (k.employeeId === employeeId && k.status === 'active' ? { ...k, status: 'revoked' as const } : k))],
        })
        get().addAudit({
          actorId: activeUserId,
          actorRole: get().activeRole,
          action: 'ISSUE_MANAGER_KEY',
          targetId: employeeId,
          details: `Issued ${policies.keyTtlSeconds}s ManagerKey ${code} for ${emp?.name ?? employeeId} at ${site?.name ?? siteId}`,
          category: 'key',
        })
        return newKey
      },

      attemptCheckIn: ({ employeeId, siteId, code, distanceMeters, gpsAccuracyMeters, deviceFingerprint }) => {
        const state = get()
        const { clockMs, keys, sites, policies, offlineMode, employees } = state
        const site = sites.find((s) => s.id === siteId) ?? sites[0]
        const emp = employees.find((e) => e.id === employeeId)
        const fp = deviceFingerprint ?? emp?.deviceFingerprint ?? 'dev-unknown'

        if (offlineMode && policies.allowOfflineQueue) {
          const ev: AttendanceEvent = {
            id: `ev-${Date.now()}`,
            employeeId,
            siteId,
            type: 'offline_queued',
            timestamp: clockMs,
            method: 'offline_token',
            distanceMeters,
            gpsAccuracyMeters,
            deviceFingerprint: fp,
            status: 'queued',
            receiptHash: `0xoff...${Math.floor(1000 + Math.random() * 9000)}`,
          }
          set({ events: [ev, ...state.events] })
          get().addAudit({
            actorId: employeeId,
            actorRole: 'employee',
            action: 'OFFLINE_CHECKIN_QUEUED',
            targetId: ev.id,
            details: `${emp?.name ?? employeeId} queued offline check-in token at ${site.name}`,
            category: 'attendance',
          })
          return { ok: true, event: ev }
        }

        const matchedKey = keys.find((k) => k.code === code.trim())
        let error: string | undefined

        if (!matchedKey) {
          error = 'Invalid ManagerKey PIN. Ask your site manager for a fresh 60s code.'
        } else if (matchedKey.status === 'used') {
          error = 'This ManagerKey has already been used.'
        } else if (matchedKey.status === 'expired' || matchedKey.expiresAt <= clockMs) {
          error = 'This ManagerKey expired. Request a new 60s code.'
        } else if (matchedKey.employeeId !== employeeId) {
          error = 'This ManagerKey is bound to a different crew member.'
        } else if (matchedKey.siteId !== siteId) {
          error = `This ManagerKey is bound to ${sites.find((s) => s.id === matchedKey.siteId)?.name ?? 'another site'}.`
        } else if (distanceMeters > site.radiusMeters) {
          error = `Outside geofence (${distanceMeters}m away; limit ${site.radiusMeters}m).`
        } else if (gpsAccuracyMeters > policies.requireGpsAccuracyMeters) {
          error = `Low GPS accuracy (±${gpsAccuracyMeters}m; max ±${policies.requireGpsAccuracyMeters}m). Step away from steel cover.`
        }

        if (error) {
          const ev: AttendanceEvent = {
            id: `ev-${Date.now()}`,
            employeeId,
            siteId,
            type: 'failed_attempt',
            timestamp: clockMs,
            method: 'manager_key',
            keyId: matchedKey?.id,
            distanceMeters,
            gpsAccuracyMeters,
            deviceFingerprint: fp,
            status: 'rejected',
            flagReason: error,
          }
          set({ events: [ev, ...state.events] })
          get().addAudit({
            actorId: employeeId,
            actorRole: 'employee',
            action: 'CHECKIN_REJECTED',
            targetId: ev.id,
            details: `${emp?.name ?? employeeId} check-in rejected: ${error}`,
            category: 'attendance',
          })
          return { ok: false, error, event: ev }
        }

        const ev: AttendanceEvent = {
          id: `ev-${Date.now()}`,
          employeeId,
          siteId,
          type: 'clock_in',
          timestamp: clockMs,
          method: 'manager_key',
          keyId: matchedKey!.id,
          distanceMeters,
          gpsAccuracyMeters,
          deviceFingerprint: fp,
          status: 'verified',
          receiptHash: `0x${Math.random().toString(16).slice(2, 6)}...${Math.random().toString(16).slice(2, 6)}`,
        }
        set({
          events: [ev, ...state.events],
          keys: state.keys.map((k) => (k.id === matchedKey!.id ? { ...k, status: 'used', usedAt: clockMs } : k)),
        })
        get().addAudit({
          actorId: employeeId,
          actorRole: 'employee',
          action: 'CLOCK_IN_VERIFIED',
          targetId: ev.id,
          details: `${emp?.name ?? employeeId} clocked in at ${site.name} (${distanceMeters}m, ±${gpsAccuracyMeters}m)`,
          category: 'attendance',
        })
        return { ok: true, event: ev }
      },

      clockOut: (employeeId) => {
        const state = get()
        const emp = state.employees.find((e) => e.id === employeeId)
        const ev: AttendanceEvent = {
          id: `ev-${Date.now()}`,
          employeeId,
          siteId: emp?.siteId ?? 'site-1',
          type: 'clock_out',
          timestamp: state.clockMs,
          method: 'manager_key',
          distanceMeters: 15,
          gpsAccuracyMeters: 10,
          deviceFingerprint: emp?.deviceFingerprint ?? 'dev-unknown',
          status: 'verified',
        }
        set({ events: [ev, ...state.events] })
        get().addAudit({
          actorId: employeeId,
          actorRole: 'employee',
          action: 'CLOCK_OUT',
          targetId: ev.id,
          details: `${emp?.name ?? employeeId} clocked out`,
          category: 'attendance',
        })
      },

      syncOfflineQueue: () => {
        const state = get()
        const queued = state.events.filter((e) => e.status === 'queued')
        if (queued.length === 0) return 0
        set({
          events: state.events.map((e) =>
            e.status === 'queued' ? { ...e, type: 'clock_in', status: 'verified' } : e
          ),
        })
        get().addAudit({
          actorId: state.activeUserId,
          actorRole: state.activeRole,
          action: 'OFFLINE_QUEUE_SYNCED',
          details: `Reconciled ${queued.length} offline check-in token(s)`,
          category: 'attendance',
        })
        return queued.length
      },

      toggleTask: (taskId) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId ? { ...t, completed: !t.completed, completedAt: !t.completed ? s.clockMs : undefined } : t
          ),
        })),

      submitLeave: (req) => {
        const newReq: LeaveRequest = {
          ...req,
          id: `lv-${Date.now()}`,
          status: 'pending',
          submittedAt: get().clockMs,
        }
        set((s) => ({ leaveRequests: [newReq, ...s.leaveRequests] }))
        get().addAudit({
          actorId: req.employeeId,
          actorRole: 'employee',
          action: 'LEAVE_SUBMITTED',
          targetId: newReq.id,
          details: `Submitted ${req.days}d ${req.type} leave (${req.startDate} to ${req.endDate})`,
          category: 'approval',
        })
      },

      reviewLeave: (leaveId, decision) => {
        const state = get()
        set({
          leaveRequests: state.leaveRequests.map((l) =>
            l.id === leaveId ? { ...l, status: decision, reviewedBy: state.activeUserId } : l
          ),
        })
        get().addAudit({
          actorId: state.activeUserId,
          actorRole: state.activeRole,
          action: decision === 'approved' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
          targetId: leaveId,
          details: `Leave request ${leaveId} ${decision}`,
          category: 'approval',
        })
      },

      sendChat: (channelId, text) => {
        const state = get()
        const msg: ChatMessage = {
          id: `msg-${Date.now()}`,
          channelId,
          senderId: state.activeUserId,
          text,
          timestamp: state.clockMs,
        }
        set({ messages: [...state.messages, msg] })
      },

      resolveAnomaly: (anomalyId, decision) => {
        const state = get()
        set({
          anomalies: state.anomalies.map((a) =>
            a.id === anomalyId
              ? { ...a, status: decision, resolvedBy: state.activeUserId, resolvedAt: state.clockMs }
              : a
          ),
        })
        get().addAudit({
          actorId: state.activeUserId,
          actorRole: state.activeRole,
          action: decision === 'approved' ? 'ANOMALY_APPROVED' : 'ANOMALY_ESCALATED',
          targetId: anomalyId,
          details: `Manager ${decision} anomaly ${anomalyId}`,
          category: 'ai',
        })
      },

      simulateSpoof: (kind) => {
        const state = get()
        const t = state.clockMs
        const explanations: Record<typeof kind, { empId: string; siteId: string; msg: string; dist: number; acc: number }> = {
          gps_spoof: {
            empId: 'emp-4',
            siteId: 'site-1',
            msg: 'Impossible travel: Marco Silva device jumped 14.2 km in 40 seconds with mock-location flag.',
            dist: 14200,
            acc: 5,
          },
          key_reuse: {
            empId: 'emp-6',
            siteId: 'site-1',
            msg: 'Key reuse attempt: ManagerKey 482910 was already consumed on dev-devon-android 2m ago.',
            dist: 22,
            acc: 10,
          },
          buddy_punch: {
            empId: 'emp-7',
            siteId: 'site-1',
            msg: 'Unusual device fingerprint: Lin Wei key entered from dev-carlos-android (Carlos Mendez phone).',
            dist: 15,
            acc: 9,
          },
        }
        const cfg = explanations[kind]
        const ev: AttendanceEvent = {
          id: `ev-spoof-${Date.now()}`,
          employeeId: cfg.empId,
          siteId: cfg.siteId,
          type: 'failed_attempt',
          timestamp: t,
          method: 'manager_key',
          distanceMeters: cfg.dist,
          gpsAccuracyMeters: cfg.acc,
          deviceFingerprint: 'dev-spoof-sim',
          status: 'flagged',
          flagReason: cfg.msg,
        }
        const anom: AnomalyAlert = {
          id: `anom-${Date.now()}`,
          eventId: ev.id,
          employeeId: cfg.empId,
          siteId: cfg.siteId,
          type: kind === 'buddy_punch' ? 'unusual_device' : kind,
          severity: 'high',
          explanation: cfg.msg,
          detectedAt: t,
          status: 'open',
        }
        set({
          events: [ev, ...state.events],
          anomalies: [anom, ...state.anomalies],
        })
        get().addAudit({
          actorId: 'emp-2',
          actorRole: 'manager',
          action: 'SPOOF_DETECTED',
          targetId: anom.id,
          details: cfg.msg,
          category: 'ai',
        })
        return anom
      },

      updatePolicies: (patch) => {
        set((s) => ({ policies: { ...s.policies, ...patch } }))
        get().addAudit({
          actorId: get().activeUserId,
          actorRole: get().activeRole,
          action: 'POLICY_UPDATED',
          details: `Updated policy: ${Object.keys(patch).join(', ')}`,
          category: 'policy',
        })
      },

      addAudit: (entry) =>
        set((s) => ({
          auditTrail: [
            { ...entry, id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, timestamp: s.clockMs },
            ...s.auditTrail,
          ],
        })),
    }),
    {
      name: 'crewoss-demo-store-v1',
    }
  )
)

// Derived selectors (Single Source of Truth)
export function getCheckedInEmployeeIds(events: AttendanceEvent[]): Set<string> {
  const latestByEmp = new Map<string, AttendanceEvent>()
  for (const ev of events) {
    if (ev.type === 'clock_in' || ev.type === 'clock_out') {
      const prev = latestByEmp.get(ev.employeeId)
      if (!prev || ev.timestamp > prev.timestamp) {
        latestByEmp.set(ev.employeeId, ev)
      }
    }
  }
  const active = new Set<string>()
  for (const [empId, ev] of latestByEmp) {
    if (ev.type === 'clock_in' && ev.status !== 'rejected') {
      active.add(empId)
    }
  }
  return active
}

export function getShiftStatus(
  shift: Shift,
  events: AttendanceEvent[],
  clockMs: number
): 'on_shift' | 'late' | 'scheduled' | 'completed' {
  const checkedIn = getCheckedInEmployeeIds(events)
  if (checkedIn.has(shift.employeeId)) return 'on_shift'
  const [sh, sm] = shift.startTime.split(':').map(Number)
  const [eh, em] = shift.endTime.split(':').map(Number)
  const d = new Date(clockMs)
  const shiftDate = new Date(shift.date + 'T00:00:00')
  if (d.toDateString() !== shiftDate.toDateString()) return 'scheduled'
  const nowMins = d.getHours() * 60 + d.getMinutes()
  const startMins = sh * 60 + sm
  const endMins = eh * 60 + em
  if (nowMins >= endMins) return 'completed'
  if (nowMins > startMins) return 'late'
  return 'scheduled'
}
