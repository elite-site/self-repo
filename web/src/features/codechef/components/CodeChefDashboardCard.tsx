import React from 'react';
import { Link } from 'react-router-dom';
import { Star, CheckCircle, ShieldCheck, ArrowRight } from 'lucide-react';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import { cn } from '@/shared/lib/cn';

export interface CodeChefDashboardSummary {
  connected: boolean;
  verified: boolean;
  handle?: string;
  currentRating?: number | null;
  stars?: number | null;
  totalSolved?: number | null;
}

interface CodeChefDashboardCardProps {
  data?: CodeChefDashboardSummary | null;
  className?: string;
}

export const CodeChefDashboardCard: React.FC<CodeChefDashboardCardProps> = ({ data, className }) => {
  if (!data || !data.connected) {
    return null;
  }

  return (
    <BentoCard spotlight className={cn('rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3', className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-status-bg-pending font-ui text-sm font-bold tabular-nums text-status-pending">
            {data.stars ? `${data.stars}★` : 'CC'}
          </div>
          <div className="min-w-0">
            <h4 className="flex items-center gap-1 font-ui text-sm font-semibold text-ink">
              <span>CodeChef</span>
              {data.verified && (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-status-approved" aria-label="Verified" />
              )}
            </h4>
            <p className="truncate font-mono text-xs text-ink-muted">@{data.handle}</p>
          </div>
        </div>

        <Link
          to="/codechef"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 text-xs font-semibold text-ink-brand hover:underline"
        >
          <span>View</span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5 border-t border-edge pt-2.5 text-center">
        <div className="rounded-lg bg-surface-sunken p-2">
          <div className="mb-0.5 flex items-center justify-center gap-1 text-xs text-ink-muted">
            <Star className="h-3 w-3 text-status-pending" aria-hidden="true" />
            <span>Rating</span>
          </div>
          <span className="font-ui text-base font-bold tabular-nums text-ink">
            {data.currentRating ? <CountUpNumber value={Math.round(data.currentRating)} /> : 'Unrated'}
          </span>
        </div>

        <div className="rounded-lg bg-surface-sunken p-2">
          <div className="mb-0.5 flex items-center justify-center gap-1 text-xs text-ink-muted">
            <CheckCircle className="h-3 w-3 text-status-approved" aria-hidden="true" />
            <span>Solved</span>
          </div>
          <span className="font-ui text-base font-bold tabular-nums text-ink">
            <CountUpNumber value={data.totalSolved ?? 0} />
          </span>
        </div>
      </div>
    </BentoCard>
  );
};
