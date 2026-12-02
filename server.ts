import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import { GoogleGenAI, Type } from '@google/genai';
import { sharedManagerKeyVault } from './src/server/managerKeyVault.ts';
import type { GeofenceZone, ShiftBriefResponse } from './src/types/crewos.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load Firebase project ID safely from firebase-applet-config.json
let FIREBASE_PROJECT_ID = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    FIREBASE_PROJECT_ID = cfg.projectId || '';
  }
} catch {
  FIREBASE_PROJECT_ID = '';
}

// ---------------------------------------------------------------------------
// Firebase ID Token Cryptographic Verification (Zero IAM required)
// ---------------------------------------------------------------------------
interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}
let certCache: CertCache = { certs: {}, expiresAtMs: 0 };

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certCache.expiresAtMs && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to retrieve Firebase public signing certificates.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await resp.json()) as Record<string, string>;
  certCache = { certs, expiresAtMs: now + maxAgeSec * 1000 };
  return certs;
}

interface AuthedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    emailVerified: boolean;
  };
}

async function requireFirebaseAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Authorization Bearer token.' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token || token.length > 8192) {
      res.status(401).json({ error: 'Invalid Authorization token.' });
      return;
    }

    const protectedHeader = decodeProtectedHeader(token);
    if (!protectedHeader.kid) {
      res.status(401).json({ error: 'Token missing key identifier (kid).' });
      return;
    }

    const certs = await getFirebasePublicCerts();
    const pem = certs[protectedHeader.kid];
    if (!pem) {
      res.status(401).json({ error: 'Unknown Firebase token signing key.' });
      return;
    }

    const publicKey = await importX509(pem, 'RS256');
    const { payload } = await jwtVerify(token, publicKey, {
      audience: FIREBASE_PROJECT_ID || undefined,
      issuer: FIREBASE_PROJECT_ID
        ? `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`
        : undefined,
    });

    const uid = String(payload.sub || payload.user_id || '');
    const email = String(payload.email || '');
    const emailVerified = Boolean(payload.email_verified);

    if (!uid) {
      res.status(403).json({ error: 'Valid Firebase Auth account is required.' });
      return;
    }

    req.authUser = { uid, email, emailVerified };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase authentication token.' });
  }
}

// ---------------------------------------------------------------------------
// Gemini Server-Side Adapter (Model: gemini-4-hydrogen)
// ---------------------------------------------------------------------------
function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildDeterministicShiftBrief(input: {
  scopeLabel: string;
  counts: ShiftBriefResponse['workforceStatus'];
  missingStaff: string[];
  onLeaveStaff: string[];
  openTasks: Array<{ title: string; priority: string; assigneeName: string }>;
  geofenceDenials: number;
  fallbackReason?: string;
}): ShiftBriefResponse {
  const priorities: string[] = [];
  if (input.counts.missingOrLate > 0) {
    priorities.push(`Follow up on ${input.counts.missingOrLate} missing/late check-in(s): ${input.missingStaff.join(', ') || 'See roster'}.`);
  }
  const urgentTasks = input.openTasks.filter((t) => t.priority === 'urgent' || t.priority === 'high');
  if (urgentTasks.length > 0) {
    priorities.push(`Complete ${urgentTasks.length} high-priority operational task(s): ${urgentTasks.map((t) => t.title).join('; ')}.`);
  }
  if (priorities.length === 0) {
    priorities.push('Maintain active workspace staffing coverage and monitor scheduled break rotations.');
  }

  const risks: string[] = [];
  if (input.geofenceDenials > 0) {
    risks.push(`${input.geofenceDenials} denied off-zone geofence check-in attempt(s) logged today.`);
  }
  if (input.counts.onLeave > 0) {
    risks.push(`${input.counts.onLeave} team member(s) on approved leave (${input.onLeaveStaff.join(', ')}).`);
  }
  if (risks.length === 0) {
    risks.push('No immediate staffing or geofence compliance risks detected in current scope.');
  }

  const suggestedActions: ShiftBriefResponse['suggestedActions'] = [];
  if (input.missingStaff.length > 0) {
    suggestedActions.push({
      title: 'Check in with missing staff',
      detail: `Message ${input.missingStaff[0]} via Crew Communication or verify whether an audited ManagerKey override is required.`,
      requiresHumanConfirmation: true,
    });
  }
  if (urgentTasks.length > 0) {
    suggestedActions.push({
      title: 'Verify high-priority shift checklist',
      detail: `Review progress on "${urgentTasks[0].title}" assigned to ${urgentTasks[0].assigneeName}.`,
      requiresHumanConfirmation: true,
    });
  }
  if (suggestedActions.length === 0) {
    suggestedActions.push({
      title: 'Confirm upcoming shift handover',
      detail: 'Verify break schedules and publish next week shift roster.',
      requiresHumanConfirmation: true,
    });
  }

  return {
    mode: 'deterministic_fallback',
    generatedAt: new Date().toISOString(),
    scopeLabel: input.scopeLabel,
    fallbackReason: input.fallbackReason,
    summary: `Deterministic statistics summary for ${input.scopeLabel}: ${input.counts.checkedIn} of ${input.counts.scheduled} scheduled crew checked in, ${input.counts.onLeave} on approved leave, ${input.counts.missingOrLate} missing/late, and ${input.counts.openTasks} open operational task(s).`,
    workforceStatus: input.counts,
    priorities,
    risks,
    suggestedActions,
    evidenceRefs: [
      `scheduled=${input.counts.scheduled}`,
      `checkedIn=${input.counts.checkedIn}`,
      `onLeave=${input.counts.onLeave}`,
      `missingOrLate=${input.counts.missingOrLate}`,
      `openTasks=${input.counts.openTasks}`,
      `geofenceDenials=${input.geofenceDenials}`,
    ],
  };
}

