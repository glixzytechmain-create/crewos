import type { LeaveCategory, LeaveRequest, OrgMember, Shift } from '../types/crewos';

export interface LeaveValidationInput {
  employee: OrgMember;
  category: LeaveCategory;
  startDate: string;
  endDate: string;
  isPartialDay: boolean;
  hours?: number;
  existingRequests: LeaveRequest[];
  existingShifts: Shift[];
  blackoutDates?: string[];
  minNoticeDays?: number;
  todayIso?: string;
}

export interface LeaveValidationResult {
  valid: boolean;
  daysCount: number;
  hasCoverageConflict: boolean;
  error?: string;
}

export function parseIsoDateUtc(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return dt;
}

export function calculateRequestedDays(startDate: string, endDate: string, isPartialDay: boolean, hours = 4): number {
  const s = parseIsoDateUtc(startDate);
  const e = parseIsoDateUtc(endDate);
  if (!s || !e || e < s) return 0;
  if (isPartialDay) {
    if (startDate !== endDate) return 0;
    const clampedHours = Math.max(1, Math.min(8, hours));
    return Number((clampedHours / 8).toFixed(2));
  }
  const diffDays = Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1;
  return diffDays;
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function getMemberBalance(member: OrgMember, category: LeaveCategory): number {
  if (category === 'annual') return member.annualLeaveBalance;
  if (category === 'sick') return member.sickLeaveBalance;
  return member.personalLeaveBalance;
}

export function validateLeaveSubmission(input: LeaveValidationInput): LeaveValidationResult {
  const start = parseIsoDateUtc(input.startDate);
  const end = parseIsoDateUtc(input.endDate);
  if (!start || !end) {
    return { valid: false, daysCount: 0, hasCoverageConflict: false, error: 'Enter valid YYYY-MM-DD dates.' };
  }
  if (end < start) {
    return { valid: false, daysCount: 0, hasCoverageConflict: false, error: 'End date cannot precede start date.' };
  }
  if (input.isPartialDay && input.startDate !== input.endDate) {
    return { valid: false, daysCount: 0, hasCoverageConflict: false, error: 'Partial-day requests must be for a single date.' };
  }

  const daysCount = calculateRequestedDays(input.startDate, input.endDate, input.isPartialDay, input.hours);
  if (daysCount <= 0) {
    return { valid: false, daysCount: 0, hasCoverageConflict: false, error: 'Requested leave duration must be positive.' };
  }

  // Notice check for annual leave
  if (input.category === 'annual' && (input.minNoticeDays ?? 1) > 0 && input.todayIso) {
    const today = parseIsoDateUtc(input.todayIso);
    if (today) {
      const leadDays = Math.round((start.getTime() - today.getTime()) / 86_400_000);
      if (leadDays < (input.minNoticeDays ?? 1)) {
        return {
          valid: false,
          daysCount,
          hasCoverageConflict: false,
          error: `Annual leave requires at least ${input.minNoticeDays ?? 1} day(s) advance notice.`,
        };
      }
    }
  }

  // Blackout date check
  const blackouts = input.blackoutDates ?? [];
  for (const bDate of blackouts) {
    if (rangesOverlap(input.startDate, input.endDate, bDate, bDate)) {
      return {
        valid: false,
        daysCount,
        hasCoverageConflict: false,
        error: `${bDate} is a configured blackout date for operations.`,
      };
    }
  }

  // Overlap check against active employee leave requests
  const overlapping = input.existingRequests.find(
    (r) =>
      r.employeeId === input.employee.id &&
      (r.status === 'pending' || r.status === 'approved') &&
      rangesOverlap(input.startDate, input.endDate, r.startDate, r.endDate)
  );
  if (overlapping) {
    return {
      valid: false,
      daysCount,
      hasCoverageConflict: false,
      error: `Overlaps with an existing ${overlapping.status} request (${overlapping.startDate} to ${overlapping.endDate}).`,
    };
  }

  // Balance check
  const available = getMemberBalance(input.employee, input.category);
  if (daysCount > available) {
    return {
      valid: false,
      daysCount,
      hasCoverageConflict: false,
      error: `Insufficient ${input.category} leave balance (${available}d available, ${daysCount}d requested).`,
    };
  }

  // Coverage conflict check against published shifts
  const hasCoverageConflict = input.existingShifts.some(
    (sh) =>
      sh.assignedMemberId === input.employee.id &&
      sh.status === 'published' &&
      rangesOverlap(input.startDate, input.endDate, sh.date, sh.date)
  );

  return { valid: true, daysCount, hasCoverageConflict };
}
