import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Search, Crosshair, MapPin, Radar, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
const DEFAULT_CENTER = { lat: 20.5937, lng: 78.9629 }; // Neutral default until pinned/located

export interface WorkspaceLocationValue {
  lat: number | null;
  lng: number | null;
  radiusMeters: number;
  address?: string;
}

export interface ExistingZonePreview {
  id: string;
  name: string;
  centerLat: number;
  centerLng: number;
  radiusMeters: number;
}

interface WorkspaceLocationPickerProps {
  value: WorkspaceLocationValue;
  onChange: (next: WorkspaceLocationValue) => void;
  existingZones?: ExistingZonePreview[];
  title?: string;
  heightClass?: string;
  compact?: boolean;
}

interface AutocompletePredictionLike {
  text?: { text?: string };
  mainText?: { text?: string };
  secondaryText?: { text?: string };
  toPlace?: () => {
    fetchFields: (opts: { fields: string[] }) => Promise<void>;
    location?: { lat: () => number; lng: () => number };
    formattedAddress?: string;
    displayName?: string;
  };
}

interface AutocompleteSuggestionLike {
  placePrediction?: AutocompletePredictionLike;
}

interface PlacesLibraryLike {
  AutocompleteSessionToken: new () => unknown;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (req: {
      input: string;
      sessionToken?: unknown;
    }) => Promise<{ suggestions?: AutocompleteSuggestionLike[] }>;
  };
}

interface GoogleMapsCircleLike {
  setMap: (map: unknown) => void;
  setCenter: (center: { lat: number; lng: number }) => void;
  setRadius: (radius: number) => void;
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
      clickable: boolean;
    }) => GoogleMapsCircleLike;
  };
}

