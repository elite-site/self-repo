import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, BookOpen, Calendar, GraduationCap } from 'lucide-react';
import { CourseCardSummary, CourseLevel } from '../types';
import { Badge, BadgeVariant } from '@/shared/ui/Badge';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { requiresEnrollment } from '../lib/courseMode';
import { formatDescriptionExcerpt } from './CourseDescription';

export interface CourseCardProps {
  course: CourseCardSummary;
  className?: string;
  layoutMode?: 'grid' | 'list';
  enableViewTransition?: boolean;
  onClick?: () => void;
}

const LEVEL_VARIANT: Record<CourseLevel, BadgeVariant> = {
  BEGINNER: 'info',
  INTERMEDIATE: 'warning',
  ADVANCED: 'danger',
};

export const CourseCard: React.FC<CourseCardProps> = ({
  course,
  className,
  layoutMode = 'grid',
  enableViewTransition = true,
  onClick,
}) => {
  const [imageError, setImageError] = useState(false);
  const shouldReduce = useReducedMotion();
  const courseKey = course.slug || course.id;
  const coursePath = `/learning/courses/${courseKey}`;
  const isList = layoutMode === 'list';

  const formattedDueDate = course.dueAt
    ? new Date(course.dueAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <motion.article
      layout={!shouldReduce}
      transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
      whileHover={shouldReduce ? undefined : { y: -2 }}
      className={cn(
        'group relative flex overflow-hidden rounded-2xl border border-edge bg-surface shadow-card transition-colors duration-quick ease-out hover:border-edge-strong hover:shadow-card-hover focus-within:ring-2 focus-within:ring-focus motion-reduce:transform-none motion-reduce:transition-none',
        isList ? 'flex-col sm:flex-row' : 'flex-col',
        className,
      )}
      onClick={onClick}
      onMouseEnter={() => prefetchRoute(coursePath)}
    >
      <div
        style={enableViewTransition ? { viewTransitionName: `course-cover-${courseKey}` } : undefined}
        className={cn(
          'relative overflow-hidden bg-surface-sunken shrink-0',
          isList ? 'aspect-video sm:w-56 sm:aspect-auto' : 'aspect-video w-full',
        )}
      >
        {course.thumbnailUrl && !imageError ? (
          <img
            src={course.thumbnailUrl}
            alt={course.title}
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-moderate group-hover:scale-105 motion-reduce:transform-none"
          />
        ) : (
          <div className="flex h-full w-full min-h-[120px] items-center justify-center bg-brand-soft/20 text-brand">
            <GraduationCap className="size-12 opacity-60" aria-hidden="true" />
          </div>
        )}

        {course.isAssigned && formattedDueDate && (
          <div className="absolute right-2 top-2 rounded-md bg-surface/90 px-2 py-0.5 text-xs font-semibold text-danger shadow-xs backdrop-blur-xs">
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3" aria-hidden="true" />
              Due {formattedDueDate}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {course.category && (
            <Badge label={course.category} variant="neutral" dot={false} />
          )}
          {course.level && (
            <Badge
              label={course.level.charAt(0) + course.level.slice(1).toLowerCase()}
              variant={LEVEL_VARIANT[course.level] || 'neutral'}
            />
          )}
          {!course.isEnrolled && course.lessonCount > 0 && !requiresEnrollment(course) && (
            <Badge label="Direct Play" variant="success" dot={false} />
          )}
        </div>

        <h3 className="line-clamp-2 font-heading text-base font-semibold leading-snug text-ink">
          <Link
            to={coursePath}
            onFocus={() => prefetchRoute(coursePath)}
            className="focus:outline-none"
          >
            <span className="absolute inset-0" aria-hidden="true" />
            {course.title}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-muted">
          {formatDescriptionExcerpt(course.description) || 'Open this course to explore the syllabus and lessons.'}
        </p>

        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between text-xs text-ink-secondary font-mono tabular-nums">
            <div className="flex items-center gap-3">
              {course.estimatedHours !== null && course.estimatedHours !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5 text-ink-muted" aria-hidden="true" />
                  {course.estimatedHours}h
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <BookOpen className="size-3.5 text-ink-muted" aria-hidden="true" />
                {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'}
              </span>
            </div>
          </div>

          {(course.isEnrolled || (course.progressPercent ?? 0) > 0) && course.progressPercent !== undefined && (
            <div className="mt-2.5">
              <ProgressBar
                label="Progress"
                value={course.progressPercent}
                showValue
                className="w-full"
              />
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
};

export default CourseCard;
