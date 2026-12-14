import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { EmptyState } from '@/shared/ui/EmptyState';

export const PublicProfileNotFound: React.FC = () => {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-surface-canvas px-4 text-ink">
      <h1 className="sr-only">Profile not found</h1>
      <div className="w-full max-w-md space-y-6 text-center">
        <EmptyState
          icon={ShieldCheck}
          title="Profile not found"
          description="That roll number is not on the department roster, or the profile is no longer public."
          action={
            <Link
              to="/students"
              className="btn btn-primary min-h-[44px] rounded-xl px-5 py-2.5 text-sm"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to Directory</span>
            </Link>
          }
        />
      </div>
    </div>
  );
};
