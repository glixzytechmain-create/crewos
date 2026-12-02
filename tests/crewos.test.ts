import { describe, it, expect } from 'vitest';
import { evaluateGeofenceObservation, haversineDistanceMeters } from '../src/lib/geofence';
import { ManagerKeyVault } from '../src/server/managerKeyVault';
import { validateLeaveSubmission, calculateRequestedDays } from '../src/lib/leaveMath';
import type { GeofenceZone, LeaveRequest, OrgMember, Shift } from '../src/types/crewos';

const SOHO_ZONES: GeofenceZone[] = [
  {
    id: 'gf_soho_main',
    name: 'SoHo Main Floor Perimeter',
    shape: 'circle',
    centerLat: 40.7216,
    centerLng: -73.9985,
    radiusMeters: 120,
    active: true,
  },
  {
    id: 'gf_soho_inactive',
    name: 'Deactivated Loading Annex',
    shape: 'circle',
    centerLat: 40.73,
    centerLng: -73.99,
    radiusMeters: 200,
    active: false,
  },
];

describe('Phase 2: Server-Authoritative Geofence Calculation', () => {
  it('computes accurate Haversine distance', () => {
    const dist = haversineDistanceMeters(40.7216, -73.9985, 40.7218, -73.9983);
    expect(dist).toBeGreaterThan(20);
    expect(dist).toBeLessThan(35);
  });

  it('approves fresh, accurate reading inside active geofence', () => {
    const now = 1_700_000_000_000;
    const res = evaluateGeofenceObservation(
      { lat: 40.7217, lng: -73.9984, accuracyMeters: 14, observedAtMs: now - 4_000 },
      SOHO_ZONES,
      now
    );
    expect(res.valid).toBe(true);
    expect(res.inside).toBe(true);
    expect(res.matchedZone?.id).toBe('gf_soho_main');
  });

  it('denies reading outside active geofence (including inside inactive zone)', () => {
    const now = 1_700_000_000_000;
    const res = evaluateGeofenceObservation(
      { lat: 40.73, lng: -73.99, accuracyMeters: 10, observedAtMs: now - 2_000 },
      SOHO_ZONES,
      now
    );
    expect(res.inside).toBe(false);
    expect(res.code).toBe('OUTSIDE_ZONE');
  });

  it('denies stale location observations older than 90 seconds', () => {
    const now = 1_700_000_000_000;
    const res = evaluateGeofenceObservation(
      { lat: 40.7216, lng: -73.9985, accuracyMeters: 12, observedAtMs: now - 120_000 },
      SOHO_ZONES,
      now
    );
    expect(res.valid).toBe(false);
    expect(res.code).toBe('STALE_LOCATION');
  });

  it('denies poor GPS accuracy exceeding 100m', () => {
    const now = 1_700_000_000_000;
    const res = evaluateGeofenceObservation(
      { lat: 40.7216, lng: -73.9985, accuracyMeters: 185, observedAtMs: now - 1_000 },
      SOHO_ZONES,
      now
    );
    expect(res.valid).toBe(false);
    expect(res.code).toBe('POOR_ACCURACY');
  });

  it('denies out-of-range coordinates', () => {
    const res = evaluateGeofenceObservation(
      { lat: 199, lng: -73.9985, accuracyMeters: 10, observedAtMs: Date.now() },
      SOHO_ZONES
    );
    expect(res.valid).toBe(false);
    expect(res.code).toBe('INVALID_COORDINATES');
  });
});

