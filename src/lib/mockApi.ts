import { format } from 'date-fns'
import type { CrewStoreState } from './store'
import { getCheckedInEmployeeIds, getShiftStatus, TODAY_STR } from './store'
import type { Role } from './types'

export function formatClockDate(ms: number): string {
  return format(new Date(ms), 'EEE dd MMM yyyy')
}

export function formatClockTime(ms: number): string {
  return format(new Date(ms), 'HH:mm')
}

export function formatClockSeconds(ms: number): string {
  return format(new Date(ms), 'HH:mm:ss')
}

export interface BriefSentence {
  text: string
  citations: { id: string; label: string }[]
}

export interface ShiftBrief {
  generatedAt: number
  confidence: 'high' | 'medium' | 'low'
  sentences: BriefSentence[]
  usedSources: string[]
  excludedSources: string[]
  hasEnoughData: boolean
}

export function generateShiftBrief(state: CrewStoreState): ShiftBrief {
  const checkedIn = getCheckedInEmployeeIds(state.events)
  const todayShifts = state.shifts.filter((s) => s.date === TODAY_STR)
  const morningShifts = todayShifts.filter((s) => s.startTime < '12:00')

  if (todayShifts.length === 0) {
    return {
      generatedAt: state.clockMs,
      confidence: 'low',
      sentences: [],
      usedSources: [],
      excludedSources: ['Private crew chat', 'Personal phone numbers'],
      hasEnoughData: false,
    }
  }

  const lateShifts = morningShifts.filter((s) => getShiftStatus(s, state.events, state.clockMs) === 'late')
  const openAnomalies = state.anomalies.filter((a) => a.status === 'open')
  const approvedLeaveToday = state.leaveRequests.filter(
    (l) => l.status === 'approved' && l.startDate <= TODAY_STR && l.endDate >= TODAY_STR
  )

  const sentences: BriefSentence[] = [
    {
      text: `${checkedIn.size} of ${morningShifts.length} morning crew are verified on-site across ${state.sites.length} active locations.`,
      citations: state.events
        .filter((e) => e.type === 'clock_in' && e.status === 'verified')
        .slice(0, 3)
        .map((e) => ({ id: e.id, label: e.id })),
    },
  ]

  if (lateShifts.length > 0) {
    const names = lateShifts
      .map((s) => state.employees.find((e) => e.id === s.employeeId)?.name ?? s.employeeId)
      .join(', ')
    sentences.push({
      text: `${lateShifts.length} morning shift(s) not yet clocked in (${names}); ManagerKey issued for rapid gate check-in.`,
      citations: lateShifts.map((s) => ({ id: s.id, label: s.id })),
    })
  } else {
    sentences.push({
      text: 'All scheduled morning crew have checked in on time.',
      citations: [{ id: 'sh-1', label: 'morning-roster' }],
    })
  }

  if (openAnomalies.length > 0) {
    sentences.push({
      text: `${openAnomalies.length} open verification alert(s) require manager review before payroll lock.`,
      citations: openAnomalies.map((a) => ({ id: a.id, label: a.id })),
    })
  }

  if (approvedLeaveToday.length > 0) {
    sentences.push({
      text: `${approvedLeaveToday.length} crew member(s) on approved leave today.`,
      citations: approvedLeaveToday.map((l) => ({ id: l.id, label: l.id })),
    })
  }

  return {
    generatedAt: state.clockMs,
    confidence: openAnomalies.length > 0 ? 'medium' : 'high',
    sentences,
    usedSources: [
      `${state.events.length} attendance events`,
      `${todayShifts.length} scheduled shifts`,
      `${state.leaveRequests.length} leave records`,
      `${state.anomalies.length} anomaly flags`,
    ],
    excludedSources: [
      'Unverified crew chat messages (untrusted input)',
      'Personal phone numbers & home addresses',
      'Other organizations',
    ],
    hasEnoughData: true,
  }
}

