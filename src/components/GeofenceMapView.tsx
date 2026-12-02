import { useEffect, useMemo } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin, Compass } from 'lucide-react';
import type { GeofenceZone } from '../types/crewos';

interface GeofenceMapViewProps {
  workspaceName: string;
  zones: GeofenceZone[];
  userPoint?: { lat: number; lng: number; inside: boolean; label?: string } | null;
  heightClass?: string;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

interface GoogleMapsCircle {
  setMap: (map: unknown) => void;
}

interface GoogleMapsGlobal {
  maps?: {
    Circle?: new (opts: {
      map: unknown;
      center: { lat: number; lng: number };
      radius: number;
      strokeColor: string;
      strokeOpacity: number;
      strokeWeight: number;
      fillColor: string;
      fillOpacity: number;
    }) => GoogleMapsCircle;
  };
}

function MapCircleOverlays({ zones }: { zones: GeofenceZone[] }) {
  const map = useMap();

  useEffect(() => {
    const gMaps = (window as unknown as { google?: GoogleMapsGlobal }).google?.maps;
    if (!map || !gMaps?.Circle) return;
    const CircleCtor = gMaps.Circle;
    const circles = zones.map(
      (z) =>
        new CircleCtor({
          map,
          center: { lat: z.centerLat, lng: z.centerLng },
          radius: z.radiusMeters,
          strokeColor: z.active ? '#0d9488' : '#94a3b8',
          strokeOpacity: z.active ? 0.9 : 0.5,
          strokeWeight: 2,
          fillColor: z.active ? '#0d9488' : '#94a3b8',
          fillOpacity: z.active ? 0.16 : 0.08,
        })
    );
    return () => {
      circles.forEach((c) => c.setMap(null));
    };
  }, [map, zones]);

  return null;
}

export function GeofenceMapView({
  workspaceName,
  zones,
  userPoint,
  heightClass = 'h-64',
}: GeofenceMapViewProps) {
  const center = useMemo(() => {
    const primary = zones.find((z) => z.active) ?? zones[0];
    return primary
      ? { lat: primary.centerLat, lng: primary.centerLng }
      : { lat: 40.7216, lng: -73.9985 };
  }, [zones]);

  // Scale-accurate equirectangular projection for accessible SVG geofence radar fallback
  const svgProjection = useMemo(() => {
    const metersPerLat = 111_320;
    const metersPerLng = 111_320 * Math.cos((center.lat * Math.PI) / 180);

    const toMeters = (lat: number, lng: number) => ({
      x: (lng - center.lng) * metersPerLng,
      y: -(lat - center.lat) * metersPerLat,
    });

    let maxExtent = 200;
    for (const z of zones) {
      const p = toMeters(z.centerLat, z.centerLng);
      maxExtent = Math.max(maxExtent, Math.hypot(p.x, p.y) + z.radiusMeters + 40);
    }
    if (userPoint) {
      const up = toMeters(userPoint.lat, userPoint.lng);
      maxExtent = Math.max(maxExtent, Math.min(900, Math.hypot(up.x, up.y) + 60));
    }

    const scale = 115 / maxExtent;
    const project = (lat: number, lng: number) => {
      const m = toMeters(lat, lng);
      return {
        cx: 180 + Math.max(-165, Math.min(165, m.x * scale)),
        cy: 130 + Math.max(-115, Math.min(115, m.y * scale)),
      };
    };

    return { scale, project, maxExtent };
  }, [center, zones, userPoint]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
          <Compass className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
          <span className="truncate">{workspaceName} · Geofence Perimeter</span>
        </div>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
        </span>
      </div>

      {MAPS_API_KEY ? (
        <div className={`w-full ${heightClass}`}>
          <APIProvider apiKey={MAPS_API_KEY} language="en" region="US">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={center}
              defaultZoom={16}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <MapCircleOverlays zones={zones} />
              {zones.map((z) => (
                <AdvancedMarker
                  key={z.id}
                  position={{ lat: z.centerLat, lng: z.centerLng }}
                  title={`${z.name} (${z.radiusMeters}m)`}
                >
                  <Pin
                    background={z.active ? '#0d9488' : '#64748b'}
                    borderColor="#0b132b"
                    glyphColor="#ffffff"
                  />
                </AdvancedMarker>
              ))}
              {userPoint && (
                <AdvancedMarker
                  position={{ lat: userPoint.lat, lng: userPoint.lng }}
                  title={userPoint.label || 'Employee Reading'}
                >
                  <Pin
                    background={userPoint.inside ? '#15803d' : '#b91c1c'}
                    borderColor="#ffffff"
                    glyphColor="#ffffff"
                  />
                </AdvancedMarker>
              )}
            </GoogleMap>
          </APIProvider>
        </div>
      ) : (
        <div
          className={`relative w-full ${heightClass} bg-slate-950 flex items-center justify-center overflow-hidden`}
          role="img"
          aria-label={`Scale geofence diagram for ${workspaceName} showing ${zones.length} zone(s).`}
        >
          <svg viewBox="0 0 360 260" className="w-full h-full">
            {/* Subtle coordinate grid */}
            <defs>
              <pattern id="geoGrid" width="30" height="30" patternUnits="userSpaceOnUse">
                <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="360" height="260" fill="url(#geoGrid)" />
            <line x1="180" y1="0" x2="180" y2="260" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
            <line x1="0" y1="130" x2="360" y2="130" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />

            {/* Geofence Zones */}
            {zones.map((z) => {
              const pt = svgProjection.project(z.centerLat, z.centerLng);
              const rPx = Math.max(12, z.radiusMeters * svgProjection.scale);
              return (
                <g key={z.id}>
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={rPx}
                    fill={z.active ? 'rgba(20, 184, 166, 0.16)' : 'rgba(148, 163, 184, 0.08)'}
                    stroke={z.active ? '#14b8a6' : '#64748b'}
                    strokeWidth={z.active ? 2 : 1.25}
                    strokeDasharray={z.active ? undefined : '4 4'}
                  />
                  <circle cx={pt.cx} cy={pt.cy} r={3.5} fill={z.active ? '#2dd4bf' : '#94a3b8'} />
                  <text
                    x={pt.cx}
                    y={pt.cy - rPx - 5}
                    textAnchor="middle"
                    fill="#cbd5e1"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {z.name} ({z.radiusMeters}m)
                  </text>
                </g>
              );
            })}

            {/* Live Employee Location Point */}
            {userPoint && (() => {
              const up = svgProjection.project(userPoint.lat, userPoint.lng);
              return (
                <g>
                  <line x1="180" y1="130" x2={up.cx} y2={up.cy} stroke={userPoint.inside ? '#22c55e' : '#ef4444'} strokeWidth="1.25" strokeDasharray="3 2" />
                  <circle cx={up.cx} cy={up.cy} r={6} fill={userPoint.inside ? '#16a34a' : '#dc2626'} stroke="#ffffff" strokeWidth="2" />
                  <text
                    x={up.cx}
                    y={up.cy + 16}
                    textAnchor="middle"
                    fill={userPoint.inside ? '#86efac' : '#fca5a5'}
                    fontSize="9"
                    fontWeight="600"
                    fontFamily="DM Sans, sans-serif"
                  >
                    {userPoint.label || (userPoint.inside ? 'Verified Inside' : 'Outside Zone')}
                  </text>
                </g>
              );
            })()}
          </svg>
          <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>Scale radar · Add VITE_GOOGLE_MAPS_API_KEY in Secrets for street tiles</span>
            <span>N ↑</span>
          </div>
        </div>
      )}

      {/* Accessible text alternative listing every zone */}
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
          {zones.map((z) => (
            <div key={z.id} className="inline-flex items-center gap-1.5 font-mono">
              <MapPin className={`w-3.5 h-3.5 ${z.active ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'}`} />
              <span className="font-sans font-medium text-slate-800 dark:text-slate-200">{z.name}</span>
              <span>· {z.radiusMeters}m · {z.active ? 'Active' : 'Inactive'}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
