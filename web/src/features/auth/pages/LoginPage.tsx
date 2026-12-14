import React, { useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { StudentSession } from '@/shared/types';
import { LoginCard } from '../components';

interface LoginPageProps {
  session: StudentSession | null;
  authChecking: boolean;
  sessionError: string | null;
  onRetry: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  session,
  authChecking,
  sessionError,
  onRetry,
}) => {
  useEffect(() => {
    document.title = 'Sign In — ELITE Portal';
  }, []);

  if (authChecking) {
    return null;
  }

  if (session) {
    const target = session.student.onboardingStatus === 'PENDING' ? '/onboarding' : '/dashboard';
    return <Navigate to={target} replace />;
  }

  if (sessionError) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-surface-canvas px-6 py-8">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-edge bg-surface p-8 text-center shadow-modal">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-status-bg-rejected text-status-rejected">
            <AlertCircle size={24} aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Unable to verify your session
          </h1>
          <p className="text-body-sm leading-relaxed text-ink-secondary">
            {sessionError}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onRetry}
              className="btn btn-primary min-h-[44px] rounded-xl px-6 py-2.5 font-semibold"
            >
              Retry verification
            </button>
            <Link
              to="/"
              className="btn btn-ghost min-h-[44px] rounded-xl px-4 text-ink-secondary"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Home</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-surface-canvas px-6 py-10 sm:px-8">
      <LoginCard />
      <Link
        to="/"
        className="mt-6 inline-flex min-h-[44px] items-center gap-1.5 px-3 text-label-md font-semibold text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>Back to public showcase</span>
      </Link>
    </div>
  );
};

export default LoginPage;
