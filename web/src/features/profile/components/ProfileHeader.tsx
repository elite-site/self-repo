import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Edit3, ExternalLink, GraduationCap, Github, Linkedin, Globe } from 'lucide-react';
import { resolveMediaUrl } from '@/shared/api';
import { getPhotoStyle } from '@/shared/utils/photoStyle';
import { safeUrl } from '@/shared/utils/safeUrl';
import { StudentProfile } from '../types';
import { LeetCodeIcon, CodeChefIcon, HackerRankIcon, CodeforcesIcon } from '@/shared/ui/PlatformIcons';
import { BentoCard, KineticHeading } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, selectVariantsByName } from '@/shared/lib/motion';

interface ProfileHeaderProps {
  profile: StudentProfile;
  onRequestCorrection: () => void;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({ profile: p, onRequestCorrection }) => {
  const shouldReduce = useReducedMotion();
  const staggerContainer = selectVariantsByName(shouldReduce, 'staggerFastContainer');
  const chipVariants = selectVariantsByName(shouldReduce, 'chip');

  const photoUrl = p.photoUrl ? resolveMediaUrl(p.photoUrl) : null;
  const initials = (p.name || 'Student')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <BentoCard
      spotlight
      layoutId={shouldReduce ? undefined : 'profile-hero-card'}
      className="h-full space-y-6 p-6 sm:p-8"
    >
      <div className="flex flex-col justify-between gap-6 border-b border-edge pb-6 sm:flex-row sm:items-start">
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-edge bg-brand font-heading text-headline-lg font-bold text-on-primary shadow-md">
            <span>{initials || 'IT'}</span>
            {photoUrl && (
              <img
                src={photoUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                style={getPhotoStyle(p)}
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <KineticHeading
              as="h1"
              indexLabel="03"
              kicker="Student Identity"
              className="text-headline-md sm:text-headline-lg"
            >
              {p.name}
            </KineticHeading>
            <p className="font-mono text-body-sm tabular-nums text-ink-muted">{p.rollNo}</p>
            <p className="text-body-sm text-ink-secondary">
              Year {p.year} · Section {p.section} · {p.branch || 'Information Technology'}
            </p>
            {p.email && <p className="text-label-sm text-ink-muted">{p.email}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-end">
          <Link
            to={`/students/${encodeURIComponent(p.rollNo)}`}
            viewTransition
            className="btn btn-secondary inline-flex min-h-[44px] items-center gap-1.5"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span>Public Profile</span>
          </Link>
          <Link
            to="/profile/edit"
            viewTransition
            className="btn btn-primary inline-flex min-h-[44px] items-center gap-1.5"
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            <span>Edit Profile</span>
          </Link>
        </div>
      </div>

      {p.skills && p.skills.length > 0 && (
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="flex flex-wrap items-center gap-2"
          aria-label="Verified skills"
        >
          {p.skills.map((skill) => (
            <motion.span
              key={skill}
              variants={chipVariants}
              whileHover={shouldReduce ? undefined : { scale: 1.05, y: -1 }}
              transition={shouldReduce ? undefined : MOTION_SPRINGS.tab}
              className="inline-flex items-center rounded-full border border-edge bg-surface-sunken px-3 py-1 font-ui text-label-xs font-semibold text-ink transition-colors hover:border-brand-ring"
            >
              {skill}
            </motion.span>
          ))}
        </motion.div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div className="flex flex-wrap items-center gap-4 text-ink-secondary">
          {safeUrl(p.githubUrl, { allowRelative: false, allowMailto: false }) && (
            <a
              href={safeUrl(p.githubUrl, { allowRelative: false, allowMailto: false })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-medium transition-colors hover:text-ink"
            >
              <Github className="h-4 w-4" aria-hidden="true" /> GitHub
            </a>
          )}
          {safeUrl(p.linkedinUrl, { allowRelative: false, allowMailto: false }) && (
            <a
              href={safeUrl(p.linkedinUrl, { allowRelative: false, allowMailto: false })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-medium transition-colors hover:text-ink"
            >
              <Linkedin className="h-4 w-4 text-brand" aria-hidden="true" /> LinkedIn
            </a>
          )}
          {safeUrl(p.leetcodeUrl, { allowRelative: false, allowMailto: false }) && (
            <a
              href={safeUrl(p.leetcodeUrl, { allowRelative: false, allowMailto: false })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-medium transition-colors hover:text-ink"
            >
              <LeetCodeIcon className="h-4 w-4" /> LeetCode
            </a>
          )}
          {safeUrl(p.codechefUrl, { allowRelative: false, allowMailto: false }) && (
            <a
              href={safeUrl(p.codechefUrl, { allowRelative: false, allowMailto: false })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-medium transition-colors hover:text-ink"
            >
              <CodeChefIcon className="h-4 w-4" /> CodeChef
            </a>
          )}
          {safeUrl(p.hackerrankUrl, { allowRelative: false, allowMailto: false }) && (
            <a
              href={safeUrl(p.hackerrankUrl, { allowRelative: false, allowMailto: false })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-medium transition-colors hover:text-ink"
            >
              <HackerRankIcon className="h-4 w-4" /> HackerRank
            </a>
          )}
          {safeUrl(p.codeforcesUrl, { allowRelative: false, allowMailto: false }) && (
            <a
              href={safeUrl(p.codeforcesUrl, { allowRelative: false, allowMailto: false })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-medium transition-colors hover:text-ink"
            >
              <CodeforcesIcon className="h-4 w-4" /> Codeforces
            </a>
          )}
          {safeUrl(p.portfolioUrl, { allowRelative: false, allowMailto: false }) && (
            <a
              href={safeUrl(p.portfolioUrl, { allowRelative: false, allowMailto: false })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-medium transition-colors hover:text-ink"
            >
              <Globe className="h-4 w-4" aria-hidden="true" /> Personal Website
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={onRequestCorrection}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 text-label-sm font-semibold text-ink-brand hover:underline"
        >
          <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" /> Request Correction
        </button>
      </div>
    </BentoCard>
  );
};
