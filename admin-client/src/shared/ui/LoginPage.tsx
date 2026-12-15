import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, UserRound, AlertCircle, ArrowRight, Eye, EyeOff, ShieldCheck, Activity } from 'lucide-react';
import { authApi } from '@/shared/api';
import { AdminUser } from '@/types';
import { KineticHeading, MorphActionButton, type MorphActionStatus } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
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
    } catch {
      setStatus('error');
      setError('Wrong email or password.');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-surface-canvas flex items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Subtle ambient background accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full opacity-35 blur-3xl"
        style={{
          background: 'radial-gradient(circle, color-mix(in srgb, var(--brand) 28%, transparent), transparent 70%)',
        }}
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
            <picture className="flex items-center">
              <source srcSet="/admin/elite-logo.webp" type="image/webp" />
              <img
                src="/admin/elite-logo.png"
                alt="ELITE"
                className="w-12 h-12 sm:w-14 sm:h-14 object-contain transition-transform duration-quick hover:scale-105"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  if (!target.src.endsWith('/elite-logo.png')) {
                    target.src = '/elite-logo.png';
                  }
                }}
              />
            </picture>
            <SparkOpsMark reduced={shouldReduce} />
          </div>

          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-[11px] font-mono font-semibold uppercase tracking-wider text-brand-soft-text">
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
