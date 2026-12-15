import React from 'react';
import { Activity, FolderGit2, Award, CheckCircle, FileText, Calendar, Vote } from 'lucide-react';
import { AnalyticsResponse } from '../types';
import { BentoCard, CountUpNumber } from '@/shared/motion';

interface EngagementIndexCardProps {
  summary: AnalyticsResponse['summary'];
}

export const EngagementIndexCard: React.FC<EngagementIndexCardProps> = ({ summary }) => {
  const tiles = [
    { label: 'Projects', value: summary.totalProjects, icon: FolderGit2, iconClass: 'text-ink-brand' },
    { label: 'Achievements', value: summary.totalAchievements, icon: Award, iconClass: 'text-status-pending' },
    { label: 'Certificates', value: summary.totalCertificates, icon: CheckCircle, iconClass: 'text-status-approved' },
    { label: 'Resumes', value: summary.totalResumes, icon: FileText, iconClass: 'text-status-approved' },
    { label: 'Events Hosted', value: summary.totalEvents, icon: Calendar, iconClass: 'text-status-review' },
    { label: 'Votes Polled', value: summary.totalVotes, icon: Vote, iconClass: 'text-status-rejected' },
  ];

  return (
    <BentoCard hoverLift={false} className="rounded-xl p-6">
      <h2 className="text-base font-bold text-ink flex items-center gap-2 mb-4">
        <Activity className="w-4 h-4 text-status-approved" />
        Cross-Module Asset &amp; Engagement Index
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <div
              key={tile.label}
              className="p-4 rounded-xl bg-surface-sunken border border-edge text-center transition-colors hover:border-edge-strong"
            >
              <Icon className={`w-5 h-5 mx-auto mb-2 ${tile.iconClass}`} aria-hidden="true" />
              <div className="text-xl font-mono tabular-nums font-bold text-ink">
                <CountUpNumber value={tile.value} />
              </div>
              <div className="text-xs text-ink-muted mt-0.5">{tile.label}</div>
            </div>
          );
        })}
      </div>
    </BentoCard>
  );
};
