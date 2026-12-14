import React, { useEffect, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  type MotionStyle,
} from 'framer-motion';
import {
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  Globe,
  Sparkles,
  Star,
  Video,
} from 'lucide-react';
import { resolveMediaUrl } from '@/shared/api/client';
import { useCountUp } from '@/shared/hooks/useCountUp';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import {
  MOTION_SPRINGS,
  selectVariantsByName,
} from '@/shared/lib/motion';
import { Avatar } from '@/shared/ui/Avatar';
import type { LiveCardDraftState, OnboardingData } from '../../types';

export interface LiveProfileCardProps {
  student: OnboardingData['student'];
  integrations: OnboardingData['integrations'];
  assets: OnboardingData['assets'];
  draft: LiveCardDraftState;
  pulseKey?: number;
  photoPreviewUrl?: string | null;
  isSyncingGithub?: boolean;
  layoutPrefix?: string;
  disableViewTransition?: boolean;
  className?: string;
}

const TILT_SPRING = { stiffness: 200, damping: 24, mass: 0.5 } as const;
const MAX_VISIBLE_SKILLS = 8;

const LINK_LABELS: Array<{ key: keyof LiveCardDraftState['links']; label: string }> = [
  { key: 'githubUrl', label: 'GitHub' },
  { key: 'linkedinUrl', label: 'LinkedIn' },
  { key: 'codechefUrl', label: 'CodeChef' },
  { key: 'leetcodeUrl', label: 'LeetCode' },
  { key: 'portfolioUrl', label: 'Portfolio' },
];

