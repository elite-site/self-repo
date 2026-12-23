import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, UserRound, AlertCircle, ArrowRight, Eye, EyeOff, ShieldCheck, Activity } from 'lucide-react';
import { authApi } from '@/shared/api';
import { AdminUser } from '@/types';
import { KineticHeading, MorphActionButton, type MorphActionStatus } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { BrandLogo } from './BrandLogo';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';

export interface LoginPageProps {
  onLoginSuccess: (user: AdminUser) => void;
}

const SparkOpsMark: React.FC<{ reduced: boolean }> = ({ reduced }) => (
  <motion.div
    initial={reduced ? false : { opacity: 0, scale: 0.9 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={reduced ? { duration: 0 } : { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.snappy }}
    className="relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-brand/25 bg-brand-soft text-brand shadow-xs"
    aria-hidden="true"
  >
    <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none">
      <circle cx="16" cy="16" r="11" stroke="currentColor" strokeWidth="1.75" strokeOpacity="0.3" />
      <path
        d="M16 5.5L18.6 13.4L26.5 16L18.6 18.6L16 26.5L13.4 18.6L5.5 16L13.4 13.4L16 5.5Z"
        fill="currentColor"
      />
    </svg>
    {!reduced && (
      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-brand ring-2 ring-surface" />
    )}
  </motion.div>
);

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const shouldReduce = useReducedMotion();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<MorphActionStatus>('idle');

  const loading = status === 'loading';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus('loading');

    try {
      const res = await authApi.login(username, password);
      if (res.success) {
        setStatus('success');
        onLoginSuccess(res.user);
      } else {
        setStatus('error');
        setError('Wrong email or password.');
      }
    } catch (err: unknown) {
      setStatus('error');
      const e = err as { response?: { status?: number; data?: { message?: string } }; message?: string };
      if (e?.response?.status === 401) {
        setError(e.response?.data?.message || 'Wrong username or password.');
      } else if (e?.response?.status === 429) {
        setError('Too many login attempts. Please wait a minute and try again.');
      } else {
        setError(e?.response?.data?.message || e?.message || 'Unable to reach the server. Please try again.');
      }
    }
  };

  return (
    <div className="min-h-[100dvh] bg-surface-canvas flex items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Subtle ambient background accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-brand/10 opacity-35 blur-3xl"
      />

      <motion.div
        initial={shouldReduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduce ? { duration: 0 } : { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.snappy }}
        className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-edge bg-surface shadow-modal relative z-10 overflow-hidden"
      >
        {/* Left Editorial / Ops Brand Stage (Desktop split + compact mobile banner) */}
        <div className="lg:col-span-5 bg-surface-sunken/80 border-b lg:border-b-0 lg:border-r border-edge p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between lg:justify-start gap-3">
            <BrandLogo
              alt="ELITE"
              size={56}
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain transition-transform duration-quick hover:scale-105"
            />
            <SparkOpsMark reduced={shouldReduce} />
          </div>

          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-xs font-mono font-semibold uppercase tracking-wider text-brand-soft-text">
              <Activity className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>Spark Ops · Control Plane</span>
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold text-ink leading-snug tracking-tight">
              Department telemetry, moderation, and cohort operations.
            </p>
            <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
              Manage student rosters, review video and portfolio submissions, coordinate events, and audit platform health.
            </p>
          </div>

          <div className="hidden lg:flex flex-col gap-2.5 pt-4 border-t border-edge text-xs text-ink-muted">
            <div className="flex items-center gap-2 text-ink-secondary font-medium">
              <ShieldCheck className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
              <span>Role-scoped organizer session</span>
            </div>
            <span className="font-semibold text-ink-secondary">SASI Institute of Technology &amp; Engineering</span>
            <span>Autonomous · Accredited by NAAC with &apos;A&apos; Grade</span>
          </div>
        </div>

        {/* Right Sign-In Form Stage */}
        <div className="lg:col-span-7 p-6 sm:p-9 lg:p-10 flex flex-col justify-center">
          <KineticHeading
            as="h1"
            kicker="ELITE OPS · 2026"
            subtitle="Department of Information Technology · Organizer Console"
            className="mb-7"
          >
            Admin Sign In
          </KineticHeading>

          {error && (
            <div
              className="mb-5 p-3.5 rounded-xl bg-status-rejected/10 border border-status-rejected/30 text-status-rejected text-xs flex items-center gap-2.5"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-status-rejected" aria-hidden="true" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="username" className="text-xs font-semibold text-ink block">
                Organizer Username or Email
              </label>
              <div className="relative">
                <UserRound
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="username"
                  type="text"
                  placeholder="admin@sasi.ac.in"
                  autoCapitalize="none"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (status === 'error') setStatus('idle');
                  }}
                  required
                  className="input pl-10 min-h-[44px] text-sm w-full"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="text-xs font-semibold text-ink block">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (status === 'error') setStatus('idle');
                  }}
                  required
                  className="input pl-10 pr-11 min-h-[44px] text-sm w-full"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-ink-muted hover:text-ink transition-colors cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <MorphActionButton
              type="submit"
              status={status}
              disabled={loading}
              variant="primary"
              idleLabel="Sign In"
              loadingLabel="Signing in…"
              successLabel="Verified"
              errorLabel="Sign In"
              icon={<ArrowRight size={16} strokeWidth={2.5} />}
              className="mt-2 w-full py-3 text-sm"
            />
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-ink-muted">
            <div className="h-px flex-1 bg-edge" />
            <span>or</span>
            <div className="h-px flex-1 bg-edge" />
          </div>

          <a
            href={
              typeof window !== 'undefined'
                ? `/api/student/google/authorize?return_to=${encodeURIComponent(`${window.location.origin}/login`)}`
                : '/api/student/google/authorize'
            }
            className="flex w-full min-h-[44px] items-center justify-center gap-2.5 rounded-xl border border-edge bg-surface px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.84Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3.01c-1.08.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.94H1.3v3.1A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.3 14.29A7.2 7.2 0 0 1 4.92 12c0-.8.14-1.57.38-2.29v-3.1H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.39l4-3.1Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.61l4 3.1c.94-2.83 3.58-4.94 6.7-4.94Z"
              />
            </svg>
            <span>Continue with Google</span>
          </a>

          <div className="lg:hidden mt-7 pt-4 border-t border-edge text-center text-xs text-ink-muted flex flex-col items-center gap-0.5">
            <span className="font-semibold text-ink-secondary">SASI Institute of Technology &amp; Engineering</span>
            <span>Autonomous · Accredited by NAAC with &apos;A&apos; Grade</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default LoginPage;
