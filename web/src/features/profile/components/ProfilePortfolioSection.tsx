import React from 'react';
import { Link } from 'react-router-dom';
import { FolderGit2, Award, Video, ChevronRight } from 'lucide-react';
import { Project, Certificate, Achievement, StudentIntroVideo } from '@/shared/types';
import { BentoCard, CountUpNumber } from '@/shared/motion';

interface ProfilePortfolioSectionProps {
  projects: Project[];
  certificates: Certificate[];
  achievements: Achievement[];
  video: StudentIntroVideo | null;
  resume?: { exists?: boolean; status?: string | null } | null;
}

export const ProfilePortfolioSection: React.FC<ProfilePortfolioSectionProps> = ({
  projects,
  certificates,
  achievements,
  video,
}) => {
  return (
    <BentoCard spotlight className="space-y-6 p-6 sm:p-8">
      <div className="flex items-center justify-between border-b border-edge pb-4">
        <h2 className="font-heading text-body-md font-bold text-ink">Portfolio & Verification Summary</h2>
        <Link
          to="/portfolio"
          className="inline-flex min-h-[44px] items-center gap-1 text-label-sm font-semibold text-ink-brand hover:underline"
        >
          <span>Manage Portfolio</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Link
          to="/portfolio/projects"
          className="group min-h-[44px] rounded-xl border border-edge bg-surface-sunken p-4 text-left transition-colors hover:border-brand"
        >
          <FolderGit2 className="mb-2 h-6 w-6 text-brand transition-transform group-hover:scale-110" aria-hidden="true" />
          <div className="font-heading text-xl font-bold text-ink">
            <CountUpNumber value={projects.length} />
          </div>
          <div className="text-label-xs text-ink-muted">Projects</div>
        </Link>

        <Link
          to="/portfolio/certificates"
          className="group min-h-[44px] rounded-xl border border-edge bg-surface-sunken p-4 text-left transition-colors hover:border-brand"
        >
          <Award className="mb-2 h-6 w-6 text-status-review transition-transform group-hover:scale-110" aria-hidden="true" />
          <div className="font-heading text-xl font-bold text-ink">
            <CountUpNumber value={certificates.length} />
          </div>
          <div className="text-label-xs text-ink-muted">Certificates</div>
        </Link>

        <Link
          to="/portfolio/achievements"
          className="group min-h-[44px] rounded-xl border border-edge bg-surface-sunken p-4 text-left transition-colors hover:border-brand"
        >
          <Award className="mb-2 h-6 w-6 text-status-approved transition-transform group-hover:scale-110" aria-hidden="true" />
          <div className="font-heading text-xl font-bold text-ink">
            <CountUpNumber value={achievements.length} />
          </div>
          <div className="text-label-xs text-ink-muted">Achievements</div>
        </Link>

        <Link
          to="/intro-video"
          className="group min-h-[44px] rounded-xl border border-edge bg-surface-sunken p-4 text-left transition-colors hover:border-brand"
        >
          <Video className="mb-2 h-6 w-6 text-status-changes transition-transform group-hover:scale-110" aria-hidden="true" />
          <div className="truncate font-heading text-body-sm font-bold text-ink">
            {(() => {
              switch (video?.status?.toUpperCase()) {
                case 'APPROVED':
                  return 'Approved';
                case 'PENDING':
                case 'PENDING_REVIEW':
                case 'SUBMITTED':
                  return 'Under Review';
                case 'CHANGES_REQUESTED':
                  return 'Changes Requested';
                case 'REJECTED':
                  return 'Rejected';
                case 'DRAFT':
                  return 'Draft';
                default:
                  return video?.status || 'Not Uploaded';
              }
            })()}
          </div>
          <div className="text-label-xs text-ink-muted">Intro Video</div>
        </Link>
      </div>
    </BentoCard>
  );
};
