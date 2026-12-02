export type ShiftStatus = 'on-shift' | 'late' | 'not-in' | 'leave' | 'off'

// Single source of truth for the demo. Every screen derives from this so the
// numbers, times and statuses cannot drift apart.
export const DEMO = {
  day: 'Mon 07 Dec',
  dayLong: 'Monday 07 December 2026',
  now: '08:24',
  shiftStart: '08:00',
} as const

export type CrewMember = {
  id: string
  name: string
  initials: string
  role: string
  site: string
  shift: string
  shiftStart: string
  status: ShiftStatus
  checkIn: string | null
}

export const CREW: CrewMember[] = [
  // Downtown — 8
  { id: 'EMP-1042', name: 'Amara Okafor', initials: 'AO', role: 'Line cook', site: 'Downtown', shift: '08:00–16:00', shiftStart: '08:00', status: 'on-shift', checkIn: '07:58' },
  { id: 'EMP-1088', name: 'J. Ruiz', initials: 'JR', role: 'Supervisor', site: 'Downtown', shift: '07:00–15:00', shiftStart: '07:00', status: 'on-shift', checkIn: '06:54' },
  { id: 'EMP-1073', name: 'Priya Shah', initials: 'PS', role: 'Prep cook', site: 'Downtown', shift: '08:00–16:00', shiftStart: '08:00', status: 'late', checkIn: '08:19' },
  { id: 'EMP-1101', name: 'Marco Torres', initials: 'MT', role: 'Server', site: 'Downtown', shift: '08:00–16:00', shiftStart: '08:00', status: 'not-in', checkIn: null },
  { id: 'EMP-1055', name: 'Sofia Marino', initials: 'SM', role: 'Cook', site: 'Downtown', shift: '08:00–16:00', shiftStart: '08:00', status: 'leave', checkIn: null },
  { id: 'EMP-1117', name: 'Tariq Bello', initials: 'TB', role: 'Kitchen porter', site: 'Downtown', shift: '07:00–15:00', shiftStart: '07:00', status: 'on-shift', checkIn: '06:58' },
  { id: 'EMP-1120', name: 'Hana Kim', initials: 'HK', role: 'Server', site: 'Downtown', shift: '08:00–16:00', shiftStart: '08:00', status: 'on-shift', checkIn: '08:01' },
  { id: 'EMP-1124', name: 'Owen Wright', initials: 'OW', role: 'Bartender', site: 'Downtown', shift: '08:00–16:00', shiftStart: '08:00', status: 'on-shift', checkIn: '08:03' },
  // Riverside — 6
  { id: 'EMP-1064', name: 'Lena Fischer', initials: 'LF', role: 'Host', site: 'Riverside', shift: '08:00–16:00', shiftStart: '08:00', status: 'on-shift', checkIn: '08:02' },
  { id: 'EMP-1090', name: 'Devon Clarke', initials: 'DC', role: 'Barista', site: 'Riverside', shift: '08:00–16:00', shiftStart: '08:00', status: 'on-shift', checkIn: '08:05' },
  { id: 'EMP-1112', name: 'Noah Bennett', initials: 'NB', role: 'Server', site: 'Riverside', shift: '12:00–20:00', shiftStart: '12:00', status: 'off', checkIn: null },
  { id: 'EMP-1128', name: 'Grace Adeyemi', initials: 'GA', role: 'Cook', site: 'Riverside', shift: '08:00–16:00', shiftStart: '08:00', status: 'on-shift', checkIn: '07:57' },
  { id: 'EMP-1131', name: 'Ravi Patel', initials: 'RP', role: 'Server', site: 'Riverside', shift: '08:00–16:00', shiftStart: '08:00', status: 'on-shift', checkIn: '08:06' },
  { id: 'EMP-1135', name: 'Mia Novak', initials: 'MN', role: 'Host', site: 'Riverside', shift: '08:00–16:00', shiftStart: '08:00', status: 'late', checkIn: '08:21' },
]

export const HEADCOUNT = CREW.length

export const countStatus = (status: ShiftStatus) => CREW.filter((c) => c.status === status).length

export type Task = {
  title: string
  meta: string
  done: boolean
  priority: 'high' | 'normal'
}

export const TASKS: Task[] = [
  { title: 'Temperature log — walk-in', meta: 'Downtown · due 09:00', done: true, priority: 'high' },
  { title: 'Restock front line', meta: 'Downtown · due 10:30', done: false, priority: 'normal' },
  { title: 'Close-out checklist', meta: 'Downtown · due 15:45', done: false, priority: 'normal' },
  { title: 'Sign off new starter', meta: 'Riverside · due 12:00', done: false, priority: 'high' },
]

export type Approval = {
  id: string
  name: string
  initials: string
  kind: string
  detail: string
  waiting: string
}

