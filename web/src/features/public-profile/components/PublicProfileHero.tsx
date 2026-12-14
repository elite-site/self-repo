import React from 'react';
import { Mail, FileText, Github, Linkedin, Globe } from 'lucide-react';
import { LeetCodeIcon, CodeChefIcon, HackerRankIcon, CodeforcesIcon } from '@/shared/ui/PlatformIcons';
import { safeUrl } from '@/shared/utils/safeUrl';
import { resolveMediaUrl } from '@/shared/api';
import { getPhotoStyle } from '@/shared/utils/photoStyle';
import { PublicStudent, PublicProfileFields } from '../types';

interface PublicProfileHeroProps {
  student: PublicStudent;
  firstName: string;
  restOfName: string;
  name: string;
  initials: string;
  bio: string;
  profile: PublicProfileFields;
  hasResume: boolean;
  resumeDownloadHref: string | null;
  photo: string | null | undefined;
  imageError: boolean;
  setImageError: (err: boolean) => void;
  department: string;
  projectsCount?: number;
  skillsCount?: number;
}

function taglineOf(bio: string): string {
  const firstLine = bio.split('\n')[0] ?? '';
  const sentence = firstLine.match(/^.*?[.!?](\s|$)/)?.[0]?.trim();
  const candidate = sentence || firstLine.trim();
  return candidate.length > 180 ? `${candidate.slice(0, 177).trimEnd()}…` : candidate;
}

