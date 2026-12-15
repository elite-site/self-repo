import React, { useState } from 'react';
import { GraduationCap, ShieldCheck, ArrowRight } from 'lucide-react';
import { BentoCard, MorphActionButton } from '@/shared/motion';
import { authApi } from '../api';

export const LoginCard: React.FC = () => {
  const [ssoStatus, setSsoStatus] = useState<'idle' | 'loading'>('idle');

  const handleSsoLaunch = () => {
    setSsoStatus('loading');
    window.location.href = authApi.getOAuthAuthorizeUrl();
  };

  return (
    <BentoCard
      className="relative w-full max-w-md overflow-hidden p-7 shadow-modal sm:p-10"
      data-reveal
    >
      {/* Top ELITE Red precision keyline */}
      <div className="absolute inset-x-0 top-0 h-1 bg-brand" aria-hidden="true" />

      <div className="mb-8 text-center">
        {/* Concentric ELITE mark ring */}
        <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center">
          <svg
            viewBox="0 0 80 80"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <circle
              cx="40"
              cy="40"
              r="38"
              fill="none"
              stroke="var(--border)"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            <circle
              cx="40"
              cy="40"
              r="30"
              fill="none"
              stroke="var(--brand)"
              strokeOpacity="0.32"
              strokeWidth="1.25"
            />
            <circle cx="67" cy="14" r="2.5" fill="var(--brand)" />
          </svg>
          <span className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand-soft-text shadow-xs">
            <GraduationCap size={24} strokeWidth={2} aria-hidden="true" />
          </span>
        </div>

        <h2 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-ink">
          ELITE Portal
        </h2>
        <p className="mt-1.5 text-body-sm text-ink-secondary">
          Department of Information Technology · SASI
        </p>
      </div>

      <div className="space-y-5">
        <div className="space-y-1.5 rounded-xl border border-edge bg-surface-sunken p-4 text-center">
          <p className="text-label-md font-semibold text-ink">
            Institutional Single Sign-On
          </p>
          <p className="text-body-xs leading-relaxed text-ink-secondary">
            Sign in with your verified Google Workspace account (
            <span className="font-mono text-ink">@sasi.ac.in</span>) to access
            your portfolio studio.
          </p>
        </div>

        <MorphActionButton
          variant="primary"
          status={ssoStatus}
          label="Sign in with Google"
          loadingLabel="Connecting to Google"
          compactOnLoading={false}
          icon={
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
          }
          onClick={handleSsoLaunch}
          className="w-full min-h-[48px] rounded-xl px-6 py-3 text-base font-bold"
        />

        <div className="flex items-center justify-center gap-1.5 text-label-xs text-ink-muted">
          <ShieldCheck size={14} className="text-status-approved" aria-hidden="true" />
          <span>Encrypted institutional authentication</span>
          <ArrowRight size={12} className="opacity-60" aria-hidden="true" />
        </div>
      </div>
    </BentoCard>
  );
};
