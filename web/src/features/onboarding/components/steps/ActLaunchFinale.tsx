import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import type confettiFn from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Code2,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  GitBranch,
  Rocket,
} from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { selectVariantsByName } from '@/shared/lib/motion';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { MetricTile } from '@/shared/ui/MetricTile';
import { RadialRing } from '@/shared/ui/RadialRing';
import { CountUpNumber } from '@/shared/motion';
import type { LiveCardDraftState, OnboardingData } from '../../types';
import { onboardingSfx } from '../../utils/soundEffects';

export interface ActLaunchFinaleProps {
  student: OnboardingData['student'];
  integrations: OnboardingData['integrations'];
  recommendedCourses: OnboardingData['recommendedCourses'];
  draft: LiveCardDraftState;
  isCompleting: boolean;
  isUpdatingVisibility?: boolean;
  onToggleVisibility: (nextPublic: boolean) => void;
  onEnterDashboard: () => Promise<void>;
  onViewPublicProfile: () => Promise<void>;
  onBack: () => void;
}

const CONFETTI_COLORS = ['#E11D48', '#64748B', '#16A34A'];

function canUseCanvas(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext && canvas.getContext('2d'));
  } catch {
    return false;
  }
}

export const ActLaunchFinale: React.FC<ActLaunchFinaleProps> = ({
  student,
  integrations,
  recommendedCourses,
  draft,
  isCompleting,
  isUpdatingVisibility = false,
  onToggleVisibility,
  onEnterDashboard,
  onViewPublicProfile,
  onBack,
}) => {
  const shouldReduce = useReducedMotion();
  const confettiFiredRef = useRef(false);

  useEffect(() => {
    if (confettiFiredRef.current || shouldReduce || !canUseCanvas()) return;
    confettiFiredRef.current = true;

    let cancelled = false;
    void (async () => {
      try {
        const mod = await import('canvas-confetti');
        if (cancelled) return;
        const confetti = ((mod as { default?: typeof confettiFn }).default ??
          mod) as typeof confettiFn;
        if (typeof confetti !== 'function') return;

        confetti({
          particleCount: 85,
          spread: 75,
          startVelocity: 42,
          origin: { x: 0.5, y: 0.4 },
          colors: CONFETTI_COLORS,
          disableForReducedMotion: true,
          zIndex: 9999,
        });
      } catch {
        // Non-fatal: confetti may be unavailable in headless or test environments.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [shouldReduce]);

  const githubSkillsCount = draft.mergedSkills.filter((s) => s.source === 'GITHUB').length;
  const showcasedReposCount =
    draft.featuredRepoIds.length > 0
      ? draft.featuredRepoIds.length
      : (integrations.repos ?? []).filter((r) => r.isShowcased).length;

  const staggerContainer = selectVariantsByName(shouldReduce, 'staggerFastContainer');
  const staggerItem = selectVariantsByName(shouldReduce, 'staggerFastItem');

  return (
    <Card className="space-y-6 p-5 sm:p-6">
      {/* Header + Radial Readiness Ring */}
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-heading text-headline-sm font-bold text-ink sm:text-headline-md">
            Your ELITE showcase is ready to launch!
          </h2>
          <p className="mt-1 font-body text-sm text-ink-secondary">
            Review your readiness scorecard, confirm recruiter visibility, and jump into your portal.
          </p>
        </div>

        <RadialRing
          value={draft.readinessPct}
          size={92}
          strokeWidth={8}
          className={draft.readinessPct >= 80 ? 'text-status-approved' : 'text-brand'}
          label={`Profile readiness ${draft.readinessPct} percent`}
        >
          <CountUpNumber
            value={draft.readinessPct}
            suffix="%"
            className="font-ui text-headline-sm font-bold text-ink"
          />
        </RadialRing>
      </div>

      {/* MetricTile Readiness Scorecard */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <motion.div variants={staggerItem}>
          <MetricTile
            icon={<Code2 size={16} aria-hidden="true" />}
            label="Skills"
            value={draft.mergedSkills.length}
            subLabel={
              githubSkillsCount > 0 ? `${githubSkillsCount} GitHub-verified` : 'Ready for search'
            }
          />
        </motion.div>
        <motion.div variants={staggerItem}>
          <MetricTile
            icon={<GitBranch size={16} aria-hidden="true" />}
            label="Showcased Repos"
            value={showcasedReposCount}
            subLabel={
              integrations.githubConnected
                ? `${integrations.githubRepoCount} total connected`
                : 'Connect GitHub anytime'
            }
          />
        </motion.div>
        <motion.div variants={staggerItem}>
          <MetricTile
            icon={<FileCheck2 size={16} aria-hidden="true" />}
            label="Readiness"
            value={draft.readinessPct}
            suffix="%"
            subLabel={`${draft.hasResume ? 'Resume ✓' : 'Resume pending'} · ${draft.hasVideo ? 'Video ✓' : 'Video optional'}`}
          />
        </motion.div>
      </motion.div>

      {/* Explicit Recruiter Visibility Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-edge bg-surface-sunken/60 p-4">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              'mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl',
              draft.isPublic
                ? 'bg-status-bg-approved text-status-approved'
                : 'bg-surface text-ink-muted border border-edge',
            )}
          >
            {draft.isPublic ? (
              <Eye className="size-4" aria-hidden="true" />
            ) : (
              <EyeOff className="size-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <p className="font-ui text-sm font-bold text-ink">
              Public Recruiter Directory Visibility
            </p>
            <p className="font-body text-xs text-ink-secondary">
              {draft.isPublic
                ? 'Enabled—recruiters and peers can view your showcase at /students/' +
                  (student.rollNo || 'your-roll')
                : 'Hidden—keep your profile as a private draft until you choose to publish.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={draft.isPublic}
          aria-label="Toggle public recruiter visibility"
          disabled={isUpdatingVisibility || isCompleting}
          onClick={() => {
            onboardingSfx.chipTap();
            onToggleVisibility(!draft.isPublic);
          }}
          className={cn(
            'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 font-ui text-xs font-bold transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
            'disabled:cursor-not-allowed disabled:opacity-50',
            draft.isPublic
              ? 'border-status-approved/40 bg-status-bg-approved text-status-approved'
              : 'border-edge bg-surface text-ink-secondary hover:text-ink',
          )}
        >
          <span>{draft.isPublic ? 'Public: ON' : 'Public: OFF'}</span>
        </button>
      </div>

      {/* LearningHub Recommended Courses */}
      {recommendedCourses.length > 0 && (
        <section aria-labelledby="recommended-courses-heading" className="space-y-2.5">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-ink-brand" aria-hidden="true" />
            <h3 id="recommended-courses-heading" className="font-ui text-sm font-bold text-ink">
              Recommended Next Steps on LearningHub
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {recommendedCourses.slice(0, 4).map((course) => (
              <Link
                key={course.id}
                to={
                  import.meta.env.VITE_FEATURE_LEARNINGHUB !== 'false'
                    ? `/learning/courses/${encodeURIComponent(course.slug)}`
                    : '/resources'
                }
                className="group flex min-h-[44px] flex-col justify-between gap-1 rounded-xl border border-edge bg-surface-sunken/50 p-3.5 no-underline transition-colors hover:border-brand-ring hover:bg-brand-soft/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-ui text-sm font-semibold text-ink group-hover:text-ink-brand">
                    {course.title}
                  </p>
                  <ArrowRight
                    className="mt-0.5 size-4 shrink-0 text-ink-muted transition-transform duration-fast ease-out group-hover:translate-x-0.5 group-hover:text-ink-brand"
                    aria-hidden="true"
                  />
                </div>
                <p className="font-body text-xs text-ink-secondary">{course.reason}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Launch CTAs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4">
        <Button
          variant="ghost"
          size="md"
          icon={ArrowLeft}
          disabled={isCompleting}
          onClick={onBack}
          className="min-h-[44px]"
        >
          Back
        </Button>

        <div className="flex flex-wrap items-center gap-2.5">
          {draft.isPublic && student.rollNo && (
            <Button
              variant="secondary"
              size="lg"
              icon={ExternalLink}
              disabled={isCompleting}
              onClick={onViewPublicProfile}
              className="min-h-[44px]"
            >
              View My Public Profile
            </Button>
          )}

          <Button
            variant="primary"
            size="lg"
            loading={isCompleting}
            loadingLabel="Launching…"
            icon={Rocket}
            onClick={onEnterDashboard}
            className="min-h-[44px]"
          >
            Enter My Dashboard
          </Button>
        </div>
      </div>
    </Card>
  );
};