export const APPROVALS: Approval[] = [
  { id: 'LV-241', name: 'Sofia Marino', initials: 'SM', kind: 'Leave', detail: 'Thu 10 Dec · 1 day', waiting: '2d' },
  { id: 'LV-238', name: 'Noah Bennett', initials: 'NB', kind: 'Swap', detail: 'Fri 11 Dec · with Lena F.', waiting: '6h' },
  { id: 'LV-236', name: 'Priya Shah', initials: 'PS', kind: 'Leave', detail: 'Mon 14 Dec · half day', waiting: '3h' },
]

export type ShiftRow = {
  time: string
  site: string
  role: string
  crew: number
  coverage: number
  lead: string
}

export const SHIFTS: ShiftRow[] = [
  { time: '07:00–15:00', site: 'Downtown', role: 'Kitchen', crew: 4, coverage: 100, lead: 'J. Ruiz' },
  { time: '08:00–16:00', site: 'Downtown', role: 'Front of house', crew: 4, coverage: 75, lead: 'A. Okafor' },
  { time: '08:00–16:00', site: 'Riverside', role: 'Bar + floor', crew: 4, coverage: 100, lead: 'L. Fischer' },
  { time: '12:00–20:00', site: 'Riverside', role: 'Evening', crew: 2, coverage: 100, lead: 'N. Bennett' },
]

export const COVERAGE = Math.round(
  SHIFTS.reduce((a, s) => a + s.coverage * s.crew, 0) / SHIFTS.reduce((a, s) => a + s.crew, 0),
)

export type Message = {
  from: string
  initials: string
  time: string
  text: string
  mine?: boolean
}

export const MESSAGES: Message[] = [
  { from: 'J. Ruiz', initials: 'JR', time: '07:41', text: 'Morning all — new ManagerKey goes out at 07:57. If you are on the 08:00, be at the Downtown door, not the lot.' },
  { from: 'Lena Fischer', initials: 'LF', time: '07:46', text: 'Riverside is short one host tonight. Anyone able to cover 17:00–21:00?' },
  { from: 'Amara Okafor', initials: 'AO', time: '07:49', text: 'I can cover after my shift if the swap gets approved.', mine: true },
]

export type Anomaly = {
  id: string
  crew: string
  severity: 'high' | 'medium'
  title: string
  detail: string
  refs: string
}

// Surfaces what the Copilot's anomaly pass flagged by correlating attendance,
// ManagerKey and geofence records. Each item cites the records it used.
export const ANOMALIES: Anomaly[] = [
  {
    id: 'AN-01',
    crew: 'Marco Torres',
    severity: 'high',
    title: 'No check-in 24 min after shift start',
    detail: 'ManagerKey issued 07:57 and still unused. No geofence read. Last check-in: yesterday 07:52.',
    refs: 'ATT-1101 · KEY-4412',
  },
  {
    id: 'AN-02',
    crew: 'Mia Novak',
    severity: 'medium',
    title: 'Two failed PINs, then success 21 min late',
    detail: 'Failed at 08:18 and 08:19 from 1.4 km outside the Riverside geofence; succeeded 08:21 inside.',
    refs: 'ATT-1135 · KEY-4419',
  },
]

export type AuditEvent = {
  time: string
  actor: string
  action: string
  site: string
  ref: string
}

export const EVENTS: AuditEvent[] = [
  { time: '06:54:10', actor: 'J. Ruiz', action: 'Checked in · Downtown', site: 'Downtown', ref: 'ATT-1088' },
  { time: '06:58:02', actor: 'Tariq Bello', action: 'Checked in · Downtown', site: 'Downtown', ref: 'ATT-1117' },
  { time: '07:57:06', actor: 'J. Ruiz', action: 'Issued ManagerKey for Amara O.', site: 'Downtown', ref: 'KEY-4411' },
  { time: '07:58:02', actor: 'Amara Okafor', action: 'PIN entered · single use', site: 'Downtown', ref: 'KEY-4411' },
  { time: '07:58:03', actor: 'Amara Okafor', action: 'Geofence verified · 42 m', site: 'Downtown', ref: 'ATT-1042' },
  { time: '07:58:03', actor: 'Amara Okafor', action: 'Check-in event signed', site: 'Downtown', ref: 'ATT-1042' },
  { time: '08:01:12', actor: 'Hana Kim', action: 'Checked in · Downtown', site: 'Downtown', ref: 'ATT-1120' },
  { time: '08:05:47', actor: 'Devon Clarke', action: 'Checked in · Riverside', site: 'Riverside', ref: 'ATT-1090' },
  { time: '08:19:33', actor: 'Priya Shah', action: 'Checked in · 19 min late', site: 'Downtown', ref: 'ATT-1073' },
  { time: '08:21:05', actor: 'Mia Novak', action: 'Checked in · 21 min late', site: 'Riverside', ref: 'ATT-1135' },
]