function InteractiveMapInner({
  lat,
  lng,
  radiusMeters,
  existingZones = [],
  onPickCoords,
  onSelectPlace,
  heightClass,
}: {
  lat: number | null;
  lng: number | null;
  radiusMeters: number;
  existingZones?: ExistingZonePreview[];
  onPickCoords: (nextLat: number, nextLng: number) => void;
  onSelectPlace: (nextLat: number, nextLng: number, formattedAddress?: string) => void;
  heightClass: string;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places') as unknown as PlacesLibraryLike | null;

  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestionLike[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const sessionTokenRef = useRef<unknown>(null);
  const circleRef = useRef<GoogleMapsCircleLike | null>(null);
  const existingCirclesRef = useRef<GoogleMapsCircleLike[]>([]);

  // Pan & zoom smoothly when pinned coordinates change
  useEffect(() => {
    if (!map || lat === null || lng === null) return;
    map.panTo({ lat, lng });
    const currentZoom = map.getZoom() ?? 4;
    if (currentZoom < 15) {
      map.setZoom(16);
    }
  }, [map, lat, lng]);

  // Render live interactive circular geofence overlay matching radiusMeters
  useEffect(() => {
    const gMaps = (window as unknown as { google?: GoogleMapsGlobal }).google?.maps;
    if (!map || !gMaps?.Circle) return;

    if (lat === null || lng === null) {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
      return;
    }

    const safeRadius = Math.max(20, Math.min(2000, radiusMeters || 100));
    if (!circleRef.current) {
      circleRef.current = new gMaps.Circle({
        map,
        center: { lat, lng },
        radius: safeRadius,
        strokeColor: '#14b8a6',
        strokeOpacity: 0.95,
        strokeWeight: 2,
        fillColor: '#14b8a6',
        fillOpacity: 0.18,
        clickable: false,
      });
    } else {
      circleRef.current.setCenter({ lat, lng });
      circleRef.current.setRadius(safeRadius);
      circleRef.current.setMap(map);
    }
  }, [map, lat, lng, radiusMeters]);

  // Render subtle reference circles for already-added locations in the same workspace
  useEffect(() => {
    const gMaps = (window as unknown as { google?: GoogleMapsGlobal }).google?.maps;
    existingCirclesRef.current.forEach((c) => c.setMap(null));
    existingCirclesRef.current = [];
    if (!map || !gMaps?.Circle || existingZones.length === 0) return;

    existingCirclesRef.current = existingZones.map(
      (z) =>
        new gMaps.Circle!({
          map,
          center: { lat: z.centerLat, lng: z.centerLng },
          radius: Math.max(20, Math.min(2000, z.radiusMeters || 100)),
          strokeColor: '#38bdf8',
          strokeOpacity: 0.75,
          strokeWeight: 1.5,
          fillColor: '#38bdf8',
          fillOpacity: 0.1,
          clickable: false,
        })
    );

    return () => {
      existingCirclesRef.current.forEach((c) => c.setMap(null));
      existingCirclesRef.current = [];
    };
  }, [map, existingZones]);

  useEffect(() => {
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, []);

  // Debounced Places API (New) AutocompleteSuggestion fetch with session token
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
        });
        if (!cancelled) {
          setSuggestions(res.suggestions ?? []);
          setDropdownOpen(true);
        }
      } catch (err) {
        if (!cancelled) {
          setSuggestions([]);
          setSearchError(
            err instanceof Error
              ? 'Place search unavailable—click directly on the map or use Current Location.'
              : 'Place search error.'
          );
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, searchInput]);

  const handleChooseSuggestion = useCallback(
    async (suggestion: AutocompleteSuggestionLike) => {
      const pred = suggestion.placePrediction;
      if (!pred?.toPlace) return;
      try {
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        if (place.location) {
          const nextLat = Number(place.location.lat().toFixed(6));
          const nextLng = Number(place.location.lng().toFixed(6));
          const addr = place.formattedAddress || place.displayName || pred.text?.text || '';
          setSearchInput(addr);
          setDropdownOpen(false);
          setSuggestions([]);
          // Reset session token after Place Details consumption
          sessionTokenRef.current = null;
          onSelectPlace(nextLat, nextLng, addr);
        }
      } catch {
        setSearchError('Could not resolve place coordinates. Click directly on the map to pin.');
      }
    },
    [onSelectPlace]
  );

  return (
    <div className="space-y-2.5">
      {/* Places API (New) Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.target.value);
            setDropdownOpen(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setDropdownOpen(true);
          }}
          placeholder="Search address, building, or area on Google Maps..."
          className="w-full pl-9 pr-9 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-500"
        />
        {searching && (
          <Loader2 className="w-4 h-4 text-teal-500 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
        )}

        {dropdownOpen && suggestions.length > 0 && (
          <ul className="absolute left-0 right-0 mt-1.5 z-30 max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1121] shadow-2xl divide-y divide-slate-100 dark:divide-slate-800">
            {suggestions.map((s, idx) => {
              const label = s.placePrediction?.text?.text || s.placePrediction?.mainText?.text || 'Location';
              return (
                <li key={`${label}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => void handleChooseSuggestion(s)}
                    className="w-full text-left px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-200 hover:bg-teal-500/15 flex items-start gap-2 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 text-teal-500 shrink-0 mt-0.5" />
                    <span className="leading-snug">{label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {searchError && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{searchError}</span>
        </p>
      )}

      {/* Interactive Click-to-Pin & Draggable AdvancedMarker Map */}
      <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700`}>
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={
            lat !== null && lng !== null
              ? { lat, lng }
              : existingZones.length > 0
                ? { lat: existingZones[0].centerLat, lng: existingZones[0].centerLng }
                : DEFAULT_CENTER
          }
          defaultZoom={lat !== null && lng !== null ? 16 : existingZones.length > 0 ? 15 : 4}
          gestureHandling="greedy"
          streetViewControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
          onClick={(ev) => {
            const ll = ev.detail?.latLng;
            if (ll && typeof ll.lat === 'number' && typeof ll.lng === 'number') {
              onPickCoords(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
            }
          }}
        >
          {existingZones.map((zone) => (
            <AdvancedMarker
              key={zone.id}
              position={{ lat: zone.centerLat, lng: zone.centerLng }}
              title={`${zone.name} (${zone.radiusMeters}m)`}
            >
              <Pin background="#0284c7" borderColor="#060913" glyphColor="#ffffff" scale={0.85} />
            </AdvancedMarker>
          ))}
          {lat !== null && lng !== null && (
            <AdvancedMarker
              position={{ lat, lng }}
              draggable={true}
              title="Drag or click map to move location pin"
              onDragEnd={(ev) => {
                const pos = ev.latLng;
                if (pos) {
                  onPickCoords(Number(pos.lat().toFixed(6)), Number(pos.lng().toFixed(6)));
                }
              }}
            >
              <Pin background="#0d9488" borderColor="#060913" glyphColor="#ffffff" />
            </AdvancedMarker>
          )}
        </GoogleMap>

        <div className="pointer-events-none absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur text-[11px] text-slate-200 border border-slate-700/70">
          Click anywhere on map or drag pin to place exact site
        </div>
      </div>
    </div>
  );
}

const RADIUS_PRESETS = [50, 100, 150, 250, 500];

export function WorkspaceLocationPicker({
  value,
  onChange,
  existingZones = [],
  title = 'Map Pin & Geofence Perimeter (Required)',
  heightClass = 'h-60',
  compact = false,
}: WorkspaceLocationPickerProps) {
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const handleUseCurrentLocation = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError('Browser geolocation is unavailable on this device.');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        onChange({
          ...value,
          lat: nextLat,
          lng: nextLng,
        });
        setLocatingGps(false);
      },
      (err) => {
        setGpsError(`Location error: ${err.message}`);
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleRadiusChange = (raw: string) => {
    const parsed = Number(raw);
    onChange({
      ...value,
      radiusMeters: Number.isFinite(parsed) ? Math.max(0, Math.min(2000, Math.round(parsed))) : 0,
    });
  };

  const isPinned = value.lat !== null && value.lng !== null && Number.isFinite(value.lat) && Number.isFinite(value.lng);

  return (
    <div className="space-y-3">
      {/* Action Header: Use Current Location + Pin Status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <MapPin className="w-3.5 h-3.5 text-teal-500" />
          <span>{title}</span>
        </div>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locatingGps}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/40 text-xs font-semibold text-teal-700 dark:text-teal-300 transition-colors disabled:opacity-50"
        >
          {locatingGps ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5" />}
          {locatingGps ? 'Locating GPS...' : 'Use My Current Location'}
        </button>
      </div>

      {gpsError && (
        <p className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{gpsError}</span>
        </p>
      )}

      {/* Live Google Map Search + Click/Drag Pin */}
      {MAPS_API_KEY ? (
        <APIProvider apiKey={MAPS_API_KEY} language="en" region="US">
          <InteractiveMapInner
            lat={value.lat}
            lng={value.lng}
            radiusMeters={value.radiusMeters}
            existingZones={existingZones}
            heightClass={heightClass}
            onPickCoords={(nextLat, nextLng) =>
              onChange({
                ...value,
                lat: nextLat,
                lng: nextLng,
              })
            }
            onSelectPlace={(nextLat, nextLng, formattedAddress) =>
              onChange({
                ...value,
                lat: nextLat,
                lng: nextLng,
                address: formattedAddress || value.address,
              })
            }
          />
        </APIProvider>
      ) : (
        <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-950/60 space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            Interactive Map Loading — Use Current Location or Enter Coordinates
          </p>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="any"
              value={value.lat ?? ''}
              onChange={(e) =>
                onChange({
                  ...value,
                  lat: e.target.value === '' ? null : Number(e.target.value),
                })
              }
              placeholder="Latitude"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
            />
            <input
              type="number"
              step="any"
              value={value.lng ?? ''}
              onChange={(e) =>
                onChange({
                  ...value,
                  lng: e.target.value === '' ? null : Number(e.target.value),
                })
              }
              placeholder="Longitude"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
            />
          </div>
        </div>
      )}

      {/* Required Geofence Radius (Meters) + Pinned Coordinates Readout */}
      <div className={`p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-950/70 space-y-2.5 ${compact ? '' : 'sm:p-4'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
            <Radar className="w-3.5 h-3.5 text-teal-500" />
            Geofence Radius (Meters) <span className="text-rose-500">*</span>
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={20}
              max={2000}
              required
              value={value.radiusMeters || ''}
              onChange={(e) => handleRadiusChange(e.target.value)}
              className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-bold text-right tabular-nums"
            />
            <span className="text-xs font-mono text-slate-500">m</span>
          </div>
        </div>

        <input
          type="range"
          min={20}
          max={1000}
          step={10}
          value={Math.min(1000, Math.max(20, value.radiusMeters || 100))}
          onChange={(e) => handleRadiusChange(e.target.value)}
          aria-label="Geofence radius in meters"
          className="w-full accent-teal-500"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {RADIUS_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChange({ ...value, radiusMeters: preset })}
                className={`px-2 py-1 rounded-lg font-mono text-[11px] font-semibold border transition-colors ${
                  value.radiusMeters === preset
                    ? 'bg-teal-500 text-slate-950 border-teal-500'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-teal-500/50'
                }`}
              >
                {preset}m
              </button>
            ))}
          </div>

          {isPinned ? (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-600 dark:text-emerald-400 tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              {value.lat?.toFixed(5)}, {value.lng?.toFixed(5)}
            </span>
          ) : (
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
              Pin location on map above
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          Staff outside this <strong className="font-mono text-slate-700 dark:text-slate-300">{value.radiusMeters || 0}m</strong> radius cannot generate an Attendance Register PIN.
        </p>
      </div>
    </div>
  );
}
