import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/shared/ui/Badge';
import { resolveMediaUrl } from '@/shared/api';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_DURATIONS, MOTION_EASINGS, transitionReduced } from '@/shared/lib/motion';
import { BentoCard } from '@/shared/motion';
import { DirectorySkill, DirectoryStudent } from '../types';
import { DirectoryPhoto } from './DirectoryPhoto';

interface DirectoryStudentCardProps {
  student: DirectoryStudent;
  viewMode?: 'grid' | 'list';
  index?: number;
}

export const DirectoryStudentCard: React.FC<DirectoryStudentCardProps> = ({
  student: st,
  viewMode = 'grid',
  index = 0,
}) => {
  const shouldReduce = useReducedMotion();
  const photo = st.profile?.photoUrl || st.photoUrl || null;
  const resolvedPhoto = photo ? resolveMediaUrl(photo) : null;
  const rawSkills: Array<DirectorySkill | string> =
    (st.skills || st.profile?.skills || []) as Array<DirectorySkill | string>;
  const studentSkills = rawSkills
    .map((s) => (typeof s === 'string' ? s : s.skill?.name || s.name))
    .filter((n): n is string => Boolean(n));
  const isAlumni = st.status === 'GRADUATED';
  const hasResume = (st.resumes?.length ?? 0) > 0;
  const name = st.name || 'Student';
  const isList = viewMode === 'list';

  return (
    <motion.div
      layout={!shouldReduce}
      initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        shouldReduce
          ? transitionReduced
          : {
              duration: MOTION_DURATIONS.normal,
              delay: Math.min(index * 0.025, 0.25),
              ease: MOTION_EASINGS.snappy,
            }
      }
      className="h-full"
    >
      <Link
        to={`/students/${st.rollNo}`}
        className="block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        <BentoCard
          interactive
          className={cn(
            'h-full p-5',
            isList
              ? 'flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'
              : 'flex flex-col justify-between',
          )}
        >
          <div className={cn('min-w-0', isList && 'flex-1')}>
            <div className="flex items-start gap-4">
              <div
                style={{ viewTransitionName: `student-avatar-${st.rollNo}` }}
                className="shrink-0"
              >
                <DirectoryPhoto name={name} src={resolvedPhoto} profile={st.profile} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2
                    style={{ viewTransitionName: `student-name-${st.rollNo}` }}
                    className="truncate font-display text-lg font-bold tracking-tight text-ink transition-colors group-hover:text-ink-brand"
                  >
                    {name}
                  </h2>
                  {!isList && (
                    <ArrowUpRight
                      size={15}
                      strokeWidth={2}
                      className="mt-1 shrink-0 text-ink-muted opacity-100 transition-opacity duration-quick group-hover:text-ink-brand sm:opacity-0 sm:group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <p className="font-mono text-xs tabular-nums text-ink-muted">{st.rollNo}</p>
                  {isAlumni && <Badge label="Alumni" variant="neutral" dot={false} />}
                </div>

                <p className="mt-1.5 text-label-md text-ink-secondary">
                  {st.year ? `Year ${st.year}` : 'Student'}
                  {st.section ? ` · Sec ${st.section}` : ''}
                </p>
              </div>
            </div>
          </div>

          {(studentSkills.length > 0 || hasResume || isList) && (
            <div
              className={cn(
                'flex flex-wrap items-center gap-1.5',
                isList
                  ? 'sm:justify-end sm:border-t-0 sm:pt-0 border-t border-edge pt-3'
                  : 'mt-4 border-t border-edge pt-3',
              )}
            >
              {hasResume && (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 font-ui text-xs font-semibold text-brand-soft-text">
                  <FileText size={11} strokeWidth={2} aria-hidden="true" />
                  <span>Resume</span>
                </span>
              )}
              {studentSkills.slice(0, hasResume ? 2 : 3).map((skill) => (
                <Badge key={skill} label={skill} variant="neutral" dot={false} />
              ))}
              {studentSkills.length > (hasResume ? 2 : 3) && (
                <span className="self-center font-mono text-xs tabular-nums text-ink-muted">
                  +{studentSkills.length - (hasResume ? 2 : 3)}
                </span>
              )}
              {isList && (
                <span className="ml-2 inline-flex items-center gap-1 font-ui text-xs font-semibold text-ink-brand">
                  <span>View</span>
                  <ArrowUpRight size={14} strokeWidth={2} aria-hidden="true" />
                </span>
              )}
            </div>
          )}
        </BentoCard>
      </Link>
    </motion.div>
  );
};