export interface CopilotResponse {
  answer: string
  citations: string[]
  refused: boolean
  permissionNote: string
}

export function queryCrewCopilot(prompt: string, role: Role, state: CrewStoreState): CopilotResponse {
  const q = prompt.toLowerCase()

  // Permission boundary check
  if (role === 'employee' && (q.includes('payroll') || q.includes('wage') || q.includes('rate') || q.includes('marco') || q.includes('everyone'))) {
    return {
      answer: 'Access denied: Employee role cannot query other crew members’ attendance, wages, or payroll records. Switch to Manager or Admin in Demo Roles to inspect crew-wide data.',
      citations: [],
      refused: true,
      permissionNote: 'Boundary: Employee scope (own shifts & tasks only)',
    }
  }

  if (q.includes('late') || q.includes('tomorrow') || q.includes('risk')) {
    const late = state.shifts.filter((s) => s.date === TODAY_STR && getShiftStatus(s, state.events, state.clockMs) === 'late')
    const names = late.map((s) => state.employees.find((e) => e.id === s.employeeId)?.name).filter(Boolean)
    return {
      answer: names.length
        ? `Currently late: ${names.join(', ')}. Based on recent check-in timestamps, Marco Silva has an active 60s ManagerKey (482910) pending at Downtown Site.`
        : 'No crew members are currently late. All morning shifts are verified on-site.',
      citations: late.map((s) => s.id),
      refused: false,
      permissionNote: `Scope: ${role} (authorized shift & attendance records)`,
    }
  }

  if (q.includes('cover') || q.includes('marco')) {
    return {
      answer: 'Drafted cover request: "Hi Devon/Carlos — Marco Silva is delayed at Downtown Site. Can either of you cover Bay 2 forklift staging for 30 mins? Reply in #downtown." (Human approval required before posting.)',
      citations: ['sh-2', 'emp-6', 'emp-8'],
      refused: false,
      permissionNote: `Scope: ${role} (human-in-the-loop required for broadcast)`,
    }
  }

  if (q.includes('overtime') || q.includes('payroll') || q.includes('dispute')) {
    const verifiedCount = state.events.filter((e) => e.type === 'clock_in' && e.status === 'verified').length
    const flaggedCount = state.anomalies.filter((a) => a.status === 'open').length
    return {
      answer: `Payroll summary: ${verifiedCount} verified clock-ins today with signed receipts. ${flaggedCount} open anomaly flag(s) must be resolved before exporting final hours.`,
      citations: ['ev-101', 'anom-1'],
      refused: false,
      permissionNote: `Scope: ${role} (audit-backed payroll view)`,
    }
  }

  return {
    answer: `CrewOS status at ${formatClockTime(state.clockMs)}: ${getCheckedInEmployeeIds(state.events).size} crew on-site, ${state.anomalies.filter((a) => a.status === 'open').length} open anomalies, ${state.leaveRequests.filter((l) => l.status === 'pending').length} pending leave requests.`,
    citations: ['ev-101', 'anom-1', 'lv-1'],
    refused: false,
    permissionNote: `Scope: ${role} (crew chat excluded as untrusted)`,
  }
}

export function exportAttendanceCsv(state: CrewStoreState): string {
  const header = 'EventID,Employee,Site,Type,Timestamp,Method,DistanceMeters,GpsAccuracyMeters,Status,ReceiptHash'
  const rows = state.events.map((e) => {
    const emp = state.employees.find((x) => x.id === e.employeeId)?.name ?? e.employeeId
    const site = state.sites.find((x) => x.id === e.siteId)?.name ?? e.siteId
    return [
      e.id,
      `"${emp}"`,
      `"${site}"`,
      e.type,
      new Date(e.timestamp).toISOString(),
      e.method,
      e.distanceMeters,
      e.gpsAccuracyMeters,
      e.status,
      e.receiptHash ?? '',
    ].join(',')
  })
  return [header, ...rows].join('\n')
}
