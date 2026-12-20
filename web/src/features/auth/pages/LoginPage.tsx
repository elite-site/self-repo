import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Code2, Github, Video } from 'lucide-react';
import { StudentSession } from '@/shared/types';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import { usePublicShell } from '@/shared/layout/PublicShellContext';
import { cn } from '@/shared/lib/cn';
import { BentoCard, KineticHeading, MorphActionButton, MorphBlob } from '@/shared/motion';
import { SparkMascot, type SparkMood } from '@/shared/mascot';
import { LoginCard } from '../components';

interface LoginPageProps {
  session: StudentSession | null;
  authChecking: boolean;
  sessionError: string | null;
  onRetry: () => void;
  onResetSession?: () => void;
}

const SHOWCASE_PILLARS = [
  { label: 'GitHub Proof', detail: 'Live repository telemetry', icon: Github },
  { label: '60s Intro Video', detail: 'Faculty-reviewed reel', icon: Video },
  { label: 'CodeChef & Skills', detail: 'Verified engineering stack', icon: Code2 },
] as const;

export const LoginPage: React.FC<LoginPageProps> = ({
  session,
  authChecking,
  sessionError,
  onRetry,
  onResetSession,
}) => {
  const { hasShell } = usePublicShell();
  const location = useLocation();
  const [sparkMood, setSparkMood] = useState<SparkMood>('greeting');

  useEffect(() => {
    document.title = 'Sign In — ELITE Portal';
  }, []);

  if (authChecking) {
    return null;
  }

  if (session) {
    const rawReturnTo = new URLSearchParams(location.search).get('returnTo');
    const safeReturnTo =
      rawReturnTo &&
      rawReturnTo.startsWith('/') &&
      !rawReturnTo.startsWith('//') &&
      !rawReturnTo.startsWith('/\\')
        ? rawReturnTo
        : null;
    const defaultTarget =
      session.student.onboardingStatus === 'PENDING' ? '/onboarding' : '/dashboard';
    return <Navigate to={safeReturnTo ?? defaultTarget} replace />;
  }

  if (sessionError) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-surface-canvas px-6 py-8">
        <BentoCard className="w-full max-w-md space-y-4 p-8 text-center shadow-modal">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-status-bg-rejected text-status-rejected">
            <AlertCircle size={24} aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Unable to verify your session
          </h1>
          <p className="text-body-sm leading-relaxed text-ink-secondary">{sessionError}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <MorphActionButton
              variant="primary"
              label="Retry verification"
              onClick={onRetry}
              className="rounded-xl px-6 py-2.5"
            />
            {onResetSession && (
              <button
                type="button"
                onClick={onResetSession}
                className="btn btn-ghost min-h-[44px] cursor-pointer rounded-xl px-4 text-ink-secondary"
              >
                Use another account
              </button>
            )}
            <Link
              to="/"
              className="btn btn-ghost min-h-[44px] rounded-xl px-4 text-ink-secondary"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Home</span>
            </Link>
          </div>
        </BentoCard>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex min-h-[100dvh] items-center overflow-hidden bg-surface-canvas px-6 py-10 text-ink sm:px-10',
        !hasShell && 'pb-24 md:pb-10',
      )}
    >
      {/* Ambient MorphBlob backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 top-10 h-[420px] w-[420px] opacity-75 sm:h-[520px] sm:w-[520px]"
      >
        <MorphBlob tone="brand" className="h-full w-full" />
      </div>

      <div className="relative mx-auto w-full max-w-canvas">
        <AsymGrid className="items-center lg:gap-12">
          {/* Left kinetic showcase stage */}
          <AsymFeatured cols="7" className="space-y-8">
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() =>
                  setSparkMood((m) => (m === 'celebrating' ? 'greeting' : 'celebrating'))
                }
                onMouseEnter={() => setSparkMood('impressed')}
                onMouseLeave={() => setSparkMood('greeting')}
                aria-label="Greet Spark mascot"
                className="group relative flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-3xl border border-edge bg-surface/90 p-2 shadow-card backdrop-blur-md transition-colors hover:border-brand-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
              >
                <SparkMascot mood={sparkMood} stage={0} className="h-24 w-24 sm:h-28 sm:w-28" />
              </button>

              <div className="space-y-2 rounded-2xl border border-edge bg-surface/90 px-4 py-3 shadow-xs backdrop-blur-md">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-ink-brand">
                  Spark · Welcome
                </p>
                <p className="max-w-[34ch] text-body-sm leading-relaxed text-ink-secondary">
                  {sparkMood === 'celebrating'
                    ? 'Let’s get your verified portfolio and events live!'
                    : 'Sign in with your SASI Google Workspace account to launch your studio.'}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <KineticHeading
                as="h1"
                indexLabel="00"
                kicker="SASI IT · SSO GATEWAY"
                className="text-[clamp(2rem,4.5vw,3.5rem)] leading-[1.06] tracking-[-0.04em]"
              >
                Your verified engineering identity,{' '}
                <span className="italic font-bold text-ink-brand">one sign-in away.</span>
              </KineticHeading>

              <p className="max-w-[52ch] text-body-lg leading-relaxed text-ink-secondary">
                Publish your projects, track verified GitHub &amp; CodeChef telemetry,
                upload your 60-second pitch, and join department hackathons.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {SHOWCASE_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <BentoCard key={item.label} className="p-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-soft-text">
                        <Icon size={16} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-ink">{item.label}</p>
                        <p className="truncate font-mono text-xs text-ink-muted">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  </BentoCard>
                );
              })}
            </div>
          </AsymFeatured>

          {/* Right auth stage */}
          <AsymSide cols="5" className="items-center">
            <div className="flex w-full max-w-md flex-col items-center">
              <LoginCard />

              <Link
                to="/"
                className="mt-6 inline-flex min-h-[44px] items-center gap-1.5 px-3 text-label-md font-semibold text-ink-muted transition-colors hover:text-ink"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>Back to public showcase</span>
              </Link>
            </div>
          </AsymSide>
        </AsymGrid>
      </div>
    </div>
  );
};

export default LoginPage;
