import crypto from 'node:crypto';
import type { GeofenceZone } from '../types/crewos';
import { evaluateGeofenceObservation, type LocationObservation } from '../lib/geofence';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getServerSecret(): string {
  return process.env.CREWOS_SERVER_SECRET && process.env.CREWOS_SERVER_SECRET.length >= 16
    ? process.env.CREWOS_SERVER_SECRET
    : EPHEMERAL_FALLBACK_SECRET;
}

export interface GeofenceAttestationPayload {
  uid: string;
  orgId: string;
  employeeId: string;
  workspaceId: string;
  matchedZoneId: string;
  matchedZoneName: string;
  distanceMeters: number;
  accuracyMeters: number;
  issuedAtMs: number;
  expiresAtMs: number;
}

export interface VaultChallenge {
  challengeId: string;
  orgId: string;
  employeeId: string;
  workspaceId: string;
  shiftId: string;
  intent: 'clock_in' | 'clock_out';
  primaryManagerId: string;
  backupManagerIds: string[];
  matchedZoneId: string;
  matchedZoneName: string;
  distanceMeters: number;
  accuracyMeters: number;
  idempotencyKey: string;
  status: 'pending' | 'pin_issued' | 'verified' | 'expired' | 'locked';
  pinHash: string | null;
  pinIssuedByManagerId: string | null;
  pinIssuedAtMs: number | null;
  pinExpiresAtMs: number | null;
  attempts: number;
  maxAttempts: number;
  consumed: boolean;
  createdAtMs: number;
}

export class ManagerKeyVault {
  private challenges = new Map<string, VaultChallenge>();
  private idempotencyIndex = new Map<string, string>();
  private employeeCooldownUntil = new Map<string, number>();

  static PIN_TTL_MS = 60_000;
  static MAX_ATTEMPTS = 3;
  static LOCKOUT_COOLDOWN_MS = 30_000;
  static ATTESTATION_TTL_MS = 120_000;