export const PublicProfileHero: React.FC<PublicProfileHeroProps> = ({
  student,
  firstName,
  restOfName,
  name,
  initials,
  bio,
  profile,
  hasResume,
  resumeDownloadHref,
  photo,
  imageError,
  setImageError,
  department,
  projectsCount = 0,
  skillsCount = 0,
}) => {
  return (
    <section id="home" className="scroll-mt-24 pt-6 sm:pt-12 lg:pt-14 print:pt-4">
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Content */}
        <div className="order-2 text-center lg:order-1 lg:col-span-5 lg:text-left">
          <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-ink pb-1 sm:text-5xl">
            {firstName}
            {restOfName ? (
              <>
                {' '}
                <span className="italic font-bold text-ink-brand pr-1">
                  {restOfName}
                </span>
              </>
            ) : null}
          </h1>

          <p className="mt-2.5 text-base font-medium text-ink-secondary sm:text-lg">
            {department} Student
          </p>

          {bio ? (
            <p className="mx-auto mt-3 max-w-[65ch] text-body-md leading-relaxed text-ink-secondary lg:mx-0">
              {taglineOf(bio)}
            </p>
          ) : null}

          {/* Action Buttons */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <a
              href="#contact"
              className="btn btn-primary min-h-[44px] rounded-xl px-5 py-2.5 text-sm shadow-brand"
            >
              <Mail size={15} aria-hidden="true" />
              <span>Contact Me</span>
            </a>

            {hasResume && resumeDownloadHref && (
              <a
                href={resumeDownloadHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary min-h-[44px] rounded-xl px-4 py-2.5 text-sm"
              >
                <FileText size={15} aria-hidden="true" />
                <span>Download Resume</span>
              </a>
            )}
          </div>

          {/* Social Links Row */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
            {safeUrl(profile.githubUrl) && (
              <a
                href={safeUrl(profile.githubUrl)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                title="GitHub"
                aria-label="GitHub profile"
              >
                <Github size={16} aria-hidden="true" />
              </a>
            )}
            {safeUrl(profile.linkedinUrl) && (
              <a
                href={safeUrl(profile.linkedinUrl)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                title="LinkedIn"
                aria-label="LinkedIn profile"
              >
                <Linkedin size={16} aria-hidden="true" />
              </a>
            )}
            {safeUrl(profile.leetcodeUrl) && (
              <a
                href={safeUrl(profile.leetcodeUrl)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                title="LeetCode"
                aria-label="LeetCode profile"
              >
                <LeetCodeIcon className="size-4 text-ink-secondary" />
              </a>
            )}
            {safeUrl(profile.codechefUrl) && (
              <a
                href={safeUrl(profile.codechefUrl)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                title="CodeChef"
                aria-label="CodeChef profile"
              >
                <CodeChefIcon className="size-4 text-ink-secondary" />
              </a>
            )}
            {safeUrl(profile.hackerrankUrl) && (
              <a
                href={safeUrl(profile.hackerrankUrl)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                title="HackerRank"
                aria-label="HackerRank profile"
              >
                <HackerRankIcon className="size-4 text-ink-secondary" />
              </a>
            )}
            {safeUrl(profile.codeforcesUrl) && (
              <a
                href={safeUrl(profile.codeforcesUrl)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                title="Codeforces"
                aria-label="Codeforces profile"
              >
                <CodeforcesIcon className="size-4 text-ink-secondary" />
              </a>
            )}
            {safeUrl(profile.portfolioUrl) && (
              <a
                href={safeUrl(profile.portfolioUrl)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                title="Personal Website"
                aria-label="Personal website"
              >
                <Globe size={16} aria-hidden="true" />
              </a>
            )}
            {student.email && safeUrl(`mailto:${student.email}`) && (
              <a
                href={safeUrl(`mailto:${student.email}`)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                title="Email"
                aria-label={`Email ${name}`}
              >
                <Mail size={16} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {/* Center Profile Portrait with Concentric Proof Ring */}
        <div className="order-1 flex flex-col items-center justify-center lg:order-2 lg:col-span-4">
          <div className="relative flex items-center justify-center p-4">
            <svg
              viewBox="0 0 240 240"
              className="pointer-events-none absolute inset-0 h-full w-full print:hidden"
              aria-hidden="true"
            >
              <circle
                cx="120"
                cy="120"
                r="116"
                fill="none"
                stroke="var(--border)"
                strokeWidth="1"
                strokeDasharray="4 5"
              />
              <circle
                cx="120"
                cy="120"
                r="104"
                fill="none"
                stroke="var(--brand)"
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
              <circle cx="195" cy="48" r="3.5" fill="var(--brand)" />
            </svg>

            <div className="relative rounded-full bg-brand p-1 shadow-lg">
              <div className="relative size-36 overflow-hidden rounded-full border-4 border-surface-canvas bg-surface-canvas sm:size-44 lg:size-48">
                {photo && !imageError ? (
                  <img
                    src={resolveMediaUrl(photo)}
                    alt={`${name}'s profile photo`}
                    style={getPhotoStyle(profile)}
                    onError={() => setImageError(true)}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center bg-surface font-display text-3xl font-bold text-ink-muted">
                    {initials}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-edge bg-surface px-3 py-1 text-xs font-semibold text-ink-secondary">
            <span
              className={`size-2 rounded-full ${
                student.status === 'GRADUATED' ? 'bg-ink-muted' : 'bg-status-approved'
              }`}
              aria-hidden="true"
            />
            <span>{student.status === 'GRADUATED' ? 'Alumni' : 'Active Student'}</span>
          </div>
        </div>

        {/* Right Telemetry Card */}
        <div className="order-3 lg:col-span-3">
          <div className="space-y-3.5 rounded-2xl border border-edge bg-surface p-5 shadow-xs print:border-edge">
            <div className="flex items-center justify-between border-b border-edge pb-2.5">
              <span className="font-mono text-xs font-semibold text-ink-muted">ROLL ID</span>
              <span className="font-mono text-xs font-bold tabular-nums text-ink">
                {student.rollNo}
              </span>
            </div>

            <div>
              <span className="font-mono text-[11px] font-semibold text-ink-muted">
                ACADEMIC YEAR
              </span>
              <p className="mt-0.5 text-sm font-bold text-ink">
                Year <span className="font-mono tabular-nums">{student.year || 1}</span> (Section {student.section || 'A'})
              </p>
            </div>

            <div>
              <span className="font-mono text-[11px] font-semibold text-ink-muted">
                DEPARTMENT
              </span>
              <p className="mt-0.5 text-sm font-bold text-ink">{department}</p>
            </div>

            <div>
              <span className="font-mono text-[11px] font-semibold text-ink-muted">
                INSTITUTION
              </span>
              <p className="mt-0.5 text-xs font-medium leading-snug text-ink-secondary">
                SASI Institute of Technology &amp; Engineering
              </p>
            </div>

            {(projectsCount > 0 || skillsCount > 0 || hasResume) && (
              <div className="flex items-center justify-between border-t border-edge pt-3 font-mono text-[11px] tabular-nums text-ink-muted">
                <span>{projectsCount} projects</span>
                <span>{skillsCount} skills</span>
                {hasResume && <span className="text-ink-brand font-semibold">Resume</span>}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
