import React, { useMemo, useState } from 'react';
import {
  MapPin,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Clock,
  Coffee,
  LogOut,
  Navigation,
  AlertTriangle,
  CheckCircle2,
  History,
} from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { getAuthHeader } from '../lib/firebase';
import { getTodayIso } from '../lib/dates';
import { GeofenceMapView } from './GeofenceMapView';
import type { LocationObservation } from '../lib/geofence';

interface VerificationState {
  status: 'idle' | 'locating' | 'denied' | 'verified_geofence' | 'challenge_pending' | 'checked_in';
  message: string;
  code?: string;
  distanceMeters?: number;
  accuracyMeters?: number;
  matchedZoneName?: string;
  attestationToken?: string;
  challengeId?: string;
  lastPoint?: { lat: number; lng: number; inside: boolean; label: string } | null;
}

export function AttendancePanel() {
  const {
    org,
    actingMember,
    members,
    workspaces,
    shifts,
    attendanceSessions,
    attendanceEvents,
    managerKeyRequests,
    recordAttendanceEvent,
    persistManagerKeyRequest,
    updateManagerKeyRequest,
    createAttendanceSession,
    updateAttendanceSession,
    writeAuditLog,
    pushToast,
  } = useCrewOS();

  const today = getTodayIso();

  const assignedWorkspaces = useMemo(() => {
    if (!actingMember) return [];
    return workspaces.filter((w) => actingMember.workspaceIds.includes(w.id) && w.status === 'active');
  }, [actingMember, workspaces]);

  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');
  const activeWorkspaceId = selectedWorkspaceId || assignedWorkspaces[0]?.id || workspaces[0]?.id || '';
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  const [showPermissionDisclosure, setShowPermissionDisclosure] = useState(false);
  const [verification, setVerification] = useState<VerificationState>({
    status: 'idle',
    message: '',
    lastPoint: null,
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [submittingPin, setSubmittingPin] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [showCorrectionForm, setShowCorrectionForm] = useState(false);

  const todayShift = useMemo(() => {
    if (!actingMember) return null;
    return (
      shifts.find(
        (s) =>
          s.assignedMemberId === actingMember.id &&
          s.date === today &&
          s.status === 'published'
      ) ?? null
    );
  }, [actingMember, shifts, today]);

  const activeSession = useMemo(() => {
    if (!actingMember) return null;
    return (
      attendanceSessions.find(
        (s) => s.employeeId === actingMember.id && s.status !== 'checked_out'
      ) ?? null
    );
  }, [actingMember, attendanceSessions]);

  const myPendingChallenge = useMemo(() => {
    if (!actingMember) return null;
    return (
      managerKeyRequests.find(
        (r) =>
          r.employeeId === actingMember.id &&
          (r.status === 'pending' || r.status === 'pin_issued')
      ) ?? null
    );
  }, [actingMember, managerKeyRequests]);

  const myEvents = useMemo(() => {
    if (!actingMember) return [];
    return attendanceEvents
      .filter((e) => e.employeeId === actingMember.id)
      .sort((a, b) => (b.serverTimestampIso || '').localeCompare(a.serverTimestampIso || ''))
      .slice(0, 8);
  }, [actingMember, attendanceEvents]);

  const primaryManager = useMemo(() => {
    if (!actingMember?.primaryManagerId) return null;
    return members.find((m) => m.id === actingMember.primaryManagerId) ?? null;
  }, [actingMember, members]);

  const backupManagers = useMemo(() => {
    if (!actingMember) return [];
    return actingMember.managerIds
      .filter((id) => id !== actingMember.primaryManagerId)
      .map((id) => members.find((m) => m.id === id))
      .filter(Boolean);
  }, [actingMember, members]);

  if (!actingMember || !org) {
    return (
      <div className="p-6 text-sm text-slate-500">Loading attendance profile...</div>
    );
  }

  // Submit foreground location observation to trusted server endpoint
  const submitObservationToServer = async (
    obs: LocationObservation,
    targetWsId: string,
    label: string
  ) => {
    const ws = workspaces.find((w) => w.id === targetWsId);
    if (!ws) return;

    setVerification({
      status: 'locating',
      message: 'Validating coordinates, GPS accuracy, freshness, and workspace assignment on server...',
      lastPoint: null,
    });
    setPinError(null);

    try {
      const headers = await getAuthHeader();
      const resp = await fetch('/api/attendance/verify-geofence', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orgId: org.id,
          employeeId: actingMember.id,
          workspaceId: ws.id,
          assignedWorkspaceIds: actingMember.workspaceIds,
          zones: ws.geofences,
          lat: obs.lat,
          lng: obs.lng,
          accuracyMeters: obs.accuracyMeters,
          observedAtMs: obs.observedAtMs,
        }),
      });

      const data = await resp.json();

      if (!resp.ok || !data.allowed) {
        // Log immutable geofence denial event
        await recordAttendanceEvent({
          employeeId: actingMember.id,
          workspaceId: ws.id,
          eventType: 'geofence_denied',
          reason: `${data.code || 'DENIED'}: ${data.reason || 'Geofence verification failed.'}`,
          distanceMeters: Number(data.distanceMeters || 0),
          accuracyMeters: Math.round(obs.accuracyMeters),
          serverTimestampIso: data.serverTimestampIso,
        });
        await writeAuditLog({
          action: 'attendance.geofence_denied',
          targetType: 'workspace',
          targetId: ws.id,
          summary: `${actingMember.displayName} check-in denied at ${ws.name} (${data.code}: ${data.reason}).`,
          severity: 'security',
        });
        setVerification({
          status: 'denied',
          code: data.code,
          message: data.reason || 'Outside assigned workspace geofence.',
          distanceMeters: data.distanceMeters,
          accuracyMeters: Math.round(obs.accuracyMeters),
          lastPoint: { lat: obs.lat, lng: obs.lng, inside: false, label },
        });
        pushToast('error', `Check-in denied: ${data.code}`);
        return;
      }

      // Valid inside geofence -> create ManagerKey challenge via backend
      const idempotencyKey = `${today}_${ws.id}_${Date.now()}`;
      const primaryMgrId = actingMember.primaryManagerId || 'mem_mgr_maya';
      const backupMgrIds = actingMember.managerIds.filter((id) => id !== primaryMgrId);

      const chResp = await fetch('/api/managerkey/challenge', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orgId: org.id,
          employeeId: actingMember.id,
          workspaceId: ws.id,
          shiftId: todayShift?.id || '',
          intent: 'clock_in',
          primaryManagerId: primaryMgrId,
          backupManagerIds: backupMgrIds,
          attestationToken: data.attestationToken,
          idempotencyKey,
        }),
      });
      const chData = await chResp.json();
      if (!chResp.ok) {
        setVerification({
          status: 'denied',
          code: chData.code,
          message: chData.error || 'Could not create ManagerKey challenge.',
          lastPoint: { lat: obs.lat, lng: obs.lng, inside: true, label },
        });
        pushToast('error', chData.error || 'Challenge rejected.');
        return;
      }

      // Persist challenge metadata (ZERO PIN data!) to Firestore so assigned supervisor receives live alert
      await persistManagerKeyRequest({
        id: chData.challengeId,
        orgId: org.id,
        employeeId: actingMember.id,
        employeeName: actingMember.displayName,
        workspaceId: ws.id,
        workspaceName: ws.name,
        ...(todayShift?.id ? { shiftId: todayShift.id } : {}),
        intent: 'clock_in',
        primaryManagerId: primaryMgrId,
        backupManagerIds: backupMgrIds,
        status: 'pending',
        distanceMeters: chData.distanceMeters,
        accuracyMeters: chData.accuracyMeters,
        matchedZoneName: chData.matchedZoneName,
        attempts: 0,
      });

      await writeAuditLog({
        action: 'managerkey.requested',
        targetType: 'managerKeyRequest',
        targetId: chData.challengeId,
        summary: `${actingMember.displayName} verified inside ${chData.matchedZoneName} (${chData.distanceMeters}m) and requested ManagerKey PIN from supervisor.`,
      });

      setVerification({
        status: 'challenge_pending',
        message: `Verified inside ${chData.matchedZoneName} (${chData.distanceMeters}m from center). ManagerKey request sent to ${primaryManager?.displayName || 'your assigned supervisor'}.`,
        distanceMeters: chData.distanceMeters,
        accuracyMeters: chData.accuracyMeters,
        matchedZoneName: chData.matchedZoneName,
        challengeId: chData.challengeId,
        lastPoint: { lat: obs.lat, lng: obs.lng, inside: true, label },
      });
      pushToast('success', 'Inside geofence! Supervisor notified to issue your 6-digit ManagerKey PIN.');
    } catch (err) {
      setVerification({
        status: 'denied',
        message: err instanceof Error ? err.message : 'Network error validating geofence.',
      });
    }
  };

  // Real browser foreground geolocation (only triggered after disclosure confirmation)
  const captureRealForegroundLocation = () => {
    setShowPermissionDisclosure(false);
    if (!navigator.geolocation) {
      pushToast('error', 'Browser geolocation API is unavailable in this device.');
      return;
    }
    setVerification({
      status: 'locating',
      message: 'Requesting single foreground GPS fix from your device...',
    });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        submitObservationToServer(
          {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy || 20,
            observedAtMs: pos.timestamp || Date.now(),
          },
          activeWorkspaceId,
          'Live GPS Fix'
        );
      },
      (geoErr) => {
        setVerification({
          status: 'denied',
          code: 'GPS_PERMISSION_DENIED',
          message: `Foreground location is required to verify you are within the workspace geofence: ${geoErr.message}.`,
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Submit 6-digit ManagerKey PIN to backend for cryptographic verification
  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const challengeId = myPendingChallenge?.id || verification.challengeId;
    if (!challengeId) return;

    setSubmittingPin(true);
    setPinError(null);
    try {
      const headers = await getAuthHeader();
      const resp = await fetch('/api/managerkey/verify-pin', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          challengeId,
          orgId: org.id,
          employeeId: actingMember.id,
          workspaceId: myPendingChallenge?.workspaceId || activeWorkspaceId,
          pin: pinInput.trim(),
        }),
      });
      const data = await resp.json();

      if (!resp.ok || !data.verified) {
        const nextAttempts = (myPendingChallenge?.attempts ?? 0) + 1;
        if (myPendingChallenge) {
          await updateManagerKeyRequest(challengeId, {
            attempts: nextAttempts,
            ...(data.code === 'ATTEMPTS_EXHAUSTED' ? { status: 'locked' } : {}),
            ...(data.code === 'PIN_EXPIRED' ? { status: 'expired' } : {}),
          });
        }
        await recordAttendanceEvent({
          employeeId: actingMember.id,
          workspaceId: myPendingChallenge?.workspaceId || activeWorkspaceId,
          eventType: 'pin_failed',
          reason: `${data.code}: ${data.error}`,
        });
        setPinError(data.error || 'Invalid ManagerKey PIN.');
        pushToast('error', data.error || 'PIN verification failed.');
        return;
      }

      // Atomic consumption succeeded! Persist attendance session + immutable clock_in event
      const wsId = myPendingChallenge?.workspaceId || activeWorkspaceId;
      await createAttendanceSession({
        id: data.sessionId,
        orgId: org.id,
        employeeId: actingMember.id,
        workspaceId: wsId,
        ...(todayShift?.id ? { shiftId: todayShift.id } : {}),
        matchedZoneId: data.matchedZoneId,
        status: 'checked_in',
        clockInAt: data.serverTimestampIso,
        breakMinutes: 0,
        verificationMethod: 'managerkey_pin',
        verifiedByManagerId: data.verifiedByManagerId,
        distanceMeters: data.distanceMeters,
        accuracyMeters: data.accuracyMeters,
      });

      await updateManagerKeyRequest(challengeId, { status: 'verified' });

      await recordAttendanceEvent({
        sessionId: data.sessionId,
        employeeId: actingMember.id,
        workspaceId: wsId,
        eventType: 'clock_in',
        reason: `Verified via single-use ManagerKey PIN inside ${data.matchedZoneName}`,
        distanceMeters: data.distanceMeters,
        accuracyMeters: data.accuracyMeters,
        serverTimestampIso: data.serverTimestampIso,
      });

      await writeAuditLog({
        action: 'attendance.clock_in_verified',
        targetType: 'attendanceSession',
        targetId: data.sessionId,
        summary: `${actingMember.displayName} clocked in at ${wsId} verified by ManagerKey PIN.`,
      });

      setPinInput('');
      setVerification({
        status: 'checked_in',
        message: 'Clock-in verified with server timestamp and immutable audit record.',
      });
      pushToast('success', 'Checked in! Shift timer is now live.');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Verification request failed.');
    } finally {
      setSubmittingPin(false);
    }
  };

  // Break & Clock-out controls
  const handleToggleBreak = async () => {
    if (!activeSession) return;
    const nowIso = new Date().toISOString();
    if (activeSession.status === 'checked_in') {
      await updateAttendanceSession(activeSession.id, {
        status: 'on_break',
        breakStartedAt: nowIso,
      });
      await recordAttendanceEvent({
        sessionId: activeSession.id,
        employeeId: actingMember.id,
        workspaceId: activeSession.workspaceId,
        eventType: 'break_start',
        reason: 'Employee started scheduled break.',
        serverTimestampIso: nowIso,
      });
      pushToast('info', 'Break started.');
    } else if (activeSession.status === 'on_break') {
      const startedMs = activeSession.breakStartedAt ? new Date(activeSession.breakStartedAt).getTime() : Date.now();
      const elapsedMin = Math.max(1, Math.round((Date.now() - startedMs) / 60_000));
      await updateAttendanceSession(activeSession.id, {
        status: 'checked_in',
        breakMinutes: (activeSession.breakMinutes || 0) + elapsedMin,
        breakStartedAt: '',
      });
      await recordAttendanceEvent({
        sessionId: activeSession.id,
        employeeId: actingMember.id,
        workspaceId: activeSession.workspaceId,
        eventType: 'break_end',
        reason: `Returned from break (+${elapsedMin}m).`,
        serverTimestampIso: nowIso,
      });
      pushToast('success', 'Break ended. Back on shift.');
    }
  };

  const handleClockOut = async () => {
    if (!activeSession) return;
    const nowIso = new Date().toISOString();
    await updateAttendanceSession(activeSession.id, {
      status: 'checked_out',
      clockOutAt: nowIso,
    });
    await recordAttendanceEvent({
      sessionId: activeSession.id,
      employeeId: actingMember.id,
      workspaceId: activeSession.workspaceId,
      eventType: 'clock_out',
      reason: 'Employee clocked out cleanly.',
      serverTimestampIso: nowIso,
    });
    await writeAuditLog({
      action: 'attendance.clock_out',
      targetType: 'attendanceSession',
      targetId: activeSession.id,
      summary: `${actingMember.displayName} clocked out from ${activeSession.workspaceId}.`,
    });
    pushToast('success', 'Clocked out. Attendance session closed.');
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionReason.trim() || !activeWorkspaceId) return;
    await recordAttendanceEvent({
      employeeId: actingMember.id,
      workspaceId: activeWorkspaceId,
      eventType: 'correction_requested',
      reason: correctionReason.trim(),
    });
    await writeAuditLog({
      action: 'attendance.correction_requested',
      targetType: 'member',
      targetId: actingMember.id,
      summary: `${actingMember.displayName} requested missed-punch correction: ${correctionReason.trim()}`,
      severity: 'warning',
    });
    setCorrectionReason('');
    setShowCorrectionForm(false);
    pushToast('info', 'Missed-punch correction request logged for supervisor review.');
  };

  const activeChallengeId = myPendingChallenge?.id || verification.challengeId;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Foreground Attendance · Zero Continuous Tracking
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            ManagerKey Check-In
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Signed in as <span className="font-medium text-slate-900 dark:text-slate-200">{actingMember.displayName}</span>
            {' · '}Supervisor: {primaryManager?.displayName || 'Assigned Manager'}
            {backupManagers.length > 0 && ` · Backup: ${backupManagers.map((m) => m?.displayName).join(', ')}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCorrectionForm((v) => !v)}
          className="self-start sm:self-auto px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          Request Missed-Punch Correction
        </button>
      </div>

      {/* Missed-Punch Correction Drawer */}
      {showCorrectionForm && (
        <form
          onSubmit={handleSubmitCorrection}
          className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 space-y-3"
        >
          <div className="text-sm font-semibold text-amber-950 dark:text-amber-200">
            Submit Missed-Punch Correction Request
          </div>
          <textarea
            value={correctionReason}
            onChange={(e) => setCorrectionReason(e.target.value)}
            rows={2}
            required
            placeholder="Explain missed clock-in/clock-out time and workspace details..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0B132B] dark:bg-teal-600 text-white text-xs font-semibold hover:opacity-90"
            >
              Submit Correction
            </button>
            <button
              type="button"
              onClick={() => setShowCorrectionForm(false)}
              className="px-3 py-2 text-xs text-slate-600 dark:text-slate-400"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Action & Verification Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Session State */}
          {activeSession ? (
            <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/25 p-5 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {activeSession.status === 'on_break' ? 'Currently On Break' : 'Checked In · Verified Shift Active'}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-mono">
                      Clock-in: {new Date(activeSession.clockInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {' · '}
                      {workspaces.find((w) => w.id === activeSession.workspaceId)?.name || activeSession.workspaceId}
                      {' · '}
                      Break: {activeSession.breakMinutes}m
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleToggleBreak}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Coffee className="w-4 h-4 text-amber-600" />
                  {activeSession.status === 'on_break' ? 'End Break' : 'Start Break'}
                </button>
                <button
                  type="button"
                  onClick={handleClockOut}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-lg bg-[#0B132B] dark:bg-teal-600 text-white text-sm font-semibold hover:opacity-90 transition-opacity"
                >
                  <LogOut className="w-4 h-4" />
                  Clock Out
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
              {/* Assigned Workspace Selector */}
              <div className="space-y-2">
                <label
                  htmlFor="attendance-ws-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Target Workspace ({assignedWorkspaces.length} assigned)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {workspaces.map((ws) => {
                    const isAssigned = actingMember.workspaceIds.includes(ws.id);
                    const isSelected = ws.id === activeWorkspaceId;
                    return (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => {
                          setSelectedWorkspaceId(ws.id);
                          setVerification({ status: 'idle', message: '', lastPoint: null });
                        }}
                        className={`text-left p-3.5 rounded-xl border transition-colors min-h-[56px] ${
                          isSelected
                            ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/30 dark:border-teal-500'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {ws.name}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                            {ws.code}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {isAssigned ? 'Assigned workspace' : 'Unassigned (test wrong-workspace denial)'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Today's Shift Summary */}
              <div className="flex items-center justify-between gap-4 py-3 border-y border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Clock className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  {todayShift ? (
                    <span>
                      Today’s Shift: <strong className="text-slate-900 dark:text-white">{todayShift.title}</strong> ·{' '}
                      <span className="font-mono">{todayShift.startTime}–{todayShift.endTime}</span>
                    </span>
                  ) : (
                    <span>No published shift scheduled today (ad-hoc check-in permitted by workspace policy)</span>
                  )}
                </div>
              </div>

              {/* Step 1: Location Permission Disclosure & Check-In Trigger */}
              {!activeChallengeId ? (
                <div className="space-y-4">
                  {showPermissionDisclosure ? (
                    <div className="p-4 rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 space-y-3">
                      <div className="flex items-start gap-2.5">
                        <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                        <div className="text-xs text-slate-700 dark:text-slate-200 space-y-1">
                          <p className="font-semibold text-sm text-slate-900 dark:text-white">
                            One-Time Foreground Location Disclosure
                          </p>
                          <p>
                            CrewOS reads your device coordinates strictly once during this check-in action to verify
                            you are inside an active workspace geofence. We never track background or off-shift location.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={captureRealForegroundLocation}
                          className="min-h-[44px] px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition-colors"
                        >
                          Allow One-Time Location Check
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowPermissionDisclosure(false)}
                          className="min-h-[44px] px-3 py-2 text-xs text-slate-600 dark:text-slate-400"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={verification.status === 'locating'}
                      onClick={() => setShowPermissionDisclosure(true)}
                      className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[#0B132B] dark:bg-teal-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-60"
                    >
                      <Navigation className="w-4 h-4" />
                      {verification.status === 'locating'
                        ? 'Verifying Location on Server...'
                        : 'Verify Geofence & Request ManagerKey'}
                    </button>
                  )}

                  {/* Active Workspace Geofence Radius Enforcement Summary */}
                  {activeWorkspace && (
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          Strict Geofence PIN Gate ·{' '}
                          <span className="font-mono text-teal-600 dark:text-teal-400">
                            {activeWorkspace.geofences
                              .filter((g) => g.active)
                              .map((g) => `${g.radiusMeters}m`)
                              .join(' / ') || 'No active radius'}
                          </span>
                        </p>
                        <p className="mt-0.5 leading-relaxed">
                          Your device&apos;s live foreground GPS must fall inside {activeWorkspace.name}&apos;s active meter radius to generate an Attendance Register PIN. Attempts outside the radius are blocked and logged.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Denial Banner */}
                  {verification.status === 'denied' && (
                    <div
                      role="alert"
                      className="p-4 rounded-xl border border-red-300 dark:border-red-900 bg-red-50/80 dark:bg-red-950/30 flex items-start gap-3"
                    >
                      <ShieldAlert className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                      <div className="space-y-1 text-xs">
                        <div className="font-semibold text-red-900 dark:text-red-200">
                          Check-In Denied · {verification.code || 'POLICY_BLOCKED'}
                        </div>
                        <p className="text-red-800 dark:text-red-300">{verification.message}</p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Step 2: Pending ManagerKey Challenge -> Employee Enters 6-Digit PIN */
                <div className="p-4 rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/20 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <KeyRound className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Enter 6-Digit ManagerKey PIN
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          Challenge <span className="font-mono">{activeChallengeId}</span> · Ask{' '}
                          <strong>{primaryManager?.displayName || 'your assigned supervisor'}</strong> for the live
                          one-time PIN from their authenticated CrewOS inbox.
                        </p>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleVerifyPin} className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        aria-label="Six-digit ManagerKey PIN"
                        className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-2xl tracking-[0.35em] text-center text-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={submittingPin || pinInput.length !== 6}
                        className="min-h-[48px] px-6 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-50 whitespace-nowrap"
                      >
                        {submittingPin ? 'Verifying...' : 'Confirm Clock-In'}
                      </button>
                    </div>
                    {pinError && (
                      <div className="flex items-center gap-2 text-xs text-red-700 dark:text-red-400" role="alert">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{pinError}</span>
                      </div>
                    )}
                  </form>
                </div>
              )}
            </div>
          )}

          {/* Simple Timesheet Summary & Grace-Period Flags (CORE-02) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-teal-500" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Timesheet Summary &amp; Shift Flags
                </h2>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                Grace: {org?.gracePeriodMinutes ?? 10}m · Rounding: {org?.roundingPolicy ?? 'none'}
              </span>
            </div>
            {(() => {
              const mySessions = attendanceSessions
                .filter((s) => s.employeeId === actingMember.id)
                .sort((a, b) => new Date(b.clockInAt).getTime() - new Date(a.clockInAt).getTime())
                .slice(0, 6);
              if (mySessions.length === 0) {
                return <p className="text-xs text-slate-500">No completed or active shifts recorded yet.</p>;
              }
              const graceMs = (org?.gracePeriodMinutes ?? 10) * 60_000;
              return (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {mySessions.map((s) => {
                    const startMs = new Date(s.clockInAt).getTime();
                    const endMs = s.clockOutAt ? new Date(s.clockOutAt).getTime() : Date.now();
                    const netMinutes = Math.max(0, Math.round((endMs - startMs) / 60_000) - (s.breakMinutes || 0));
                    const matchedShift = shifts.find((sh) => sh.id === s.shiftId);
                    let lateFlag = false;
                    if (matchedShift) {
                      const shiftStartMs = new Date(`${matchedShift.date}T${matchedShift.startTime}:00`).getTime();
                      if (Number.isFinite(shiftStartMs) && startMs > shiftStartMs + graceMs) {
                        lateFlag = true;
                      }
                    }
                    return (
                      <div key={s.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <span>{new Date(s.clockInAt).toLocaleDateString()}</span>
                            <span className="font-mono text-slate-500">
                              {workspaces.find((w) => w.id === s.workspaceId)?.code || s.workspaceId}
                            </span>
                            {lateFlag && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                Late (&gt;{org?.gracePeriodMinutes ?? 10}m grace)
                              </span>
                            )}
                            {s.verificationMethod === 'manager_override' && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                                Override
                              </span>
                            )}
                          </div>
                          {s.overrideReason && (
                            <p className="text-[11px] text-slate-500">{s.overrideReason}</p>
                          )}
                        </div>
                        <div className="font-mono text-right tabular-nums">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {Math.floor(netMinutes / 60)}h {netMinutes % 60}m net
                          </span>
                          <span className="text-slate-500 ml-2">({s.breakMinutes || 0}m break)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* Immutable Attendance History */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-slate-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Immutable Attendance Ledger ({myEvents.length})
              </h2>
            </div>
            {myEvents.length === 0 ? (
              <p className="text-xs text-slate-500">No attendance events logged yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {myEvents.map((ev) => (
                  <div key={ev.id} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {ev.eventType.replace(/_/g, ' ')}
                        {' · '}
                        <span className="font-normal text-slate-500">
                          {workspaces.find((w) => w.id === ev.workspaceId)?.code || ev.workspaceId}
                        </span>
                      </div>
                      {ev.reason && <p className="text-slate-600 dark:text-slate-400">{ev.reason}</p>}
                    </div>
                    <span className="font-mono text-slate-500 whitespace-nowrap shrink-0">
                      {new Date(ev.serverTimestampIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Geofence Visualizer */}
        <div className="lg:col-span-5 space-y-4">
          {activeWorkspace && (
            <GeofenceMapView
              workspaceName={activeWorkspace.name}
              zones={activeWorkspace.geofences}
              userPoint={verification.lastPoint}
              heightClass="h-72"
            />
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-teal-600" />
              Zero-Trust Verification Policy
            </div>
            <p>
              Server calculates Haversine distance against active zones, verifies freshness (&le;90s) and GPS accuracy
              (&le;100m), and binds the 6-digit single-use ManagerKey PIN strictly to your assigned supervisor.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
