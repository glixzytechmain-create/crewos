import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Building2,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Hash,
  Layers,
  ArrowLeft,
  LogOut,
  Sun,
  Moon,
  MessageCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { WorkspaceLocationPicker, type WorkspaceLocationValue } from './WorkspaceLocationPicker';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function OrgOnboardingStudio({ canCancel = false }: { canCancel?: boolean }) {
  const {
    user,
    clearPendingInviteFromUrl,
    createOrganization,
    setShowOrgOnboarding,
    darkMode,
    toggleDarkMode,
    logout,
  } = useCrewOS();

  const [orgName, setOrgName] = useState('');
  const [ownerTitle, setOwnerTitle] = useState('Founder & Operations Owner');
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York'
  );
  const [firstWorkspaceName, setFirstWorkspaceName] = useState('');
  const [firstWorkspaceAddress, setFirstWorkspaceAddress] = useState('');
  const [locationValue, setLocationValue] = useState<WorkspaceLocationValue>({
    lat: null,
    lng: null,
    radiusMeters: 100,
  });
  const [locationLabel, setLocationLabel] = useState('');
  const [stagedLocations, setStagedLocations] = useState<
    Array<{ id: string; name: string; centerLat: number; centerLng: number; radiusMeters: number }>
  >([]);
  const [workingWeek, setWorkingWeek] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const toggleDay = (day: string) => {
    setWorkingWeek((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleAddStagedLocation = () => {
    setCreateError(null);
    if (stagedLocations.length >= 9) {
      setCreateError('You can add up to 10 locations to a single workspace.');
      return;
    }
    if (locationValue.lat === null || locationValue.lng === null) {
      setCreateError('Pin a location on the map first before adding another location.');
      return;
    }
    if (!locationValue.radiusMeters || locationValue.radiusMeters < 20 || locationValue.radiusMeters > 2000) {
      setCreateError('Enter a valid geofence radius between 20m and 2000m.');
      return;
    }
    const label =
      locationLabel.trim() ||
      locationValue.address?.split(',')[0]?.trim() ||
      `Location ${stagedLocations.length + 1}`;
    setStagedLocations((prev) => [
      ...prev,
      {
        id: `init_loc_${Date.now().toString(36)}_${prev.length}`,
        name: label.slice(0, 60),
        centerLat: locationValue.lat!,
        centerLng: locationValue.lng!,
        radiusMeters: locationValue.radiusMeters,
      },
    ]);
    setLocationLabel('');
    setLocationValue({ lat: null, lng: null, radiusMeters: 100 });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (orgName.trim().length < 2) {
      setCreateError('Enter an organization name (at least 2 characters).');
      return;
    }

    const currentPinned =
      locationValue.lat !== null && locationValue.lng !== null
        ? {
            name:
              locationLabel.trim() ||
              `${(firstWorkspaceName.trim() || orgName.trim()).slice(0, 20)} Location ${stagedLocations.length + 1}`,
            centerLat: locationValue.lat,
            centerLng: locationValue.lng,
            radiusMeters: locationValue.radiusMeters,
          }
        : null;

    if (
      currentPinned &&
      (!currentPinned.radiusMeters || currentPinned.radiusMeters < 20 || currentPinned.radiusMeters > 2000)
    ) {
      setCreateError('Enter a valid geofence radius between 20m and 2000m.');
      return;
    }

    const allLocations = [
      ...stagedLocations.map(({ name, centerLat, centerLng, radiusMeters }) => ({
        name,
        centerLat,
        centerLng,
        radiusMeters,
      })),
      ...(currentPinned ? [currentPinned] : []),
    ];

    if (allLocations.length === 0) {
      setCreateError('Pin at least one workspace location on the map (search, click the map, or use Current Location).');
      return;
    }

    const [primaryLoc, ...extraLocs] = allLocations;
    setCreating(true);
    try {
      const res = await createOrganization({
        orgName,
        timezone,
        ownerTitle,
        workingWeek,
        firstWorkspaceName: firstWorkspaceName.trim() || `${orgName.trim()} HQ`,
        firstWorkspaceAddress:
          firstWorkspaceAddress.trim() || locationValue.address || 'Primary Physical Site',
        firstWorkspaceLat: primaryLoc.centerLat,
        firstWorkspaceLng: primaryLoc.centerLng,
        firstWorkspaceRadiusMeters: primaryLoc.radiusMeters,
        extraLocations: extraLocs,
      });
      if (!res.ok) setCreateError(res.error || 'Could not create organization.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen crewos-obsidian-bg text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-5 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {canCancel && (
            <button
              type="button"
              onClick={() => {
                clearPendingInviteFromUrl();
                setShowOrgOnboarding(false);
              }}
              className="p-2 rounded-xl border border-slate-300 dark:border-slate-800 hover:bg-slate-200/50 dark:hover:bg-slate-800/60"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-9 h-9 rounded-xl bg-teal-500 text-slate-950 flex items-center justify-center font-display font-extrabold text-sm tracking-tight shadow-md shadow-teal-500/20">
            CO
          </div>
          <span className="font-display font-bold text-lg tracking-tight">CrewOS Admin</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 mr-2">
            {user?.email}
          </span>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle theme"
            className="p-2.5 min-h-[44px] min-w-[44px] rounded-xl border border-slate-300 dark:border-slate-800 flex items-center justify-center hover:bg-slate-200/50 dark:hover:bg-slate-800/60"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-800 text-xs font-semibold hover:bg-slate-200/50 dark:hover:bg-slate-800/60"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </header>

      {/* Main Centered Admin Onboarding Bento */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 space-y-6"
        >
          <p className="text-xs font-semibold tracking-wider uppercase text-teal-600 dark:text-teal-400">
            Admin Organization &amp; Workspace Launch
          </p>
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight leading-[1.08] text-slate-950 dark:text-white">
            Launch your organization with an auto-generated 8-Digit Workspace ID.
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Pin your real site on Google Maps and set its exact geofence radius in meters. Employees outside that perimeter cannot generate an Attendance Register PIN.
          </p>

          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800/80 text-xs">
            <div className="flex items-start gap-3">
              <Hash className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Automatic 8-Digit Workspace IDs
                </p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  Manage one or multiple workspaces under your Admin account. Employees sign in strictly with their 8-digit Workspace ID, email, and password.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Admin-Created Employee Accounts + WhatsApp Share
                </p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  Employees cannot self-register. Create their credentials in People &amp; Perks and send their login pass directly to their WhatsApp in one tap.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Layers className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Dynamic Departments &amp; Play the Role
                </p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  Zero preset departments. Transfer any operational perk with immutable Admin Immunity, and run every role tool across all workspaces in Play the Role.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Strict Meter-Radius Attendance PIN Gate
                </p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  Server-side Haversine validation blocks Attendance PIN generation whenever an employee is outside your workspace&apos;s geofence meters.
                </p>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 crewos-surface rounded-2xl p-6 sm:p-8 shadow-xl shadow-slate-950/10 dark:shadow-black/40"
        >
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-slate-200 dark:border-slate-800">
            <Building2 className="w-5 h-5 text-teal-500" />
            <div>
              <h2 className="text-base font-display font-bold text-slate-950 dark:text-white">
                Create Organization &amp; First Workspace
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pin your real site on Google Maps and set its geofence radius in meters.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Organization / Company Name
              </label>
              <input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Studio K2, Apex Coffee Roasters, Harbor Logistics"
                required
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Your Title (Owner)
                </label>
                <input
                  value={ownerTitle}
                  onChange={(e) => setOwnerTitle(e.target.value)}
                  placeholder="Founder & Operations Owner"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Primary Timezone
                </label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 text-sm"
                >
                  <option value="America/New_York">America/New_York (ET)</option>
                  <option value="America/Chicago">America/Chicago (CT)</option>
                  <option value="America/Denver">America/Denver (MT)</option>
                  <option value="America/Los_Angeles">America/Los_Angeles (PT)</option>
                  <option value="Europe/London">Europe/London (GMT/BST)</option>
                  <option value="Europe/Berlin">Europe/Berlin (CET)</option>
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                  <option value="Asia/Tokyo">Asia/Tokyo (JST)</option>
                  <option value="Australia/Sydney">Australia/Sydney (AEST)</option>
                </select>
              </div>
            </div>

            {/* First Workspace (Auto 8-Digit ID + Real Interactive Map Pin + Required Radius) */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3.5">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-teal-500" />
                First Workspace (Receives Auto 8-Digit ID)
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={firstWorkspaceName}
                  onChange={(e) => setFirstWorkspaceName(e.target.value)}
                  placeholder="Workspace name (e.g. Flagship HQ)"
                  className="px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 text-xs"
                />
                <input
                  value={firstWorkspaceAddress}
                  onChange={(e) => setFirstWorkspaceAddress(e.target.value)}
                  placeholder="Physical street address (auto-filled by map search)"
                  className="px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 text-xs"
                />
              </div>

              <WorkspaceLocationPicker
                value={locationValue}
                existingZones={stagedLocations}
                title={`Pin Location ${stagedLocations.length + 1} & Geofence Perimeter`}
                onChange={(next) => {
                  setLocationValue(next);
                  if (next.address && !firstWorkspaceAddress) {
                    setFirstWorkspaceAddress(next.address);
                  } else if (next.address && next.address !== locationValue.address && stagedLocations.length === 0) {
                    setFirstWorkspaceAddress(next.address);
                  }
                }}
                heightClass="h-64"
              />

              {/* Add Additional Locations to First Workspace */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <input
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="Location label (optional, e.g. Main Studio, Annex B)"
                    className="flex-1 px-3 py-2 min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddStagedLocation}
                    disabled={locationValue.lat === null || stagedLocations.length >= 9}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-teal-500/50 bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-xs font-semibold transition-colors disabled:opacity-40 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Another Location ({stagedLocations.length}/9)
                  </button>
                </div>

                {stagedLocations.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/80 divide-y divide-slate-200 dark:divide-slate-800">
                    {stagedLocations.map((loc, idx) => (
                      <div key={loc.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            Location {idx + 1}: {loc.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {loc.centerLat.toFixed(5)}, {loc.centerLng.toFixed(5)} · Radius {loc.radiusMeters}m
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setStagedLocations((prev) => prev.filter((item) => item.id !== loc.id))
                          }
                          className="text-slate-400 hover:text-rose-500 p-1"
                          aria-label={`Remove location ${loc.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Standard Operating Days
              </label>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((day) => {
                  const selected = workingWeek.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        selected
                          ? 'bg-teal-500 text-slate-950 border-teal-500'
                          : 'bg-white dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            {createError && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={creating}
              className="w-full py-3 min-h-[48px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-lg shadow-teal-500/20"
            >
              {creating ? 'Provisioning Tenant & 8-Digit Workspace ID...' : 'Launch Production Organization'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </motion.div>
      </main>
    </div>
  );
}
