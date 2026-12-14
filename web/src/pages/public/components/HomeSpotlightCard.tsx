import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap, ArrowUpRight } from 'lucide-react';
import { motion, useInView, type Variants } from 'framer-motion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { resolveMediaUrl } from '@/shared/api';
import { Skeleton } from '@/shared/ui';

interface Student {
  id: string;
  name: string;
  rollNo?: string;
  year?: number;
  section?: string;
  profile?: { photoUrl?: string; bio?: string };
}

interface HomeSpotlightSectionProps {
  loading: boolean;
  students: Student[];
  error?: string | null;
  onRetry?: () => void;
}

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.1,
      duration: MOTION_DURATIONS.deliberate,
      ease: MOTION_EASINGS.snappy,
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

  const cv = shouldReduce ? reducedCardVariants : cardVariants;

  return (
    <motion.article
      custom={index}
      variants={cv}
      whileHover={
        shouldReduce
          ? undefined
          : { y: -3, transition: { duration: 0.18, ease: MOTION_EASINGS.snappy } }
      }
      className={`group relative flex flex-col justify-between rounded-2xl border border-edge bg-surface transition-shadow duration-quick hover:border-edge-strong hover:shadow-md ${
        featured ? 'h-full p-7 sm:p-8' : 'p-6'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div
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
                className={`truncate font-display font-bold tracking-tight text-ink group-hover:text-ink-brand transition-colors ${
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

          {featured && (
            <span className="badge badge-brand shrink-0">Featured</span>
          )}
        </div>

        {student.profile?.bio && (
          <p
            className={`mt-4 leading-relaxed text-ink-secondary ${
              featured ? 'line-clamp-4 text-body-md' : 'line-clamp-2 text-body-sm'
            }`}
          >
            {student.profile.bio}
          </p>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-edge pt-4">
        <Link
          to={`/students/${student.rollNo || student.id}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-label-md font-semibold text-ink-brand hover:text-brand-hover"
        >
          <span>View profile</span>
          <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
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
  const inView = useInView(ref, { once: true, margin: '-60px 0px' });

  const headerVariants: Variants = shouldReduce
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: MOTION_DURATIONS.normal } },
      }
    : {
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.snappy },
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
            <h2
              id="spotlight-title"
              className="font-display text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl"
            >
              Department Spotlight
            </h2>
            <p className="mt-2 max-w-[54ch] text-body-md text-ink-secondary">
              Verified student portfolios from the Department directory — code, video
              introductions, and academic milestones.
            </p>
          </div>
          <Link
            to="/students"
            className="hidden shrink-0 items-center gap-1.5 text-label-md font-semibold text-ink-brand hover:text-brand-hover sm:inline-flex"
          >
            <span>View all</span>
            <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
          </Link>
        </motion.div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <SkeletonCard featured />
            </div>
            <div className="flex flex-col gap-5 lg:col-span-6">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          </div>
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
          <motion.div
            initial="hidden"
            animate={inView ? 'visible' : 'hidden'}
            className="grid grid-cols-1 gap-5 lg:grid-cols-12"
          >
            {lead && (
              <div className="lg:col-span-6">
                <StudentCard
                  student={lead}
                  index={0}
                  shouldReduce={shouldReduce}
                  featured
                />
              </div>
            )}
            {rest.length > 0 && (
              <div className="flex flex-col gap-5 lg:col-span-6">
                {rest.map((student, i) => (
                  <StudentCard
                    key={student.id}
                    student={student}
                    index={i + 1}
                    shouldReduce={shouldReduce}
                  />
                ))}
              </div>
            )}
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
            className="btn btn-secondary min-h-[44px] px-6 py-2.5 inline-flex items-center gap-2"
          >
            <span>Browse the directory</span>
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};
