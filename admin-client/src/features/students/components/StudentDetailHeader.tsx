import React from 'react';
import { Github, Linkedin, Globe, RefreshCw, ExternalLink, ArrowLeft } from 'lucide-react';
import { LeetCodeIcon, CodeChefIcon, HackerRankIcon, CodeforcesIcon } from '@/shared/ui/PlatformIcons';
import { BentoCard, KineticHeading } from '@/shared/motion';
import { safeUrl } from '@/shared/utils/safeUrl';

interface StudentSkillItem {
  id?: string;
  name?: string;
  skill?: {
    id?: string;
    name?: string;
  };
}

interface StudentProfileSummary {
  photoUrl?: string | null;
  biography?: string | null;
  skills?: StudentSkillItem[];
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  leetcodeUrl?: string | null;
  codechefUrl?: string | null;
  hackerrankUrl?: string | null;
  codeforcesUrl?: string | null;
  portfolioUrl?: string | null;
}

export interface StudentDetailRecord {
  id?: string;
  rollNo: string;
  name: string;
  year: number;
  section: string;
  branch?: string | null;
  status?: string | null;
  email?: string | null;
  profile?: StudentProfileSummary | null;
}

interface StudentDetailHeaderProps {
  student: StudentDetailRecord;
  onBack?: () => void;
  onRefresh: () => void;
}

export const StudentDetailHeader: React.FC<StudentDetailHeaderProps> = ({
  student,
  onBack,
  onRefresh,
}) => {
  const profile = student.profile ?? {};
  const skillsList = profile.skills ?? [];
  const transitionKey = student.id || student.rollNo;

  return (
    <>
      {/* Top Navigation & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-edge">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="btn btn-secondary min-h-[44px] px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Roster</span>
            </button>
          )}
          <span className="text-xs text-ink-muted">/</span>
          <span className="text-xs font-mono tabular-nums font-bold text-ink-brand uppercase">{student.rollNo}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="btn btn-secondary min-h-[44px] px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            title="Refresh student data"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <a
            href={`/students/${student.rollNo}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary min-h-[44px] px-4 inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          >
            <span>Public Profile</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Student Profile Header Card */}
      <BentoCard hoverLift={false} className="p-6 rounded-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div
            className="flex items-center gap-4 min-w-0"
            style={{ viewTransitionName: `student-identity-${transitionKey}` } as React.CSSProperties}
          >
            <div className="relative w-16 h-16 rounded-xl bg-brand-soft text-brand-soft-text flex items-center justify-center text-2xl font-display font-bold border border-brand/25 overflow-hidden shrink-0">
              <span>{student.name?.charAt(0) || 'S'}</span>
              {profile.photoUrl && (
                <img
                  src={profile.photoUrl}
                  alt={student.name}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <KineticHeading as="h1" className="min-w-0">
                  {student.name}
                </KineticHeading>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-surface-sunken text-ink-secondary border border-edge">
                  {student.status || 'ACTIVE'}
                </span>
              </div>
              <p className="text-xs font-mono tabular-nums text-ink-muted mt-1">
                Roll No: <span className="font-bold text-ink">{student.rollNo}</span> · Year{' '}
                {student.year} Section {student.section} · {student.branch || 'IT'}
              </p>
              {student.email && (
                <p className="text-xs text-ink-muted mt-0.5">{student.email}</p>
              )}
            </div>
          </div>

          {/* Social / Portfolio Links */}
          <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
            {safeUrl(profile.githubUrl) && (
              <a
                href={safeUrl(profile.githubUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-xl border border-edge hover:bg-surface-sunken text-xs font-semibold text-ink-secondary"
              >
                <Github className="w-3.5 h-3.5" /> GitHub
              </a>
            )}
            {safeUrl(profile.linkedinUrl) && (
              <a
                href={safeUrl(profile.linkedinUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-xl border border-edge hover:bg-surface-sunken text-xs font-semibold text-ink-secondary"
              >
                <Linkedin className="w-3.5 h-3.5 text-status-approved" /> LinkedIn
              </a>
            )}
            {safeUrl(profile.leetcodeUrl) && (
              <a
                href={safeUrl(profile.leetcodeUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-xl border border-edge hover:bg-surface-sunken text-xs font-semibold text-warning"
              >
                <LeetCodeIcon className="w-3.5 h-3.5" /> LeetCode
              </a>
            )}
            {safeUrl(profile.codechefUrl) && (
              <a
                href={safeUrl(profile.codechefUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-xl border border-edge hover:bg-surface-sunken text-xs font-semibold text-ink-secondary"
              >
                <CodeChefIcon className="w-3.5 h-3.5" /> CodeChef
              </a>
            )}
            {safeUrl(profile.hackerrankUrl) && (
              <a
                href={safeUrl(profile.hackerrankUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-xl border border-edge hover:bg-surface-sunken text-xs font-semibold text-ink-secondary"
              >
                <HackerRankIcon className="w-3.5 h-3.5 text-status-approved" /> HackerRank
              </a>
            )}
            {safeUrl(profile.codeforcesUrl) && (
              <a
                href={safeUrl(profile.codeforcesUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-xl border border-edge hover:bg-surface-sunken text-xs font-semibold text-ink-secondary"
              >
                <CodeforcesIcon className="w-3.5 h-3.5 text-brand" /> Codeforces
              </a>
            )}
            {safeUrl(profile.portfolioUrl) && (
              <a
                href={safeUrl(profile.portfolioUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-xl border border-edge hover:bg-surface-sunken text-xs font-semibold text-ink-secondary"
              >
                <Globe className="w-3.5 h-3.5 text-status-approved" /> Website
              </a>
            )}
          </div>
        </div>

        {/* Bio & Skills */}
        {(profile.biography || skillsList.length > 0) && (
          <div className="mt-5 pt-5 border-t border-edge grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <h4 className="text-xs font-bold text-ink-muted mb-1">Biography</h4>
              <p className="text-xs text-ink-secondary leading-relaxed">
                {profile.biography || 'No biography written yet.'}
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold text-ink-muted mb-1.5">
                Skills ({skillsList.length})
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {skillsList.map((s, idx) => (
                  <span
                    key={s.id || s.skill?.id || `${s.name || s.skill?.name || 'skill'}-${idx}`}
                    className="px-2 py-0.5 rounded-md text-xs font-bold bg-surface-sunken text-ink-secondary"
                  >
                    {s.skill?.name || s.name}
                  </span>
                ))}
                {skillsList.length === 0 && (
                  <span className="text-xs text-ink-muted italic">No skills added</span>
                )}
              </div>
            </div>
          </div>
        )}
      </BentoCard>
    </>
  );
};
