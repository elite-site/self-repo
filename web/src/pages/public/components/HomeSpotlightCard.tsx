import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, GraduationCap, ArrowUpRight } from 'lucide-react';
import { motion, useInView, type Variants } from 'framer-motion';
import { MOTION_DURATIONS } from '@/shared/lib/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { resolveMediaUrl } from '@/shared/api';
import { publicProfileApi } from '@/features/public-profile/api';
import { Skeleton } from '@/shared/ui';
import { BentoCard, KineticHeading } from '@/shared/motion';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';

const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;

interface Student {
  id: string;
  name: string;
  rollNo?: string;
  year?: number;
  section?: string;
  skills?: string[];
  profile?: { photoUrl?: string; bio?: string };
}

interface HomeSpotlightSectionProps {
  loading: boolean;
  students: Student[];
  error?: string | null;
  onRetry?: () => void;
}

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.08,
      duration: 0.6,
      ease: SMOOTH_EASE,
    },
  }),
};

const reducedCardVariants: Variants = {
  hidden: { opacity: 0 },
  visible: (i: number) => ({
    opacity: 1,
    transition: { delay: i * 0.05, duration: MOTION_DURATIONS.normal },
  }),
};

const StudentCard: React.FC<{
  student: Student;
  index: number;
  shouldReduce: boolean;
  featured?: boolean;
}> = ({ student, index, shouldReduce, featured = false }) => {
  const initials = student.name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const photoUrl = student.profile?.photoUrl
    ? resolveMediaUrl(student.profile.photoUrl)
    : null;

  const studentKey = student.rollNo || student.id;
  const { data: detail } = useQuery({
    queryKey: ['public', 'student', studentKey],
    queryFn: () => publicProfileApi.getPublicStudent(studentKey),
    enabled: Boolean(studentKey && !student.profile?.bio),
    staleTime: 60_000,
    retry: false,
  });

  const bio =
    student.profile?.bio ||
    detail?.profile?.biography ||
    detail?.profile?.bio ||
    (student.skills && student.skills.length > 0
      ? `Building with ${student.skills.slice(0, 4).join(', ')}.`
      : null);

  const cv = shouldReduce ? reducedCardVariants : cardVariants;

  return (
    <motion.article custom={index} variants={cv} className="h-full">
      <BentoCard
        interactive
        className={`flex h-full flex-col justify-between ${featured ? 'p-7 sm:p-8' : 'p-6'}`}
      >
        <div>
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <div
                style={{ viewTransitionName: `student-avatar-${studentKey}` }}
                className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-edge bg-brand-soft font-display font-bold text-brand-soft-text ${
                  featured ? 'h-16 w-16 text-lg' : 'h-12 w-12 text-sm'
                }`}
              >
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={`${student.name}'s photo`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span aria-hidden="true">{initials}</span>
                )}
              </div>

              <div className="min-w-0">
                <p
                  style={{ viewTransitionName: `student-name-${studentKey}` }}
                  className={`truncate font-display font-bold tracking-tight text-ink transition-colors group-hover:text-ink-brand ${
                    featured ? 'text-xl sm:text-2xl' : 'text-base'
                  }`}
                >
                  {student.name}
                </p>
                <p className="mt-0.5 truncate font-mono text-xs tabular-nums text-ink-muted">
                  {student.rollNo}
                  <span className="mx-0.5">·</span>
                  {student.year ? `Y${student.year}` : ''}
                  {student.section ? ` · Sec ${student.section}` : ''}
                </p>
              </div>
            </div>

            {featured && <span className="badge badge-brand shrink-0">Featured</span>}
          </div>

          {bio && (
            <p
              className={`mt-4 leading-relaxed text-ink-secondary ${
                featured ? 'line-clamp-4 text-body-md' : 'line-clamp-2 text-body-sm'
              }`}
            >
              {bio}
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-edge pt-4">
          <Link
            to={`/students/${studentKey}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 text-label-md font-semibold text-ink-brand hover:text-brand-hover"
          >
            <span>View profile</span>
            <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </BentoCard>
    </motion.article>
  );
};

const SkeletonCard: React.FC<{ featured?: boolean }> = ({ featured = false }) => (
  <div
    className={`flex flex-col justify-between rounded-2xl border border-edge bg-surface ${
      featured ? 'h-full p-7 sm:p-8' : 'p-6'
    }`}
  >
    <div>
      <div className="flex items-center gap-4">
        <Skeleton className={`${featured ? 'h-16 w-16' : 'h-12 w-12'} shrink-0 rounded-full`} />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-3/4 rounded-full" />
          <Skeleton className="h-3 w-1/2 rounded-full" />
        </div>
      </div>
      <div className="mt-5 space-y-2">
        <Skeleton className="h-3 w-full rounded" />
        <Skeleton className="h-3 w-4/5 rounded" />
      </div>
    </div>
    <div className="mt-6 border-t border-edge pt-4">
      <Skeleton className="h-4 w-24 rounded-full" />
    </div>
  </div>
);

export const HomeSpotlightSection: React.FC<HomeSpotlightSectionProps> = ({
  loading,
  students,
  error,
  onRetry,
}) => {
  const shouldReduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: '-20px 0px' });

  const headerVariants: Variants = shouldReduce
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: MOTION_DURATIONS.normal } },
      }
    : {
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.6, ease: SMOOTH_EASE },
        },
      };

  const lead = students[0] ?? null;
  const rest = students.slice(1);

  return (
    <section
      ref={ref}
      aria-labelledby="spotlight-title"
      className="border-b border-edge bg-surface-sunken"
    >
      <div className="mx-auto max-w-canvas px-6 py-16 sm:px-10 sm:py-20">
        <motion.div
          variants={headerVariants}
          initial="hidden"
          animate={inView ? 'visible' : 'hidden'}
          className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <KineticHeading
              as="h2"
              kicker="Department Cohort"
              className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl"
            >
              <span id="spotlight-title">Department Spotlight</span>
            </KineticHeading>
            <p className="mt-2 max-w-[54ch] text-body-md text-ink-secondary">
              Student portfolios from the Department directory — code, video
              introductions, and academic milestones.
            </p>
          </div>
          <Link
            to="/students"
            className="hidden min-h-[44px] shrink-0 items-center gap-1.5 text-label-md font-semibold text-ink-brand hover:text-brand-hover sm:inline-flex"
          >
            <span>View all</span>
            <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
          </Link>
        </motion.div>

        {loading ? (
          <AsymGrid>
            <AsymFeatured cols="7">
              <SkeletonCard featured />
            </AsymFeatured>
            <AsymSide cols="5">
              <SkeletonCard />
              <SkeletonCard />
            </AsymSide>
          </AsymGrid>
        ) : error ? (
          <div className="rounded-2xl border border-edge bg-surface p-10 text-center">
            <p className="text-body-md text-ink-secondary">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="btn btn-secondary mt-4 min-h-[44px]"
              >
                Retry
              </button>
            )}
          </div>
        ) : students.length > 0 ? (
          <motion.div initial="hidden" animate={inView ? 'visible' : 'hidden'}>
            <AsymGrid>
              {lead && (
                <AsymFeatured cols="7">
                  <StudentCard
                    student={lead}
                    index={0}
                    shouldReduce={shouldReduce}
                    featured
                  />
                </AsymFeatured>
              )}
              {rest.length > 0 && (
                <AsymSide cols="5">
                  {rest.map((student, i) => (
                    <StudentCard
                      key={student.id}
                      student={student}
                      index={i + 1}
                      shouldReduce={shouldReduce}
                    />
                  ))}
                </AsymSide>
              )}
            </AsymGrid>
          </motion.div>
        ) : (
          <div className="rounded-2xl border border-dashed border-edge bg-surface p-12 text-center">
            <GraduationCap size={32} className="mx-auto mb-3 text-ink-muted" aria-hidden="true" />
            <p className="text-body-md text-ink-secondary">
              No spotlight profiles yet.{' '}
              <Link to="/students" className="font-semibold text-ink-brand hover:underline">
                Explore the full directory.
              </Link>
            </p>
          </div>
        )}

        <div className="mt-10 flex justify-center sm:justify-start">
          <Link
            to="/students"
            className="btn btn-secondary inline-flex min-h-[44px] items-center gap-2 px-6 py-2.5"
          >
            <span>Browse the directory</span>
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};