export const LiveProfileCard: React.FC<LiveProfileCardProps> = ({
  student,
  integrations,
  assets,
  draft,
  pulseKey = 0,
  photoPreviewUrl,
  isSyncingGithub = false,
  layoutPrefix = 'desktop',
  disableViewTransition = false,
  className,
}) => {
  const shouldReduce = useReducedMotion();
  const animatedPct = useCountUp(draft.readinessPct);
  const [shimmerActive, setShimmerActive] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawGlareX = useMotionValue(50);
  const rawGlareY = useMotionValue(35);
  const rotateX = useSpring(rawRotateX, TILT_SPRING);
  const rotateY = useSpring(rawRotateY, TILT_SPRING);
  const glareX = useSpring(rawGlareX, TILT_SPRING);
  const glareY = useSpring(rawGlareY, TILT_SPRING);
  const glareBackground = useMotionTemplate`radial-gradient(260px circle at ${glareX}% ${glareY}%, rgba(225, 29, 72, 0.08), transparent 72%)`;

  useEffect(() => {
    if (pulseKey <= 0 || shouldReduce) return;
    setShimmerActive(true);
    const timer = setTimeout(() => setShimmerActive(false), 1100);
    return () => clearTimeout(timer);
  }, [pulseKey, shouldReduce]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduce) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rawRotateY.set(px * 6); // +/-3deg
    rawRotateX.set(-py * 6); // +/-3deg
    rawGlareX.set((px + 0.5) * 100);
    rawGlareY.set((py + 0.5) * 100);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawGlareX.set(50);
    rawGlareY.set(35);
  };

  const photoSrc = photoPreviewUrl
    ? photoPreviewUrl
    : student.photoUrl
      ? resolveMediaUrl(student.photoUrl)
      : undefined;

  const visibleSkills = draft.mergedSkills.slice(0, MAX_VISIBLE_SKILLS);
  const overflowSkillCount = Math.max(0, draft.mergedSkills.length - MAX_VISIBLE_SKILLS);

  const allRepos = integrations.repos ?? [];
  const featuredRepos =
    draft.featuredRepoIds.length > 0
      ? allRepos.filter((r) => draft.featuredRepoIds.includes(r.id))
      : allRepos.slice(0, 3);
  const displayRepos = featuredRepos.slice(0, 3);

  const activeLinkBadges = LINK_LABELS.filter(
    ({ key }) => Boolean(draft.links[key]?.trim()),
  );

  const tiltStyle: MotionStyle = shouldReduce
    ? disableViewTransition
      ? {}
      : { viewTransitionName: 'student-intro-card' }
    : {
        ...(disableViewTransition ? {} : { viewTransitionName: 'student-intro-card' }),
        rotateX,
        rotateY,
        transformPerspective: 1000,
      };

  const staggerContainer = selectVariantsByName(shouldReduce, 'staggerFastContainer');
  const staggerItem = selectVariantsByName(shouldReduce, 'staggerFastItem');

  return (
    <motion.section
      aria-label="Live Public Profile Card Preview"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={tiltStyle}
      className={cn(
        'relative overflow-hidden rounded-2xl border bg-surface p-4 shadow-card sm:p-5',
        shimmerActive ? 'border-brand ring-2 ring-brand-ring' : 'border-edge',
        shouldReduce ? '' : 'transition-colors duration-moderate',
        className,
      )}
    >
      {/* Top-edge animated readiness hairline */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-surface-sunken" aria-hidden="true">
        <motion.div
          className="h-full w-full origin-left bg-brand"
          initial={false}
          animate={{ scaleX: Math.max(0, Math.min(1, draft.readinessPct / 100)) }}
          transition={shouldReduce ? { duration: 0 } : { duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>

      {/* Cursor-reactive subtle ELITE-red specular glare */}
      {!shouldReduce && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: glareBackground }}
        />
      )}

      {/* Scoped ELITE-red shimmer overlay on sync/apply */}
      {shimmerActive && !shouldReduce && (
        <motion.div
          aria-hidden="true"
          initial={{ x: '-100%', opacity: 0.5 }}
          animate={{ x: '120%', opacity: 0 }}
          transition={{ duration: 0.95, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(225, 29, 72, 0.16) 50%, transparent 100%)',
          }}
        />
      )}

      {/* Header Pill Bar */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-edge pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-ui text-xs font-bold uppercase tracking-wider text-ink-muted">
            <Sparkles className="size-3.5 text-ink-brand" aria-hidden="true" />
            <span>Live Public Card</span>
          </span>

          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-ui text-xs font-semibold',
              draft.isPublic
                ? 'bg-status-bg-approved text-status-approved'
                : 'bg-surface-sunken text-ink-muted',
            )}
          >
            {draft.isPublic ? (
              <>
                <Eye className="size-3" aria-hidden="true" />
                <span>Public</span>
              </>
            ) : (
              <>
                <EyeOff className="size-3" aria-hidden="true" />
                <span>Private Draft</span>
              </>
            )}
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 font-ui text-xs font-bold tabular-nums text-ink-brand">
          <span>{animatedPct}%</span>
          <span>Ready</span>
        </span>
      </div>

      {/* 2x3 Bento Showcase Grid */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 gap-3 md:grid-cols-6"
      >
        {/* Tile 1: Avatar & Identity */}
        <motion.div
          variants={staggerItem}
          className="flex items-center gap-3 rounded-xl border border-edge bg-surface-sunken/60 p-3 md:col-span-2 md:flex-col md:items-start md:justify-center"
        >
          <Avatar
            name={student.name || student.firstName}
            src={photoSrc}
            size="lg"
            className="ring-2 ring-brand-ring/40"
          />
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-bold text-ink">
              {student.name || student.firstName || 'ELITE Student'}
            </p>
            <p className="mt-0.5 truncate font-ui text-xs font-medium text-ink-secondary">
              Y{student.year} · {student.branch || 'Engineering'}
            </p>
            {student.rollNo && (
              <p className="mt-0.5 truncate font-mono text-xs text-ink-muted">
                {student.rollNo}
              </p>
            )}
          </div>
        </motion.div>

        {/* Tile 2: Bio / Tagline */}
        <motion.div
          variants={staggerItem}
          className="flex flex-col justify-between rounded-xl border border-edge bg-surface-sunken/60 p-3 md:col-span-4"
        >
          <span className="font-ui text-xs font-semibold uppercase tracking-wider text-ink-muted">
            About
          </span>
          {draft.hasBio ? (
            <p className="mt-1.5 line-clamp-3 font-body text-xs leading-relaxed text-ink sm:text-sm">
              {draft.biography}
            </p>
          ) : (
            <p className="mt-1.5 font-body text-xs italic leading-relaxed text-ink-muted">
              Your headline &amp; bio will appear here—drop a resume or choose a 1-click starter in Act 4.
            </p>
          )}
        </motion.div>

        {/* Tile 3: Skills Cluster */}
        <motion.div
          variants={staggerItem}
          className="flex flex-col justify-between rounded-xl border border-edge bg-surface-sunken/60 p-3 md:col-span-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-ui text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Skills Cluster
            </span>
            <span className="font-ui text-xs font-semibold tabular-nums text-ink-secondary">
              {draft.mergedSkills.length}
            </span>
          </div>

          {visibleSkills.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <AnimatePresence initial={false}>
                {visibleSkills.map((skill) => {
                  const isGithub = skill.source === 'GITHUB';
                  const isResume = skill.source === 'RESUME';

                  return (
                    <motion.span
                      key={skill.id}
                      layout={!shouldReduce}
                      layoutId={shouldReduce ? undefined : `${layoutPrefix}-skill-pill-${skill.id}`}
                      initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                      transition={shouldReduce ? { duration: 0.12 } : MOTION_SPRINGS.tab}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-ui text-xs font-medium',
                        isGithub
                          ? 'border-status-approved/40 bg-status-bg-approved text-status-approved'
                          : isResume
                            ? 'border-brand-ring bg-brand-soft text-ink-brand'
                            : 'border-edge bg-surface text-ink',
                      )}
                    >
                      <span aria-hidden="true" className="text-[11px] leading-none">
                        {isGithub ? '✓' : isResume ? '✦' : '•'}
                      </span>
                      <span>{skill.name}</span>
                    </motion.span>
                  );
                })}
              </AnimatePresence>
              {overflowSkillCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-edge bg-surface px-2 py-1 font-ui text-xs font-semibold text-ink-muted">
                  +{overflowSkillCount} more
                </span>
              )}
            </div>
          ) : (
            <p className="mt-2 font-body text-xs italic text-ink-muted">
              Tap skills or sync GitHub/Resume to light up your stack.
            </p>
          )}
        </motion.div>

        {/* Tile 4: GitHub Proof */}
        <motion.div
          variants={staggerItem}
          className="flex flex-col justify-between rounded-xl border border-edge bg-surface-sunken/60 p-3 md:col-span-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-ui text-xs font-semibold uppercase tracking-wider text-ink-muted">
              <GitBranch className="size-3.5 text-ink-brand" aria-hidden="true" />
              <span>GitHub Proof</span>
            </span>
            {integrations.githubConnected && (
              <span className="font-ui text-xs font-semibold tabular-nums text-status-approved">
                {integrations.githubRepoCount} repos
              </span>
            )}
          </div>

          {isSyncingGithub ? (
            <div className="mt-2 space-y-1.5" aria-hidden="true">
              <div className="skeleton h-3.5 w-3/4 rounded" />
              <div className="skeleton h-3.5 w-1/2 rounded" />
            </div>
          ) : integrations.githubConnected ? (
            displayRepos.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {displayRepos.map((repo) => (
                  <li
                    key={repo.id}
                    className="flex items-center justify-between gap-2 text-xs text-ink"
                  >
                    <span className="truncate font-ui font-medium">{repo.name}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-ink-muted">
                      {repo.language ? <span>{repo.language}</span> : null}
                      {repo.stars > 0 ? (
                        <span className="inline-flex items-center gap-0.5">
                          <Star className="size-3 text-award-gold" aria-hidden="true" />
                          {repo.stars}
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 font-body text-xs text-ink-secondary">
                GitHub connected · ready to feature repositories.
              </p>
            )
          ) : (
            <p className="mt-2 font-body text-xs italic text-ink-muted">
              Connect GitHub in Act 2 to auto-verify repos &amp; languages.
            </p>
          )}
        </motion.div>

        {/* Tile 5: CodeChef & Links */}
        <motion.div
          variants={staggerItem}
          className="flex flex-col justify-between rounded-xl border border-edge bg-surface-sunken/60 p-3 md:col-span-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-ui text-xs font-semibold uppercase tracking-wider text-ink-muted">
              <Code2 className="size-3.5 text-ink-brand" aria-hidden="true" />
              <span>Coding &amp; Links</span>
            </span>
            {integrations.codechefConnected && integrations.codechefRating ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 font-mono text-xs font-semibold text-ink-brand">
                {integrations.codechefStars ? `${integrations.codechefStars}★ ` : ''}
                {integrations.codechefRating}
              </span>
            ) : null}
          </div>

          {activeLinkBadges.length > 0 || integrations.codechefConnected ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {integrations.codechefConnected && integrations.codechefHandle && (
                <span className="inline-flex items-center gap-1 rounded-full border border-edge bg-surface px-2.5 py-0.5 font-ui text-xs font-medium text-ink">
                  <Globe className="size-3 text-ink-brand" aria-hidden="true" />
                  <span>@{integrations.codechefHandle}</span>
                </span>
              )}
              {activeLinkBadges.map((item) => (
                <span
                  key={item.key}
                  className="inline-flex items-center gap-1 rounded-full border border-edge bg-surface px-2.5 py-0.5 font-ui text-xs font-medium text-ink-secondary"
                >
                  <CheckCircle2 className="size-3 text-status-approved" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 font-body text-xs italic text-ink-muted">
              Add CodeChef, LinkedIn, LeetCode, or portfolio links.
            </p>
          )}
        </motion.div>

        {/* Tile 6: Resume & Video Spotlight */}
        <motion.div
          variants={staggerItem}
          className="flex flex-col justify-between rounded-xl border border-edge bg-surface-sunken/60 p-3 md:col-span-3"
        >
          <span className="font-ui text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Resume &amp; Spotlight
          </span>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-ui text-xs font-semibold',
                draft.hasResume
                  ? 'bg-status-bg-approved text-status-approved'
                  : 'border border-edge bg-surface text-ink-muted',
              )}
            >
              <FileText className="size-3.5" aria-hidden="true" />
              <span>{draft.hasResume ? 'Resume Attached ✓' : 'Resume Pending'}</span>
            </span>

            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-ui text-xs font-semibold',
                draft.hasVideo
                  ? 'bg-status-bg-approved text-status-approved'
                  : 'border border-edge bg-surface text-ink-muted',
              )}
            >
              <Video className="size-3.5" aria-hidden="true" />
              <span>
                {draft.hasVideo
                  ? assets.videoStatus === 'APPROVED'
                    ? 'Video Approved ✓'
                    : 'Video Uploaded ✓'
                  : 'Video Optional'}
              </span>
            </span>
          </div>
        </motion.div>
      </motion.div>
    </motion.section>
  );
};