describe('Phase 3: ManagerKey Cryptographic Negative & Positive Security Tests', () => {
  it('blocks wrong workspace assignment', () => {
    const vault = new ManagerKeyVault();
    const res = vault.verifyLocationAndSign({
      uid: 'uid_1',
      orgId: 'org_demo',
      employeeId: 'mem_samira',
      workspaceId: 'ws_midtown',
      assignedWorkspaceIds: ['ws_soho'],
      zones: SOHO_ZONES,
      observation: { lat: 40.7216, lng: -73.9985, accuracyMeters: 10, observedAtMs: Date.now() },
    });
    expect(res.allowed).toBe(false);
    expect(res.code).toBe('WRONG_WORKSPACE');
  });

  it('enforces full happy path + blocks PIN reuse + blocks unauthorized/reassigned manager + blocks forged binding', () => {
    const vault = new ManagerKeyVault();
    const t0 = 1_700_000_000_000;

    // 1. Verify inside geofence and sign server attestation
    const geo = vault.verifyLocationAndSign({
      uid: 'uid_1',
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      assignedWorkspaceIds: ['ws_soho', 'ws_midtown'],
      zones: SOHO_ZONES,
      observation: { lat: 40.7216, lng: -73.9985, accuracyMeters: 12, observedAtMs: t0 - 2000 },
      nowMs: t0,
    });
    expect(geo.allowed).toBe(true);
    expect(geo.attestationToken).toBeTruthy();

    // 2. Forged employeeId on attestation must fail
    const forged = vault.createChallenge({
      uid: 'uid_1',
      orgId: 'org_demo',
      employeeId: 'mem_other',
      workspaceId: 'ws_soho',
      intent: 'clock_in',
      primaryManagerId: 'mem_mgr_maya',
      backupManagerIds: ['mem_mgr_devon'],
      attestationToken: geo.attestationToken!,
      idempotencyKey: 'idem_forged',
      nowMs: t0,
    });
    expect(forged.ok).toBe(false);

    // 3. Legitimate challenge + idempotency deduplication
    const ch1 = vault.createChallenge({
      uid: 'uid_1',
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      intent: 'clock_in',
      primaryManagerId: 'mem_mgr_maya',
      backupManagerIds: ['mem_mgr_devon'],
      attestationToken: geo.attestationToken!,
      idempotencyKey: 'idem_1',
      nowMs: t0,
    });
    expect(ch1.ok).toBe(true);
    if (!ch1.ok) return;

    const chDup = vault.createChallenge({
      uid: 'uid_1',
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      intent: 'clock_in',
      primaryManagerId: 'mem_mgr_maya',
      backupManagerIds: ['mem_mgr_devon'],
      attestationToken: geo.attestationToken!,
      idempotencyKey: 'idem_1',
      nowMs: t0 + 1000,
    });
    expect(chDup.ok).toBe(true);
    if (chDup.ok) {
      expect(chDup.deduplicated).toBe(true);
      expect(chDup.challenge.challengeId).toBe(ch1.challenge.challengeId);
    }

    // 4. Unauthorized manager denied
    const unauth = vault.issuePinForManager({
      challengeId: ch1.challenge.challengeId,
      orgId: 'org_demo',
      actingManagerId: 'mem_mgr_stranger',
      currentEligibleManagerIds: ['mem_mgr_maya', 'mem_mgr_devon'],
      nowMs: t0 + 2000,
    });
    expect(unauth.ok).toBe(false);
    if (!unauth.ok) expect(unauth.code).toBe('UNAUTHORIZED_MANAGER');

    // 5. Reassigned manager (removed from currentEligibleManagerIds) denied
    const reassigned = vault.issuePinForManager({
      challengeId: ch1.challenge.challengeId,
      orgId: 'org_demo',
      actingManagerId: 'mem_mgr_devon',
      currentEligibleManagerIds: ['mem_mgr_maya'], // Devon was removed!
      nowMs: t0 + 2500,
    });
    expect(reassigned.ok).toBe(false);
    if (!reassigned.ok) expect(reassigned.code).toBe('UNAUTHORIZED_MANAGER');

    // 6. Primary manager issues valid 6-digit PIN
    const issued = vault.issuePinForManager({
      challengeId: ch1.challenge.challengeId,
      orgId: 'org_demo',
      actingManagerId: 'mem_mgr_maya',
      currentEligibleManagerIds: ['mem_mgr_maya', 'mem_mgr_devon'],
      nowMs: t0 + 3000,
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;
    expect(issued.pin).toMatch(/^\d{6}$/);

    // 7. Wrong PIN fails & decrements remaining attempts
    const wrongPin = issued.pin === '000000' ? '999999' : '000000';
    const fail1 = vault.verifyEmployeePin({
      challengeId: ch1.challenge.challengeId,
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      pin: wrongPin,
      nowMs: t0 + 5000,
    });
    expect(fail1.ok).toBe(false);
    if (!fail1.ok) {
      expect(fail1.code).toBe('WRONG_PIN');
      expect(fail1.attemptsRemaining).toBe(2);
    }

    // 8. Correct PIN succeeds atomically
    const success = vault.verifyEmployeePin({
      challengeId: ch1.challenge.challengeId,
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      pin: issued.pin,
      nowMs: t0 + 8000,
    });
    expect(success.ok).toBe(true);

    // 9. Reusing the exact same PIN fails (single-use)
    const reuse = vault.verifyEmployeePin({
      challengeId: ch1.challenge.challengeId,
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      pin: issued.pin,
      nowMs: t0 + 9000,
    });
    expect(reuse.ok).toBe(false);
    if (!reuse.ok) expect(reuse.code).toBe('CHALLENGE_ALREADY_USED');
  });

  it('rejects expired PIN after 60 seconds and locks out after 3 failed attempts', () => {
    const vault = new ManagerKeyVault();
    const t0 = 1_700_000_000_000;
    const geo = vault.verifyLocationAndSign({
      uid: 'u1',
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      assignedWorkspaceIds: ['ws_soho'],
      zones: SOHO_ZONES,
      observation: { lat: 40.7216, lng: -73.9985, accuracyMeters: 10, observedAtMs: t0 },
      nowMs: t0,
    });
    const ch = vault.createChallenge({
      uid: 'u1',
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      intent: 'clock_in',
      primaryManagerId: 'mem_mgr_maya',
      backupManagerIds: [],
      attestationToken: geo.attestationToken!,
      idempotencyKey: 'idem_exp',
      nowMs: t0,
    });
    if (!ch.ok) throw new Error('Expected challenge');

    const issued = vault.issuePinForManager({
      challengeId: ch.challenge.challengeId,
      orgId: 'org_demo',
      actingManagerId: 'mem_mgr_maya',
      currentEligibleManagerIds: ['mem_mgr_maya'],
      nowMs: t0 + 1000,
    });
    if (!issued.ok) throw new Error('Expected pin');

    // Attempt after 61 seconds -> EXPIRED
    const expRes = vault.verifyEmployeePin({
      challengeId: ch.challenge.challengeId,
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      pin: issued.pin,
      nowMs: t0 + 62_000,
    });
    expect(expRes.ok).toBe(false);
    if (!expRes.ok) expect(expRes.code).toBe('PIN_EXPIRED');

    // Re-issue and exhaust 3 wrong attempts -> LOCKED + COOLDOWN
    const reissued = vault.issuePinForManager({
      challengeId: ch.challenge.challengeId,
      orgId: 'org_demo',
      actingManagerId: 'mem_mgr_maya',
      currentEligibleManagerIds: ['mem_mgr_maya'],
      nowMs: t0 + 63_000,
    });
    if (!reissued.ok) throw new Error('Expected reissue');
    const bad = reissued.pin === '111111' ? '222222' : '111111';
    vault.verifyEmployeePin({ challengeId: ch.challenge.challengeId, orgId: 'org_demo', employeeId: 'mem_alex', workspaceId: 'ws_soho', pin: bad, nowMs: t0 + 64_000 });
    vault.verifyEmployeePin({ challengeId: ch.challenge.challengeId, orgId: 'org_demo', employeeId: 'mem_alex', workspaceId: 'ws_soho', pin: bad, nowMs: t0 + 65_000 });
    const third = vault.verifyEmployeePin({ challengeId: ch.challenge.challengeId, orgId: 'org_demo', employeeId: 'mem_alex', workspaceId: 'ws_soho', pin: bad, nowMs: t0 + 66_000 });
    expect(third.ok).toBe(false);
    if (!third.ok) expect(third.code).toBe('ATTEMPTS_EXHAUSTED');

    // Immediate new challenge during cooldown is rejected
    const duringCooldown = vault.createChallenge({
      uid: 'u1',
      orgId: 'org_demo',
      employeeId: 'mem_alex',
      workspaceId: 'ws_soho',
      intent: 'clock_in',
      primaryManagerId: 'mem_mgr_maya',
      backupManagerIds: [],
      attestationToken: geo.attestationToken!,
      idempotencyKey: 'idem_cool',
      nowMs: t0 + 70_000,
    });
    expect(duringCooldown.ok).toBe(false);
    if (!duringCooldown.ok) expect(duringCooldown.code).toBe('COOLDOWN_ACTIVE');
  });
});

describe('Phase 4: Leave Validation, Partial Day, Overlap & Coverage Conflict', () => {
  const alex: OrgMember = {
    id: 'mem_emp_alex',
    orgId: 'org_demo',
    displayName: 'Alex Rivera',
    title: 'Senior Studio Specialist',
    role: 'employee',
    status: 'active',
    teamIds: ['team_floor'],
    departmentIds: [],
    workspaceIds: ['ws_soho'],
    managerIds: ['mem_mgr_maya'],
    primaryManagerId: 'mem_mgr_maya',
    permissions: [],
    annualLeaveBalance: 5,
    sickLeaveBalance: 4,
    personalLeaveBalance: 2,
  };

  it('calculates partial-day and multi-day durations accurately', () => {
    expect(calculateRequestedDays('2026-12-10', '2026-12-10', true, 4)).toBe(0.5);
    expect(calculateRequestedDays('2026-12-10', '2026-12-12', false)).toBe(3);
  });

  it('detects overlap, insufficient balance, and shift coverage conflict', () => {
    const existingReqs: LeaveRequest[] = [
      {
        id: 'lv_1',
        orgId: 'org_demo',
        employeeId: 'mem_emp_alex',
        employeeName: 'Alex Rivera',
        category: 'annual',
        startDate: '2026-12-15',
        endDate: '2026-12-16',
        isPartialDay: false,
        daysCount: 2,
        status: 'approved',
        approverMemberId: 'mem_mgr_maya',
        hasCoverageConflict: false,
      },
    ];
    const shifts: Shift[] = [
      {
        id: 'sh_1',
        orgId: 'org_demo',
        title: 'Opening',
        workspaceId: 'ws_soho',
        teamId: 'team_floor',
        assignedMemberId: 'mem_emp_alex',
        date: '2026-12-20',
        startTime: '08:00',
        endTime: '16:00',
        timezone: 'America/New_York',
        breakMinutes: 30,
        status: 'published',
        createdBy: 'mem_mgr_maya',
      },
    ];

    const overlapRes = validateLeaveSubmission({
      employee: alex,
      category: 'annual',
      startDate: '2026-12-16',
      endDate: '2026-12-17',
      isPartialDay: false,
      existingRequests: existingReqs,
      existingShifts: shifts,
      todayIso: '2026-12-01',
    });
    expect(overlapRes.valid).toBe(false);

    const overBalance = validateLeaveSubmission({
      employee: alex,
      category: 'personal',
      startDate: '2026-12-21',
      endDate: '2026-12-24',
      isPartialDay: false,
      existingRequests: existingReqs,
      existingShifts: shifts,
      todayIso: '2026-12-01',
    });
    expect(overBalance.valid).toBe(false);

    const conflictRes = validateLeaveSubmission({
      employee: alex,
      category: 'annual',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
      isPartialDay: false,
      existingRequests: existingReqs,
      existingShifts: shifts,
      todayIso: '2026-12-01',
    });
    expect(conflictRes.valid).toBe(true);
    expect(conflictRes.hasCoverageConflict).toBe(true);
  });
});