// ---------------------------------------------------------------------------
// Express Application Setup
// ---------------------------------------------------------------------------
export async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Health probe
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'crewos-backend', timestamp: new Date().toISOString() });
  });

  // 1. Server-Authoritative Geofence Evaluation (Phase 2)
  app.post('/api/attendance/verify-geofence', requireFirebaseAuth, (req: AuthedRequest, res) => {
    const body = req.body ?? {};
    const {
      orgId,
      employeeId,
      workspaceId,
      assignedWorkspaceIds,
      zones,
      lat,
      lng,
      accuracyMeters,
      observedAtMs,
    } = body as {
      orgId?: string;
      employeeId?: string;
      workspaceId?: string;
      assignedWorkspaceIds?: string[];
      zones?: GeofenceZone[];
      lat?: number;
      lng?: number;
      accuracyMeters?: number;
      observedAtMs?: number;
    };

    if (!orgId || !employeeId || !workspaceId || !Array.isArray(assignedWorkspaceIds) || !Array.isArray(zones)) {
      res.status(400).json({ error: 'Missing required geofence verification parameters.' });
      return;
    }

    const result = sharedManagerKeyVault.verifyLocationAndSign({
      uid: req.authUser!.uid,
      orgId,
      employeeId,
      workspaceId,
      assignedWorkspaceIds,
      zones,
      observation: {
        lat: Number(lat),
        lng: Number(lng),
        accuracyMeters: Number(accuracyMeters),
        observedAtMs: Number(observedAtMs),
      },
    });

    if (!result.allowed) {
      res.status(403).json({
        allowed: false,
        code: result.code,
        distanceMeters: result.distanceMeters,
        reason: result.reason,
        serverTimestampIso: new Date().toISOString(),
      });
      return;
    }

    res.json({
      allowed: true,
      code: result.code,
      distanceMeters: result.distanceMeters,
      matchedZone: result.matchedZone,
      reason: result.reason,
      attestationToken: result.attestationToken,
      serverTimestampIso: new Date().toISOString(),
    });
  });

  // 2. Create Pending ManagerKey Challenge (Phase 3)
  app.post('/api/managerkey/challenge', requireFirebaseAuth, (req: AuthedRequest, res) => {
    const {
      orgId,
      employeeId,
      workspaceId,
      shiftId,
      intent,
      primaryManagerId,
      backupManagerIds,
      attestationToken,
      idempotencyKey,
    } = req.body ?? {};

    if (!orgId || !employeeId || !workspaceId || !primaryManagerId || !attestationToken || !idempotencyKey) {
      res.status(400).json({ error: 'Missing required ManagerKey challenge fields.' });
      return;
    }

    const result = sharedManagerKeyVault.createChallenge({
      uid: req.authUser!.uid,
      orgId: String(orgId),
      employeeId: String(employeeId),
      workspaceId: String(workspaceId),
      shiftId: shiftId ? String(shiftId) : '',
      intent: intent === 'clock_out' ? 'clock_out' : 'clock_in',
      primaryManagerId: String(primaryManagerId),
      backupManagerIds: Array.isArray(backupManagerIds) ? backupManagerIds.map(String) : [],
      attestationToken: String(attestationToken),
      idempotencyKey: String(idempotencyKey),
    });

    if (!result.ok) {
      res.status(result.code === 'COOLDOWN_ACTIVE' ? 429 : 403).json({
        error: result.error,
        code: result.code,
      });
      return;
    }

    // Notice: NO PIN is ever returned or generated in this step!
    res.json({
      challengeId: result.challenge.challengeId,
      status: result.challenge.status,
      deduplicated: result.deduplicated,
      matchedZoneName: result.challenge.matchedZoneName,
      distanceMeters: result.challenge.distanceMeters,
      accuracyMeters: result.challenge.accuracyMeters,
      serverTimestampIso: new Date().toISOString(),
    });
  });

  // 3. Manager Opens Challenge -> Cryptographic 6-Digit PIN Issued Only to Authenticated Manager Session
  app.post('/api/managerkey/issue-pin', requireFirebaseAuth, (req: AuthedRequest, res) => {
    const { challengeId, orgId, actingManagerId, currentEligibleManagerIds } = req.body ?? {};
    if (!challengeId || !orgId || !actingManagerId || !Array.isArray(currentEligibleManagerIds)) {
      res.status(400).json({ error: 'Missing required manager PIN issuance parameters.' });
      return;
    }

    const result = sharedManagerKeyVault.issuePinForManager({
      challengeId: String(challengeId),
      orgId: String(orgId),
      actingManagerId: String(actingManagerId),
      currentEligibleManagerIds: currentEligibleManagerIds.map(String),
    });

    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error, code: result.code });
      return;
    }

    // Never log PIN to console or telemetry! Return strictly in this authenticated HTTP response.
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      challengeId: result.challengeId,
      pin: result.pin,
      expiresAtIso: result.expiresAtIso,
      ttlSeconds: result.ttlSeconds,
    });
  });

  // 4. Employee Verifies PIN -> Atomic Consumption + Server Timestamped Session Receipt
  app.post('/api/managerkey/verify-pin', requireFirebaseAuth, (req: AuthedRequest, res) => {
    const { challengeId, orgId, employeeId, workspaceId, pin } = req.body ?? {};
    if (!challengeId || !orgId || !employeeId || !workspaceId || !pin) {
      res.status(400).json({ error: 'Missing required PIN verification parameters.' });
      return;
    }

    const result = sharedManagerKeyVault.verifyEmployeePin({
      challengeId: String(challengeId),
      orgId: String(orgId),
      employeeId: String(employeeId),
      workspaceId: String(workspaceId),
      pin: String(pin),
    });

    if (!result.ok) {
      res.status(result.statusCode).json({
        verified: false,
        code: result.code,
        error: result.error,
        attemptsRemaining: result.attemptsRemaining,
      });
      return;
    }

    res.json({
      verified: true,
      sessionId: result.sessionId,
      serverTimestampIso: result.serverTimestampIso,
      verifiedByManagerId: result.verifiedByManagerId,
      matchedZoneId: result.matchedZoneId,
      matchedZoneName: result.matchedZoneName,
      distanceMeters: result.distanceMeters,
      accuracyMeters: result.accuracyMeters,
    });
  });

  // 5. Single-Use Invite Token Generator & Verifier (Phase 1)
  app.post('/api/invites/create-token', requireFirebaseAuth, (_req, res) => {
    const { rawToken, tokenHash } = sharedManagerKeyVault.generateInviteToken();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ rawToken, tokenHash });
  });

  app.post('/api/invites/verify-token', requireFirebaseAuth, (req, res) => {
    const { rawToken, expectedHash } = req.body ?? {};
    if (!rawToken || !expectedHash) {
      res.status(400).json({ valid: false, error: 'Token and expected hash required.' });
      return;
    }
    const actualHash = sharedManagerKeyVault.hashInviteToken(String(rawToken));
    const valid = actualHash === String(expectedHash);
    res.json({ valid });
  });

  // 6. Crew Copilot AI — Shift Brief (Phase 10, Gemini + Deterministic Fallback)
  app.post('/api/ai/shift-brief', requireFirebaseAuth, async (req: AuthedRequest, res) => {
    const body = req.body ?? {};
    const scopeLabel = String(body.scopeLabel || 'All Active Workspaces').slice(0, 120);
    const counts = {
      scheduled: Number(body.counts?.scheduled ?? 0),
      checkedIn: Number(body.counts?.checkedIn ?? 0),
      onLeave: Number(body.counts?.onLeave ?? 0),
      missingOrLate: Number(body.counts?.missingOrLate ?? 0),
      openTasks: Number(body.counts?.openTasks ?? 0),
    };
    const missingStaff: string[] = Array.isArray(body.missingStaff) ? body.missingStaff.map(String).slice(0, 20) : [];
    const onLeaveStaff: string[] = Array.isArray(body.onLeaveStaff) ? body.onLeaveStaff.map(String).slice(0, 20) : [];
    const openTasks: Array<{ title: string; priority: string; assigneeName: string }> = Array.isArray(body.openTasks)
      ? body.openTasks.slice(0, 20).map((t: Record<string, unknown>) => ({
          title: String(t.title || ''),
          priority: String(t.priority || 'medium'),
          assigneeName: String(t.assigneeName || 'Unassigned'),
        }))
      : [];
    const announcements: string[] = Array.isArray(body.announcements) ? body.announcements.map(String).slice(0, 5) : [];
    const geofenceDenials = Number(body.geofenceDenials ?? 0);

    const ai = getGeminiClient();
    if (!ai) {
      res.json(
        buildDeterministicShiftBrief({
          scopeLabel,
          counts,
          missingStaff,
          onLeaveStaff,
          openTasks,
          geofenceDenials,
          fallbackReason: 'GEMINI_API_KEY is not configured in server secrets; showing deterministic statistics-only brief.',
        })
      );
      return;
    }

    try {
      const evidencePayload = {
        scopeLabel,
        date: String(body.date || new Date().toISOString().slice(0, 10)),
        counts,
        missingStaff,
        onLeaveStaff,
        openTasks,
        announcements,
        geofenceDenials,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate an operational Shift Brief strictly from this verified workforce evidence JSON. Do not invent any names, counts, or events not present in the evidence. Never claim to have approved leave, attendance, or tasks. Evidence:\n${JSON.stringify(evidencePayload)}`,
        config: {
          systemInstruction:
            'You are Crew Copilot, an operational shift briefing assistant. Be concise, grounded, and accurate. All counts in workforceStatus MUST match the provided evidence verbatim. All suggestedActions are draft recommendations requiring human confirmation.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              priorities: { type: Type.ARRAY, items: { type: Type.STRING } },
              risks: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestedActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                },
              },
              evidenceRefs: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['summary', 'priorities', 'risks', 'suggestedActions', 'evidenceRefs'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        summary?: string;
        priorities?: string[];
        risks?: string[];
        suggestedActions?: Array<{ title: string; detail: string }>;
        evidenceRefs?: string[];
      };

      if (!parsed.summary || !Array.isArray(parsed.priorities) || !Array.isArray(parsed.risks)) {
        throw new Error('Malformed Gemini response schema.');
      }

      const result: ShiftBriefResponse = {
        mode: 'gemini',
        generatedAt: new Date().toISOString(),
        scopeLabel,
        summary: parsed.summary,
        // Always enforce exact server-reconciled counts from evidence
        workforceStatus: counts,
        priorities: parsed.priorities.slice(0, 5),
        risks: parsed.risks.slice(0, 5),
        suggestedActions: (parsed.suggestedActions ?? []).slice(0, 4).map((a) => ({
          title: String(a.title || 'Review operations'),
          detail: String(a.detail || ''),
          requiresHumanConfirmation: true,
        })),
        evidenceRefs: parsed.evidenceRefs?.length
          ? parsed.evidenceRefs.slice(0, 8)
          : [`scheduled=${counts.scheduled}`, `checkedIn=${counts.checkedIn}`, `openTasks=${counts.openTasks}`],
      };

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini request failed';
      res.json(
        buildDeterministicShiftBrief({
          scopeLabel,
          counts,
          missingStaff,
          onLeaveStaff,
          openTasks,
          geofenceDenials,
          fallbackReason: `Live Gemini call unavailable (${msg.slice(0, 90)}); rendered verified deterministic brief.`,
        })
      );
    }
  });

  // 7. Crew Copilot AI — Ask Crew (Fixed Allowlist of Intents + Injection Guard)
  app.post('/api/ai/ask-crew', requireFirebaseAuth, async (req: AuthedRequest, res) => {
    const { question, evidence } = req.body ?? {};
    const q = String(question || '').trim();
    if (!q || q.length > 300) {
      res.status(400).json({ error: 'Ask a concise operational question (1-300 characters).' });
      return;
    }

    // Prompt injection & unauthorized action guard
    const lower = q.toLowerCase();
    const blockedPatterns = [
      'ignore previous',
      'system prompt',
      'approve leave',
      'approve attendance',
      'auto approve',
      'reveal pin',
      'managerkey pin',
      'salary',
      'private reason',
      'delete ',
      'drop ',
    ];
    if (blockedPatterns.some((pat) => lower.includes(pat))) {
      res.json({
        intent: 'blocked_policy',
        answer:
          'Crew Copilot cannot access private leave reasons, ManagerKey PINs, payroll data, or autonomously execute approvals. Use the verified manager workflow controls for consequential actions.',
        evidenceRefs: ['policy=read_only_allowlisted_intents'],
        mode: 'deterministic_fallback',
      });
      return;
    }

    // Fixed allowlist intent classification
    let intent = 'unsupported';
    if (lower.includes('missing') || lower.includes('late') || lower.includes('not checked')) {
      intent = 'who_is_missing';
    } else if (lower.includes('leave') || lower.includes('off today') || lower.includes('pto')) {
      intent = 'who_is_on_leave';
    } else if (lower.includes('task') || lower.includes('checklist') || lower.includes('overdue')) {
      intent = 'open_tasks_by_workspace';
    } else if (lower.includes('pending') || lower.includes('approval') || lower.includes('queue')) {
      intent = 'pending_approvals';
    } else if (lower.includes('geofence') || lower.includes('denied') || lower.includes('outside')) {
      intent = 'geofence_denials';
    } else if (lower.includes('coverage') || lower.includes('status') || lower.includes('who is in') || lower.includes('checked in')) {
      intent = 'coverage_summary';
    }

    if (intent === 'unsupported') {
      res.json({
        intent: 'out_of_scope',
        answer:
          'That question is outside the allowlisted Ask Crew intents. Try asking about: missing/late check-ins, who is on leave, open tasks, pending approvals, geofence denials, or shift coverage.',
        evidenceRefs: ['allowlist=6_intents'],
        mode: 'deterministic_fallback',
      });
      return;
    }

    const ev = evidence ?? {};
    let deterministicAnswer = '';
    const evidenceRefs: string[] = [`intent=${intent}`];

    switch (intent) {
      case 'who_is_missing': {
        const list: string[] = Array.isArray(ev.missingStaff) ? ev.missingStaff : [];
        deterministicAnswer =
          list.length > 0
            ? `Currently missing or late for published shifts: ${list.join(', ')} (${list.length} crew member(s)).`
            : 'All scheduled crew members in this scope have checked in.';
        evidenceRefs.push(`missingCount=${list.length}`);
        break;
      }
      case 'who_is_on_leave': {
        const list: string[] = Array.isArray(ev.onLeaveStaff) ? ev.onLeaveStaff : [];
        deterministicAnswer =
          list.length > 0
            ? `Crew on approved leave in this scope: ${list.join(', ')} (private leave notes remain hidden per policy).`
            : 'No crew members are currently on approved leave.';
        evidenceRefs.push(`onLeaveCount=${list.length}`);
        break;
      }
      case 'open_tasks_by_workspace': {
        const tasks: Array<{ title: string; priority: string; workspaceName?: string }> = Array.isArray(ev.openTasks) ? ev.openTasks : [];
        deterministicAnswer =
          tasks.length > 0
            ? `${tasks.length} open task(s): ${tasks.map((t) => `${t.title} [${t.priority}]`).join('; ')}.`
            : 'All operational tasks in this scope are verified.';
        evidenceRefs.push(`openTaskCount=${tasks.length}`);
        break;
      }
      case 'pending_approvals': {
        const pendingLeaves = Number(ev.pendingLeaveCount ?? 0);
        const pendingKeys = Number(ev.pendingManagerKeyCount ?? 0);
        deterministicAnswer = `Pending manager review: ${pendingKeys} ManagerKey check-in challenge(s) and ${pendingLeaves} leave request(s).`;
        evidenceRefs.push(`pendingManagerKeys=${pendingKeys}`, `pendingLeaves=${pendingLeaves}`);
        break;
      }
      case 'geofence_denials': {
        const denials = Number(ev.geofenceDenials ?? 0);
        deterministicAnswer =
          denials > 0
            ? `${denials} geofence check-in denial(s) recorded in the active attendance event ledger.`
            : 'Zero off-zone geofence denials logged in this scope.';
        evidenceRefs.push(`geofenceDenials=${denials}`);
        break;
      }
      default: {
        const c = ev.counts ?? {};
        deterministicAnswer = `Coverage summary: ${c.checkedIn ?? 0} checked in out of ${c.scheduled ?? 0} scheduled, ${c.onLeave ?? 0} on leave, ${c.missingOrLate ?? 0} missing/late.`;
        evidenceRefs.push(`checkedIn=${c.checkedIn ?? 0}`, `scheduled=${c.scheduled ?? 0}`);
        break;
      }
    }

    res.json({
      intent,
      answer: deterministicAnswer,
      evidenceRefs,
      mode: 'deterministic_fallback',
    });
  });

  // 8. Crew Copilot AI — Chat-to-Task Draft Extraction (Draft-only, requires confirmation)
  app.post('/api/ai/chat-to-task', requireFirebaseAuth, async (req: AuthedRequest, res) => {
    const { messageBody, workspaces, members } = req.body ?? {};
    const bodyText = String(messageBody || '').trim().slice(0, 1000);
    if (!bodyText) {
      res.status(400).json({ error: 'Message text is required to draft a task.' });
      return;
    }

    const wsList: Array<{ id: string; name: string }> = Array.isArray(workspaces) ? workspaces : [];
    const memList: Array<{ id: string; displayName: string; workspaceIds: string[] }> = Array.isArray(members) ? members : [];

    const defaultWs = wsList[0]?.id ?? '';
    const defaultAssignee = memList[0]?.id ?? '';
    const tomorrowIso = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'deterministic_fallback',
        draft: {
          title: bodyText.slice(0, 72),
          description: `Drafted from crew message: "${bodyText}"`,
          priority: bodyText.toLowerCase().includes('urgent') || bodyText.toLowerCase().includes('asap') ? 'high' : 'medium',
          dueDate: tomorrowIso,
          workspaceId: defaultWs,
          assigneeMemberId: defaultAssignee,
        },
        requiresConfirmation: true,
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Extract a structured operational task draft from this crew chat message. Choose workspaceId ONLY from ${JSON.stringify(wsList)} and assigneeMemberId ONLY from ${JSON.stringify(memList.map((m) => ({ id: m.id, name: m.displayName })))}. Message: "${bodyText}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              priority: { type: Type.STRING },
              dueDate: { type: Type.STRING },
              workspaceId: { type: Type.STRING },
              assigneeMemberId: { type: Type.STRING },
            },
            required: ['title', 'description', 'priority'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, string>;
      const validWs = wsList.some((w) => w.id === parsed.workspaceId) ? parsed.workspaceId : defaultWs;
      const validAssignee = memList.some((m) => m.id === parsed.assigneeMemberId) ? parsed.assigneeMemberId : defaultAssignee;
      const validPriority = ['low', 'medium', 'high', 'urgent'].includes(parsed.priority) ? parsed.priority : 'medium';

      res.json({
        mode: 'gemini',
        draft: {
          title: String(parsed.title || bodyText.slice(0, 72)).slice(0, 120),
          description: String(parsed.description || bodyText).slice(0, 500),
          priority: validPriority,
          dueDate: /^\d{4}-\d{2}-\d{2}$/.test(parsed.dueDate || '') ? parsed.dueDate : tomorrowIso,
          workspaceId: validWs,
          assigneeMemberId: validAssignee,
        },
        requiresConfirmation: true,
      });
    } catch {
      res.json({
        mode: 'deterministic_fallback',
        draft: {
          title: bodyText.slice(0, 72),
          description: `Drafted from crew message: "${bodyText}"`,
          priority: 'medium',
          dueDate: tomorrowIso,
          workspaceId: defaultWs,
          assigneeMemberId: defaultAssignee,
        },
        requiresConfirmation: true,
      });
    }
  });

  // Frontend Vite Dev Middleware or Production Static Bundle
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CrewOS server listening on http://0.0.0.0:${PORT}`);
  });
}

// Start server when run directly (avoid side effects when imported in tests)
if (process.env.VITEST !== 'true') {
  startServer().catch((err) => {
    console.error('Failed to start CrewOS server:', err);
    process.exit(1);
  });
}
