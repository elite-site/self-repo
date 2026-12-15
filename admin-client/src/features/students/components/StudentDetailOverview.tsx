import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { BentoCard, CountUpNumber } from '@/shared/motion';

interface MediaStatusRecord {
  status: string;
}

interface StudentDetailOverviewProps {
  pendingChanges: { type: string; title: string; note?: string }[];
  projectsCount: number;
  achievementsCount: number;
  certificatesCount: number;
  introVideo: MediaStatusRecord | null;
  resume: MediaStatusRecord | null;
}

export const StudentDetailOverview: React.FC<StudentDetailOverviewProps> = ({
  pendingChanges,
  projectsCount,
  achievementsCount,
  certificatesCount,
  introVideo,
  resume,
}) => {
  const numericStats = [
    { label: 'Projects', count: projectsCount },
    { label: 'Achievements', count: achievementsCount },
    { label: 'Certificates', count: certificatesCount },
  ];

  const statusStats = [
    {
      label: 'Intro Video',
      value: introVideo ? introVideo.status.replace(/_/g, ' ') : 'Not uploaded',
    },
    {
      label: 'Resume',
      value: resume ? resume.status.replace(/_/g, ' ') : 'Not uploaded',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Pending Revisions Banner */}
      {pendingChanges.length > 0 && (
        <div className="p-4 bg-status-bg-changes/80 border border-edge rounded-xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-status-changes shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-ink">
              {pendingChanges.length} Revision Request{pendingChanges.length > 1 ? 's' : ''} Pending on Student
            </p>
            <div className="space-y-1 pt-1">
              {pendingChanges.map((item, i) => (
                <div key={i} className="text-ink">
                  • <strong>{item.type} ({item.title}):</strong> {item.note || 'Awaiting revised submission'}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* At a glance */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {numericStats.map((stat) => (
          <BentoCard key={stat.label} className="rounded-xl p-4">
            <p className="text-xs font-bold text-ink-muted">{stat.label}</p>
            <p className="text-2xl font-mono font-bold text-ink mt-1 tabular-nums">
              <CountUpNumber value={stat.count} />
            </p>
          </BentoCard>
        ))}

        {statusStats.map((stat) => (
          <BentoCard key={stat.label} className="rounded-xl p-4">
            <p className="text-xs font-bold text-ink-muted">{stat.label}</p>
            <p className="text-sm font-semibold text-ink mt-2 capitalize">{stat.value}</p>
          </BentoCard>
        ))}
      </div>
    </div>
  );
};
