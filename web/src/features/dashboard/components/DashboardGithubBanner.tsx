import React from 'react';
import { Link } from 'react-router-dom';
import { Github } from 'lucide-react';

interface DashboardGithubBannerProps {
  onSnooze: () => void;
}

export const DashboardGithubBanner: React.FC<DashboardGithubBannerProps> = ({ onSnooze }) => {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-brand/25 bg-brand-soft p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-[border-color] duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-brand/40">
      <div className="flex items-start gap-3.5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface border border-edge text-ink">
          <Github size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="font-heading text-label-md font-bold text-ink">
            Build your portfolio with GitHub
          </p>
          <p className="text-body-sm text-ink-secondary">
            Connect your GitHub to showcase your repositories and skills automatically on your portfolio.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
        <button
          type="button"
          onClick={onSnooze}
          className="btn btn-ghost px-3.5 py-2 text-xs text-ink-secondary hover:text-ink min-h-[44px]"
        >
          Remind me later
        </button>
        <Link
          to="/github"
          className="btn btn-primary px-4 py-2 text-xs font-bold min-h-[44px] inline-flex items-center gap-1.5"
        >
          <Github size={14} aria-hidden="true" />
          <span>Connect GitHub</span>
        </Link>
      </div>
    </div>
  );
};
