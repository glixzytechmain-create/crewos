import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Shield,
  Building2,
  KeyRound,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  ExternalLink,
  Sun,
  Moon,
  Hash,
  Layers,
} from 'lucide-react';
import { useCrewOS } from '../context/CrewOSContext';
import { FIREBASE_AUTH_PROVIDERS_URL } from '../lib/firebase';

type PortalDoor = 'workspace' | 'admin';
type AdminAuthMode = 'login' | 'signup';

export function AuthPortal() {
  const {
    loginAdminWithGoogle,
    loginAdminWithEmail,
    signUpAdminWithEmailFlow,
    loginWorkspaceAccount,
    darkMode,
    toggleDarkMode,
  } = useCrewOS();

  const [door, setDoor] = useState<PortalDoor>('workspace');
  const [adminMode, setAdminMode] = useState<AdminAuthMode>('login');

  // Workspace Login state (strictly 8-digit Workspace ID + Email + Password)
  const [wsCode8, setWsCode8] = useState('');
  const [wsEmail, setWsEmail] = useState('');
  const [wsPassword, setWsPassword] = useState('');
  const [showWsPass, setShowWsPass] = useState(false);
  const [wsSubmitting, setWsSubmitting] = useState(false);

  // Admin Portal state
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [adminSubmitting, setAdminSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  // Error feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsEmailProviderSetup, setNeedsEmailProviderSetup] = useState(false);

  const switchDoor = (next: PortalDoor) => {
    setDoor(next);
    setErrorMsg(null);
    setNeedsEmailProviderSetup(false);
  };

  const handleWorkspaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNeedsEmailProviderSetup(false);
    setWsSubmitting(true);
    try {
      const res = await loginWorkspaceAccount({
        workspaceCode8: wsCode8,
        email: wsEmail,
        password: wsPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Workspace sign-in failed.');
        if (res.emailPasswordDisabled) setNeedsEmailProviderSetup(true);
      }
    } finally {
      setWsSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNeedsEmailProviderSetup(false);
    setAdminSubmitting(true);
    try {
      const res =
        adminMode === 'signup'
          ? await signUpAdminWithEmailFlow(adminName, adminEmail, adminPassword)
          : await loginAdminWithEmail(adminEmail, adminPassword);
      if (!res.ok) {
        setErrorMsg(res.error || 'Admin authentication failed.');
        if (res.emailPasswordDisabled) setNeedsEmailProviderSetup(true);
      }
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleAdminGoogle = async () => {
    setErrorMsg(null);
    setNeedsEmailProviderSetup(false);
    setGoogleSubmitting(true);
    try {
      const res = await loginAdminWithGoogle();
      if (!res.ok) setErrorMsg(res.error || 'Google Sign-In failed.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleWsCodeChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    setWsCode8(digits);
  };

  return (
    <div className="min-h-screen crewos-obsidian-bg text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-6">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-9 h-9 rounded-xl bg-teal-500 text-slate-950 flex items-center justify-center font-display font-extrabold text-sm tracking-tight shadow-lg shadow-teal-500/20">
            CO
          </div>
          <span className="font-display font-extrabold text-lg tracking-tight text-slate-950 dark:text-white">
            CrewOS
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:flex items-center rounded-xl border border-slate-300 dark:border-slate-800 p-0.5 bg-white/70 dark:bg-slate-950/70">
            <button
              type="button"
              onClick={() => switchDoor('workspace')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                door === 'workspace'
                  ? 'bg-teal-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              Workspace Login
            </button>
            <button
              type="button"
              onClick={() => switchDoor('admin')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                door === 'admin'
                  ? 'bg-teal-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              Admin Portal
            </button>
          </div>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle theme"
            className="p-2.5 min-h-[44px] min-w-[44px] rounded-xl border border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-900 flex items-center justify-center"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Split-Column Entry Experience */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 crewos-surface rounded-3xl p-6 sm:p-8 shadow-2xl shadow-slate-950/10 dark:shadow-black/50 space-y-6"
        >
          {/* Two-Door Selector (Workspace Login vs Admin Portal) */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 relative">
            {(
              [
                { id: 'workspace', label: 'Workspace Login', sub: 'Employees & Dept Leads', icon: KeyRound },
                { id: 'admin', label: 'Admin Portal', sub: 'Org Sign In / Sign Up', icon: Shield },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = door === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchDoor(item.id)}
                  className={`relative z-10 py-3 px-3 min-h-[54px] rounded-xl text-left flex items-center gap-2.5 transition-colors ${
                    active
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-door-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-white dark:bg-slate-800/95 shadow-sm border border-slate-200/80 dark:border-slate-700/80 -z-10"
                    />
                  )}
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-500' : ''}`} />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-display font-bold leading-tight truncate">{item.label}</p>
                    <p className="text-[11px] opacity-75 truncate">{item.sub}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {door === 'workspace' ? (
              <motion.div
                key="workspace-door"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                    General Workspace Login · Zero Self-Signup
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-slate-950 dark:text-white mt-1">
                    Enter your 8-Digit Workspace ID
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Employees and department managers sign in exclusively with the 8-digit Workspace ID, email, and password issued by their Admin.
                  </p>
                </div>

                <form onSubmit={handleWorkspaceSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="ws-code-8"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      8-Digit Workspace ID
                    </label>
                    <div className="relative">
                      <Hash className="w-4 h-4 text-teal-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="ws-code-8"
                        type="text"
                        inputMode="numeric"
                        maxLength={8}
                        value={wsCode8}
                        onChange={(e) => handleWsCodeChange(e.target.value)}
                        placeholder="e.g. 48291037"
                        required
                        className="w-full pl-10 pr-16 py-3 min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 font-mono text-base font-bold tracking-[0.22em] tabular-nums text-slate-950 dark:text-white placeholder:tracking-normal placeholder:font-normal placeholder:text-slate-400"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[11px] tabular-nums text-slate-400">
                        {wsCode8.length}/8
                      </span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="ws-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Work Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="ws-email"
                        type="email"
                        value={wsEmail}
                        onChange={(e) => setWsEmail(e.target.value)}
                        placeholder="you@company.com"
                        required
                        className="w-full pl-10 pr-3.5 py-2.5 min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="ws-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="ws-password"
                        type={showWsPass ? 'text' : 'password'}
                        value={wsPassword}
                        onChange={(e) => setWsPassword(e.target.value)}
                        placeholder="Enter password from Admin / WhatsApp"
                        required
                        className="w-full pl-10 pr-11 py-2.5 min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWsPass((v) => !v)}
                        aria-label={showWsPass ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showWsPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </div>
                      {needsEmailProviderSetup && (
                        <a
                          href={FIREBASE_AUTH_PROVIDERS_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold underline text-rose-800 dark:text-rose-200"
                        >
                          Open Firebase Console -&gt; Enable Email/Password
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={wsSubmitting || wsCode8.length !== 8}
                    className="w-full py-3 min-h-[48px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-lg shadow-teal-500/20"
                  >
                    {wsSubmitting ? 'Verifying Workspace Credentials...' : 'Sign In to Workspace'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span>Need an account? Ask your Workspace Admin to enroll you.</span>
                  <button
                    type="button"
                    onClick={() => switchDoor('admin')}
                    className="font-semibold text-teal-600 dark:text-teal-400 hover:underline whitespace-nowrap"
                  >
                    Are you an Admin?
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="admin-door"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                      Organization Owner &amp; Multi-Workspace Admin
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-slate-950 dark:text-white mt-1">
                      {adminMode === 'signup' ? 'Create Admin Account' : 'Admin Sign In'}
                    </h1>
                  </div>
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100 dark:bg-slate-950/70 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminMode('login');
                        setErrorMsg(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        adminMode === 'login'
                          ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      Log In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminMode('signup');
                        setErrorMsg(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        adminMode === 'signup'
                          ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>
                </div>

                {/* Google Quick Sign-In (Admin Only) */}
                <button
                  type="button"
                  onClick={handleAdminGoogle}
                  disabled={googleSubmitting}
                  className="w-full py-3 min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-500/60 text-slate-900 dark:text-white text-sm font-display font-bold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
                >
                  <Shield className="w-4 h-4 text-teal-500" />
                  {googleSubmitting
                    ? 'Connecting with Google...'
                    : adminMode === 'signup'
                      ? 'Create Admin Account with Google'
                      : 'Continue as Admin with Google'}
                </button>

                <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-400">
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span>or use Admin Email &amp; Password</span>
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>

                <form onSubmit={handleAdminSubmit} className="space-y-3.5">
                  {adminMode === 'signup' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          value={adminName}
                          onChange={(e) => setAdminName(e.target.value)}
                          placeholder="e.g. Alex Rivera"
                          required
                          className="w-full pl-10 pr-3.5 py-2.5 min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Admin Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="founder@company.com"
                        required
                        className="w-full pl-10 pr-3.5 py-2.5 min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showAdminPass ? 'text' : 'password'}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder={adminMode === 'signup' ? 'Create a strong password (min 6 chars)' : 'Enter your password'}
                        minLength={6}
                        required
                        className="w-full pl-10 pr-11 py-2.5 min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/80 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminPass((v) => !v)}
                        aria-label={showAdminPass ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </div>
                      {needsEmailProviderSetup && (
                        <a
                          href={FIREBASE_AUTH_PROVIDERS_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold underline text-rose-800 dark:text-rose-200"
                        >
                          Open Firebase Console -&gt; Enable Email/Password
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={adminSubmitting}
                    className="w-full py-3 min-h-[48px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-lg shadow-teal-500/20"
                  >
                    {adminSubmitting
                      ? adminMode === 'signup'
                        ? 'Creating Admin Account...'
                        : 'Signing In...'
                      : adminMode === 'signup'
                        ? 'Create Admin Account & Launch Org'
                        : 'Sign In to Admin Control Center'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Right Architectural Feature Column */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 space-y-5"
        >
          <div className="crewos-surface rounded-3xl overflow-hidden">
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
              <img
                src="/src/assets/images/workspace_soho_studio_1796156144450.jpg"
                alt="CrewOS modern workspace operations"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
              <div className="absolute bottom-5 left-6 right-6 text-white space-y-1">
                <p className="font-mono text-[11px] uppercase tracking-widest text-teal-300">
                  Admin-Governed Multi-Workspace OS
                </p>
                <h2 className="text-xl sm:text-2xl font-display font-extrabold leading-tight">
                  Auto-Generated 8-Digit Workspace IDs &amp; Zero-Leak Access
                </h2>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="crewos-surface rounded-2xl p-5 space-y-2">
              <Building2 className="w-5 h-5 text-teal-500" />
              <p className="font-display font-bold text-sm text-slate-950 dark:text-white">
                Admin Enrolls &amp; Shares via WhatsApp
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Zero self-signup clutter. Admins provision employee credentials directly and send the 8-digit Workspace ID &amp; login straight to WhatsApp.
              </p>
            </div>
            <div className="crewos-surface rounded-2xl p-5 space-y-2">
              <Layers className="w-5 h-5 text-sky-500" />
              <p className="font-display font-bold text-sm text-slate-950 dark:text-white">
                Transfer Any Power · Admin Immune
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Employees start with zero multi-user power. Admins dynamically create departments, delegate any perk, and run every role from Play the Role.
              </p>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
