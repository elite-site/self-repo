import React from 'react';
import { Users, Video, Calendar, Award } from 'lucide-react';
import { AnalyticsResponse } from '../types';
import { BentoCard, CountUpNumber } from '@/shared/motion';

interface AnalyticsKpiCardsProps {
  summary: AnalyticsResponse['summary'];
  profileRate: number;
  submissionRate: number;
}

export const AnalyticsKpiCards: React.FC<AnalyticsKpiCardsProps> = ({
  summary,
  profileRate,
  submissionRate,
}) => {
  const totalPortfolioAssets =
    summary.totalProjects + summary.totalAchievements + summary.totalCertificates;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Total Students */}
      <BentoCard className="p-5 rounded-xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink-muted">
            Enrolled Students
          </span>
          <div className="w-9 h-9 rounded-lg bg-status-bg-approved text-status-approved flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2 flex-wrap">
          <span className="text-3xl font-mono tabular-nums font-bold text-ink">
            <CountUpNumber value={summary.totalStudents} />
          </span>
          <span className="text-xs font-mono tabular-nums font-medium text-status-approved">
            <CountUpNumber value={profileRate} suffix="%" /> active profiles
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          <span className="font-mono tabular-nums font-semibold text-ink-secondary">
            <CountUpNumber value={summary.totalProfiles} />
          </span>{' '}
          students have customized their profiles
        </p>
      </BentoCard>

      {/* Submissions & Rated */}
      <BentoCard className="p-5 rounded-xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink-muted">
            Submissions Received
          </span>
          <div className="w-9 h-9 rounded-lg bg-status-bg-approved text-status-approved flex items-center justify-center">
            <Video className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2 flex-wrap">
          <span className="text-3xl font-mono tabular-nums font-bold text-ink">
            <CountUpNumber value={summary.totalSubmissions} />
          </span>
          <span className="text-xs font-mono tabular-nums font-medium text-status-approved">
            <CountUpNumber value={submissionRate} suffix="%" /> cohort yield
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          <span className="font-mono tabular-nums font-semibold text-ink-secondary">
            <CountUpNumber value={summary.totalRated} />
          </span>{' '}
          submissions evaluated by faculty
        </p>
      </BentoCard>

      {/* Events & Registrations */}
      <BentoCard className="p-5 rounded-xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink-muted">
            Event Participation
          </span>
          <div className="w-9 h-9 rounded-lg bg-status-bg-review text-status-review flex items-center justify-center">
            <Calendar className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2 flex-wrap">
          <span className="text-3xl font-mono tabular-nums font-bold text-ink">
            <CountUpNumber value={summary.totalRegistrations} />
          </span>
          <span className="text-xs font-mono tabular-nums font-medium text-status-review">
            across <CountUpNumber value={summary.totalEvents} /> events
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          <span className="font-mono tabular-nums font-semibold text-ink-secondary">
            <CountUpNumber value={summary.totalVotes} />
          </span>{' '}
          student votes logged in democracy campaigns
        </p>
      </BentoCard>

      {/* Portfolio Assets & Moderation */}
      <BentoCard className="p-5 rounded-xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink-muted">
            Portfolio Assets
          </span>
          <div className="w-9 h-9 rounded-lg bg-status-bg-pending text-status-pending flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2 flex-wrap">
          <span className="text-3xl font-mono tabular-nums font-bold text-ink">
            <CountUpNumber value={totalPortfolioAssets} />
          </span>
          {summary.pendingModeration > 0 ? (
            <span className="px-2 py-0.5 text-xs font-mono tabular-nums font-bold bg-status-bg-pending text-status-pending rounded-full">
              <CountUpNumber value={summary.pendingModeration} /> pending
            </span>
          ) : (
            <span className="text-xs font-mono tabular-nums font-medium text-status-approved">
              100% verified
            </span>
          )}
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          <span className="font-mono tabular-nums font-semibold text-ink-secondary">
            <CountUpNumber value={summary.totalResumes} />
          </span>{' '}
          resumes indexed in storage
        </p>
      </BentoCard>
    </div>
  );
};
