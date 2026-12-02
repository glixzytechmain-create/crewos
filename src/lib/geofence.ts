import type { GeofenceZone } from '../types/crewos';

export interface LocationObservation {
  lat: number;
  lng: number;
  accuracyMeters: number;
  observedAtMs: number;
}

export interface GeofenceEvaluationResult {
  valid: boolean;
  inside: boolean;
  distanceMeters: number;
  matchedZone: GeofenceZone | null;
  reason: string;
  code:
    | 'INSIDE_ZONE'
    | 'OUTSIDE_ZONE'
    | 'INVALID_COORDINATES'
    | 'POOR_ACCURACY'
    | 'STALE_LOCATION'
    | 'FUTURE_TIMESTAMP'
    | 'NO_ACTIVE_ZONES';
}

const EARTH_RADIUS_METERS = 6371000;
export const MAX_LOCATION_AGE_MS = 90_000; // 90 seconds freshness window
export const MAX_FUTURE_SKEW_MS = 15_000;
export const MAX_ACCURACY_METERS = 100;

/**
 * Computes great-circle distance in meters using the Haversine formula.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Pure server-authoritative geofence validator. Never trusts client boolean flags.
 */
export function evaluateGeofenceObservation(
  obs: LocationObservation,
  zones: GeofenceZone[],
  nowMs: number = Date.now()
): GeofenceEvaluationResult {
  if (
    typeof obs.lat !== 'number' ||
    typeof obs.lng !== 'number' ||
    Number.isNaN(obs.lat) ||
    Number.isNaN(obs.lng) ||
    obs.lat < -90 ||
    obs.lat > 90 ||
    obs.lng < -180 ||
    obs.lng > 180
  ) {
    return {
      valid: false,
      inside: false,
      distanceMeters: 0,
      matchedZone: null,
      code: 'INVALID_COORDINATES',
      reason: 'Coordinates are outside valid latitude/longitude bounds.',
    };
  }

  if (
    typeof obs.accuracyMeters !== 'number' ||
    Number.isNaN(obs.accuracyMeters) ||
    obs.accuracyMeters <= 0 ||
    obs.accuracyMeters > MAX_ACCURACY_METERS
  ) {
    return {
      valid: false,
      inside: false,
      distanceMeters: 0,
      matchedZone: null,
      code: 'POOR_ACCURACY',
      reason: `GPS accuracy (${Math.round(obs.accuracyMeters || 0)}m) exceeds the ${MAX_ACCURACY_METERS}m policy limit. Move closer to an open window and retry.`,
    };
  }

  const ageMs = nowMs - obs.observedAtMs;
  if (ageMs < -MAX_FUTURE_SKEW_MS) {
    return {
      valid: false,
      inside: false,
      distanceMeters: 0,
      matchedZone: null,
      code: 'FUTURE_TIMESTAMP',
      reason: 'Location observation timestamp is in the future.',
    };
  }
  if (ageMs > MAX_LOCATION_AGE_MS) {
    return {
      valid: false,
      inside: false,
      distanceMeters: 0,
      matchedZone: null,
      code: 'STALE_LOCATION',
      reason: `Location reading is ${Math.round(ageMs / 1000)}s old (max ${MAX_LOCATION_AGE_MS / 1000}s). Capture a fresh foreground reading.`,
    };
  }

  const activeZones = zones.filter((z) => z.active && z.radiusMeters > 0);
  if (activeZones.length === 0) {
    return {
      valid: false,
      inside: false,
      distanceMeters: 0,
      matchedZone: null,
      code: 'NO_ACTIVE_ZONES',
      reason: 'No active geofence zones are configured for this workspace.',
    };
  }

  let closestDistance = Infinity;
  let matchedZone: GeofenceZone | null = null;

  for (const zone of activeZones) {
    const dist = haversineDistanceMeters(obs.lat, obs.lng, zone.centerLat, zone.centerLng);
    if (dist < closestDistance) {
      closestDistance = dist;
    }
    if (dist <= zone.radiusMeters) {
      if (!matchedZone || dist < haversineDistanceMeters(obs.lat, obs.lng, matchedZone.centerLat, matchedZone.centerLng)) {
        matchedZone = zone;
      }
    }
  }

  const roundedDist = Math.round(closestDistance);
  if (matchedZone) {
    return {
      valid: true,
      inside: true,
      distanceMeters: roundedDist,
      matchedZone,
      code: 'INSIDE_ZONE',
      reason: `Verified inside ${matchedZone.name} (${roundedDist}m from center, radius ${matchedZone.radiusMeters}m).`,
    };
  }

  return {
    valid: true,
    inside: false,
    distanceMeters: roundedDist,
    matchedZone: null,
    code: 'OUTSIDE_ZONE',
    reason: `Outside all active workspace geofences (nearest boundary center is ${roundedDist}m away).`,
  };
}
