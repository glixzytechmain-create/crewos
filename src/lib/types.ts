export type Role = 'employee' | 'manager' | 'admin'

export interface Site {
  id: string
  name: string
  code: string
  address: string
  lat: number
  lng: number
  radiusMeters: number
  activeCrewTarget: number
}

export interface Employee {
  id: string
  name: string
  initials: string
  roleTitle: string
  surfaceRole: Role
  siteId: string
  hourlyRate: number
  phone: string
  leaveBalanceDays: number
  deviceFingerprint: string
}

export interface Shift {
  id: string
  employeeId: string
  siteId: string
  date: string // YYYY-MM-DD
  startTime: string // HH:mm
  endTime: string // HH:mm
  roleLabel: string
}

export interface ManagerKey {
  id: string
  code: string
  employeeId: string
  siteId: string
  issuedBy: string
  issuedAt: number // epoch ms (simulated clock)
  expiresAt: number // epoch ms (simulated clock)
  usedAt?: number
  status: 'active' | 'used' | 'expired' | 'revoked'
}

export type AttendanceEventType = 'clock_in' | 'clock_out' | 'failed_attempt' | 'offline_queued'
export type AttendanceEventStatus = 'verified' | 'flagged' | 'rejected' | 'queued'

export interface AttendanceEvent {
  id: string
  employeeId: string
  siteId: string
  shiftId?: string
  type: AttendanceEventType
  timestamp: number
  method: 'manager_key' | 'offline_token'
  keyId?: string
  distanceMeters: number
  gpsAccuracyMeters: number
  deviceFingerprint: string
  status: AttendanceEventStatus
  flagReason?: string
  receiptHash?: string
}

export interface AnomalyAlert {
  id: string
  eventId: string
  employeeId: string
  siteId: string
  type: 'gps_spoof' | 'key_reuse' | 'repeated_failures' | 'low_accuracy' | 'unusual_device'
  severity: 'high' | 'medium'
  explanation: string
  detectedAt: number
  status: 'open' | 'approved' | 'escalated'
  resolvedBy?: string
  resolvedAt?: number
}

export interface LeaveRequest {
  id: string
  employeeId: string
  type: 'annual' | 'sick' | 'unpaid'
  startDate: string
  endDate: string
  days: number
  reason: string
  status: 'pending' | 'approved' | 'rejected'
  submittedAt: number
  reviewedBy?: string
}

export interface TaskItem {
  id: string
  title: string
  siteId: string
  assigneeId: string
  shiftDate: string
  priority: 'high' | 'normal'
  completed: boolean
  completedAt?: number
}

export interface ChatMessage {
  id: string
  channelId: 'all' | 'downtown' | 'harbor' | 'managers'
  senderId: string
  text: string
  timestamp: number
  isPinned?: boolean
}

export interface AuditEntry {
  id: string
  timestamp: number
  actorId: string
  actorRole: Role
  action: string
  targetId?: string
  details: string
  category: 'attendance' | 'key' | 'ai' | 'policy' | 'approval'
}

export interface PolicySettings {
  geofenceRadiusDefault: number
  keyTtlSeconds: number
  maxKeyAttempts: number
  requireGpsAccuracyMeters: number
  allowOfflineQueue: boolean
}