  signGeofenceAttestation(payload: Omit<GeofenceAttestationPayload, 'issuedAtMs' | 'expiresAtMs'>, nowMs = Date.now()): string {
    const full: GeofenceAttestationPayload = {
      ...payload,
      issuedAtMs: nowMs,
      expiresAtMs: nowMs + ManagerKeyVault.ATTESTATION_TTL_MS,
    };
    const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
    const sig = crypto
      .createHmac('sha256', getServerSecret())
      .update(`geofence:${encoded}`)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  verifyGeofenceAttestation(token: string, nowMs = Date.now()): { valid: true; payload: GeofenceAttestationPayload } | { valid: false; reason: string } {
    if (!token || typeof token !== 'string' || !token.includes('.')) {
      return { valid: false, reason: 'Missing or malformed geofence attestation token.' };
    }
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) {
      return { valid: false, reason: 'Invalid geofence attestation signature format.' };
    }
    const expectedSig = crypto
      .createHmac('sha256', getServerSecret())
      .update(`geofence:${encoded}`)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, reason: 'Geofence attestation signature verification failed.' };
    }
    try {
      const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as GeofenceAttestationPayload;
      if (nowMs > payload.expiresAtMs) {
        return { valid: false, reason: 'Geofence verification expired. Capture a fresh location reading.' };
      }
      return { valid: true, payload };
    } catch {
      return { valid: false, reason: 'Corrupted geofence attestation payload.' };
    }
  }

  verifyLocationAndSign(params: {
    uid: string;
    orgId: string;
    employeeId: string;
    workspaceId: string;
    assignedWorkspaceIds: string[];
    zones: GeofenceZone[];
    observation: LocationObservation;
    nowMs?: number;
  }) {
    const nowMs = params.nowMs ?? Date.now();
    if (!params.assignedWorkspaceIds.includes(params.workspaceId)) {
      return {
        allowed: false as const,
        code: 'WRONG_WORKSPACE' as const,
        distanceMeters: 0,
        matchedZone: null,
        reason: 'Employee is not assigned to this workspace.',
        attestationToken: null,
      };
    }

    const geo = evaluateGeofenceObservation(params.observation, params.zones, nowMs);
    if (!geo.valid || !geo.inside || !geo.matchedZone) {
      return {
        allowed: false as const,
        code: geo.code,
        distanceMeters: geo.distanceMeters,
        matchedZone: null,
        reason: geo.reason,
        attestationToken: null,
      };
    }

    const attestationToken = this.signGeofenceAttestation(
      {
        uid: params.uid,
        orgId: params.orgId,
        employeeId: params.employeeId,
        workspaceId: params.workspaceId,
        matchedZoneId: geo.matchedZone.id,
        matchedZoneName: geo.matchedZone.name,
        distanceMeters: geo.distanceMeters,
        accuracyMeters: Math.round(params.observation.accuracyMeters),
      },
      nowMs
    );

    return {
      allowed: true as const,
      code: geo.code,
      distanceMeters: geo.distanceMeters,
      matchedZone: geo.matchedZone,
      reason: geo.reason,
      attestationToken,
    };
  }

  createChallenge(params: {
    uid: string;
    orgId: string;
    employeeId: string;
    workspaceId: string;
    shiftId?: string;
    intent: 'clock_in' | 'clock_out';
    primaryManagerId: string;
    backupManagerIds: string[];
    attestationToken: string;
    idempotencyKey: string;
    nowMs?: number;
  }): { ok: true; challenge: VaultChallenge; deduplicated: boolean } | { ok: false; code: string; error: string } {
    const nowMs = params.nowMs ?? Date.now();

    // Cooldown check
    const cooldownKey = `${params.orgId}:${params.employeeId}`;
    const cooldownUntil = this.employeeCooldownUntil.get(cooldownKey) ?? 0;
    if (nowMs < cooldownUntil) {
      const waitSec = Math.ceil((cooldownUntil - nowMs) / 1000);
      return {
        ok: false,
        code: 'COOLDOWN_ACTIVE',
        error: `Too many failed attempts. Please wait ${waitSec}s before requesting a new ManagerKey.`,
      };
    }

    // Idempotency deduplication
    const idemFullKey = `${params.orgId}:${params.employeeId}:${params.idempotencyKey}`;
    const existingId = this.idempotencyIndex.get(idemFullKey);
    if (existingId) {
      const existing = this.challenges.get(existingId);
      if (existing && !existing.consumed) {
        return { ok: true, challenge: existing, deduplicated: true };
      }
    }

    // Verify signed geofence attestation
    const att = this.verifyGeofenceAttestation(params.attestationToken, nowMs);
    if (!att.valid) {
      return { ok: false, code: 'INVALID_ATTESTATION', error: att.reason };
    }
    if (
      att.payload.orgId !== params.orgId ||
      att.payload.employeeId !== params.employeeId ||
      att.payload.workspaceId !== params.workspaceId
    ) {
      return {
        ok: false,
        code: 'FORGED_BINDING',
        error: 'Geofence attestation does not match the submitted employee, workspace, or organization.',
      };
    }

    const challengeId = `mk_${crypto.randomBytes(8).toString('hex')}`;
    const challenge: VaultChallenge = {
      challengeId,
      orgId: params.orgId,
      employeeId: params.employeeId,
      workspaceId: params.workspaceId,
      shiftId: params.shiftId ?? '',
      intent: params.intent,
      primaryManagerId: params.primaryManagerId,
      backupManagerIds: params.backupManagerIds,
      matchedZoneId: att.payload.matchedZoneId,
      matchedZoneName: att.payload.matchedZoneName,
      distanceMeters: att.payload.distanceMeters,
      accuracyMeters: att.payload.accuracyMeters,
      idempotencyKey: params.idempotencyKey,
      status: 'pending',
      pinHash: null,
      pinIssuedByManagerId: null,
      pinIssuedAtMs: null,
      pinExpiresAtMs: null,
      attempts: 0,
      maxAttempts: ManagerKeyVault.MAX_ATTEMPTS,
      consumed: false,
      createdAtMs: nowMs,
    };

    this.challenges.set(challengeId, challenge);
    this.idempotencyIndex.set(idemFullKey, challengeId);
    return { ok: true, challenge, deduplicated: false };
  }

  private hashPin(pin: string, challenge: VaultChallenge): string {
    return crypto
      .createHmac('sha256', getServerSecret())
      .update(`pin:${challenge.orgId}:${challenge.challengeId}:${challenge.employeeId}:${challenge.workspaceId}:${pin}`)
      .digest('hex');
  }

  /**
   * Issues a cryptographically random 6-digit PIN visible ONLY in this authenticated manager response.
   * Revalidates current assignment so reassigned or unauthorized managers are denied.
   */
  issuePinForManager(params: {
    challengeId: string;
    orgId: string;
    actingManagerId: string;
    currentEligibleManagerIds: string[];
    nowMs?: number;
  }):
    | { ok: true; pin: string; expiresAtIso: string; ttlSeconds: number; challengeId: string }
    | { ok: false; statusCode: number; code: string; error: string } {
    const nowMs = params.nowMs ?? Date.now();
    const challenge = this.challenges.get(params.challengeId);
    if (!challenge || challenge.orgId !== params.orgId) {
      return { ok: false, statusCode: 404, code: 'CHALLENGE_NOT_FOUND', error: 'Attendance challenge not found.' };
    }
    if (challenge.consumed || challenge.status === 'verified') {
      return { ok: false, statusCode: 409, code: 'CHALLENGE_ALREADY_USED', error: 'This attendance challenge has already been verified.' };
    }
    if (challenge.status === 'locked') {
      return { ok: false, statusCode: 423, code: 'CHALLENGE_LOCKED', error: 'Challenge is locked after repeated failed attempts.' };
    }

    const isBoundManager =
      challenge.primaryManagerId === params.actingManagerId ||
      challenge.backupManagerIds.includes(params.actingManagerId);
    const isStillAssigned = params.currentEligibleManagerIds.includes(params.actingManagerId);

    if (!isBoundManager || !isStillAssigned) {
      return {
        ok: false,
        statusCode: 403,
        code: 'UNAUTHORIZED_MANAGER',
        error: 'You are not an active assigned primary or backup supervisor for this employee and workspace.',
      };
    }

    const pin = String(crypto.randomInt(100000, 1000000));
    challenge.pinHash = this.hashPin(pin, challenge);
    challenge.pinIssuedByManagerId = params.actingManagerId;
    challenge.pinIssuedAtMs = nowMs;
    challenge.pinExpiresAtMs = nowMs + ManagerKeyVault.PIN_TTL_MS;
    challenge.status = 'pin_issued';

    return {
      ok: true,
      pin,
      expiresAtIso: new Date(challenge.pinExpiresAtMs).toISOString(),
      ttlSeconds: Math.round(ManagerKeyVault.PIN_TTL_MS / 1000),
      challengeId: challenge.challengeId,
    };
  }

  /**
   * Atomically verifies and consumes the single-use 6-digit ManagerKey PIN.
   */
  verifyEmployeePin(params: {
    challengeId: string;
    orgId: string;
    employeeId: string;
    workspaceId: string;
    pin: string;
    nowMs?: number;
  }):
    | {
        ok: true;
        sessionId: string;
        serverTimestampIso: string;
        verifiedByManagerId: string;
        matchedZoneId: string;
        matchedZoneName: string;
        distanceMeters: number;
        accuracyMeters: number;
      }
    | { ok: false; statusCode: number; code: string; error: string; attemptsRemaining?: number } {
    const nowMs = params.nowMs ?? Date.now();
    const challenge = this.challenges.get(params.challengeId);

    if (!challenge || challenge.orgId !== params.orgId) {
      return { ok: false, statusCode: 404, code: 'CHALLENGE_NOT_FOUND', error: 'Attendance challenge not found.' };
    }
    if (challenge.employeeId !== params.employeeId || challenge.workspaceId !== params.workspaceId) {
      return { ok: false, statusCode: 403, code: 'FORGED_BINDING', error: 'Challenge does not belong to this employee or workspace.' };
    }
    if (challenge.consumed || challenge.status === 'verified') {
      return { ok: false, statusCode: 409, code: 'CHALLENGE_ALREADY_USED', error: 'This ManagerKey PIN has already been used.' };
    }
    if (challenge.status === 'locked' || challenge.attempts >= challenge.maxAttempts) {
      challenge.status = 'locked';
      return { ok: false, statusCode: 429, code: 'ATTEMPTS_EXHAUSTED', error: 'Maximum PIN attempts reached. Request a new check-in after cooldown.', attemptsRemaining: 0 };
    }
    if (!challenge.pinHash || !challenge.pinExpiresAtMs) {
      return { ok: false, statusCode: 400, code: 'PIN_NOT_ISSUED', error: 'Your supervisor has not opened and issued the PIN yet.' };
    }
    if (nowMs > challenge.pinExpiresAtMs) {
      challenge.status = 'expired';
      challenge.pinHash = null;
      return { ok: false, statusCode: 410, code: 'PIN_EXPIRED', error: 'ManagerKey PIN expired (60s limit). Ask your supervisor to issue a fresh PIN.' };
    }

    const sanitizedPin = String(params.pin || '').trim();
    if (!/^\d{6}$/.test(sanitizedPin)) {
      return { ok: false, statusCode: 400, code: 'INVALID_PIN_FORMAT', error: 'Enter a valid 6-digit ManagerKey PIN.' };
    }

    const candidateHash = this.hashPin(sanitizedPin, challenge);
    const match = crypto.timingSafeEqual(Buffer.from(candidateHash, 'hex'), Buffer.from(challenge.pinHash, 'hex'));

    if (!match) {
      challenge.attempts += 1;
      const remaining = Math.max(0, challenge.maxAttempts - challenge.attempts);
      if (remaining === 0) {
        challenge.status = 'locked';
        challenge.pinHash = null;
        this.employeeCooldownUntil.set(`${challenge.orgId}:${challenge.employeeId}`, nowMs + ManagerKeyVault.LOCKOUT_COOLDOWN_MS);
        return {
          ok: false,
          statusCode: 429,
          code: 'ATTEMPTS_EXHAUSTED',
          error: 'Incorrect PIN. Maximum attempts reached — challenge locked for 30 seconds.',
          attemptsRemaining: 0,
        };
      }
      return {
        ok: false,
        statusCode: 401,
        code: 'WRONG_PIN',
        error: `Incorrect ManagerKey PIN. ${remaining} attempt(s) remaining.`,
        attemptsRemaining: remaining,
      };
    }

    // Atomic single-use consumption
    challenge.consumed = true;
    challenge.status = 'verified';
    challenge.pinHash = null;

    return {
      ok: true,
      sessionId: `att_${crypto.randomBytes(6).toString('hex')}`,
      serverTimestampIso: new Date(nowMs).toISOString(),
      verifiedByManagerId: challenge.pinIssuedByManagerId ?? challenge.primaryManagerId,
      matchedZoneId: challenge.matchedZoneId,
      matchedZoneName: challenge.matchedZoneName,
      distanceMeters: challenge.distanceMeters,
      accuracyMeters: challenge.accuracyMeters,
    };
  }

  hashInviteToken(rawToken: string): string {
    return crypto.createHash('sha256').update(`crewos_invite:${rawToken}`).digest('hex');
  }

  generateInviteToken(): { rawToken: string; tokenHash: string } {
    const rawToken = crypto.randomBytes(24).toString('base64url');
    return { rawToken, tokenHash: this.hashInviteToken(rawToken) };
  }
}

export const sharedManagerKeyVault = new ManagerKeyVault();
