import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Mail, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import { BrandLogo } from '@/shared/ui/BrandLogo';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { subAdminApi } from './api';
import type { SubAdminSession } from './types';

interface SubAdminLoginCardProps {
  forbiddenNotice?: boolean;
  onSuccess: (session: SubAdminSession) => void;
}

export const SubAdminLoginCard: React.FC<SubAdminLoginCardProps> = ({
  forbiddenNotice = false,
  onSuccess,
}) => {
  const shouldReduce = useReducedMotion();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    forbiddenNotice
      ? 'This portal is restricted to authorized sub-admin email accounts only.'
      : null,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter your authorized sub-admin email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await subAdminApi.loginWithEmail(trimmedEmail, password);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-surface-canvas flex items-center justify-center px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 right-1/4 size-96 rounded-full bg-brand/10 blur-3xl"
      />
      <motion.div
        initial={shouldReduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduce ? { duration: 0 } : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md rounded-2xl border border-edge bg-surface p-7 sm:p-8 shadow-raised"
      >
        <div className="flex flex-col items-center text-center mb-7">
          <BrandLogo className="h-9 mb-4" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft/60 px-3 py-1 font-mono text-label-xs font-semibold uppercase tracking-wider text-brand-soft-text mb-3">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Authorized Email Access</span>
          </span>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">
            Sub-Admin Portal
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Sign in with your assigned faculty or reviewer email account.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-3 text-xs sm:text-sm text-danger"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="subadmin-email" className="block text-xs font-semibold text-ink">
              Email address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="subadmin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="faculty@sasi.ac.in"
                className="w-full min-h-[44px] rounded-xl border border-edge bg-surface-sunken/40 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="subadmin-password" className="block text-xs font-semibold text-ink">
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="subadmin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full min-h-[44px] rounded-xl border border-edge bg-surface-sunken/40 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary w-full min-h-[46px] rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <span>{submitting ? 'Verifying access…' : 'Sign in'}</span>
            {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-ink-muted">
          Only pre-approved teacher, moderator, and event-manager emails are permitted here.
        </p>
      </motion.div>
    </div>
  );
};
