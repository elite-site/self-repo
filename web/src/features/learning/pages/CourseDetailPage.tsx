import React from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Clock,
  BookOpen,
  Play,
  CheckCircle2,
  FileText,
  HelpCircle,
  ExternalLink,
  Calendar,
  AlertTriangle,
  UserCheck,
} from 'lucide-react';
import { useCourseDetailQuery, useEnrollCourseMutation } from '../hooks';
import { Badge } from '@/shared/ui/Badge';
import { Button, buttonVariants } from '@/shared/ui/Button';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { Skeleton } from '@/shared/ui/Skeleton';
import { EmptyState } from '@/shared/ui/EmptyState';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphAccordion,
  MorphActionButton,
  type MorphAccordionItemData,
} from '@/shared/motion';
import { requiresEnrollment } from '../lib/courseMode';
import { formatDuration } from '../lib/timecode';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { LessonType } from '../types';
import { CourseDescription, parseDescriptionList } from '../components/CourseDescription';

const TYPE_ICONS: Record<LessonType, React.ComponentType<{ className?: string }>> = {
  YOUTUBE: Play,
  VIDEO: Play,
  NOTES: FileText,
  QUIZ: HelpCircle,
  LINK: ExternalLink,
};

export const CourseDetailPage: React.FC = () => {
  const { slugOrId } = useParams<{ slugOrId: string }>();
  const { data, isLoading, error, refetch } = useCourseDetailQuery(slugOrId || '');
  const enrollMutation = useEnrollCourseMutation(slugOrId);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8" aria-busy="true">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="surface border border-edge rounded-2xl p-8 text-center space-y-3 max-w-md mx-auto" role="alert">
          <AlertTriangle className="size-8 text-status-rejected mx-auto" aria-hidden="true" />
          <h2 className="font-ui text-headline-sm font-bold text-ink">Course unavailable</h2>
          <p className="text-xs text-ink-muted leading-relaxed">
            {error instanceof Error ? error.message : 'We were unable to load this course. Please try again.'}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link to="/learning/courses" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              Browse Courses
            </Link>
            <Button variant="primary" size="sm" onClick={() => refetch()}>Retry</Button>
          </div>
        </div>
      </div>
    );
  }

  const { course, enrollment } = data;
  const courseKey = course.slug || course.id;
  const firstUnfinishedLesson = course.lessons.find((l) => !l.completed) || course.lessons[0];
  const needsEnrollment = requiresEnrollment(course);
  const canDirectPlay = enrollment.enrolled || (!needsEnrollment && Boolean(firstUnfinishedLesson));

  const now = new Date();
  const dueDate = course.dueAt ? new Date(course.dueAt) : null;
  const isOverdue = dueDate ? dueDate < now : false;
  const daysRemaining = dueDate ? Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : null;

  const completedCount = course.lessons.filter((l) => l.completed).length;

  // Group syllabus into chunks of 5 lessons for smooth MorphAccordion modules
  const moduleSize = 5;
  const syllabusModules: MorphAccordionItemData[] = [];
  for (let i = 0; i < course.lessons.length; i += moduleSize) {
    const slice = course.lessons.slice(i, i + moduleSize);
    const modNum = Math.floor(i / moduleSize) + 1;
    const modDone = slice.filter((l) => l.completed).length;
    syllabusModules.push({
      id: `module-${modNum}`,
      title: `Module ${String(modNum).padStart(2, '0')} · Lessons ${i + 1}–${i + slice.length}`,
      subtitle: `${modDone} of ${slice.length} completed`,
      badge: (
        <span className="badge badge-brand font-mono text-xs tabular-nums">
          {slice.length} {slice.length === 1 ? 'lesson' : 'lessons'}
        </span>
      ),
      content: (
        <div className="divide-y divide-edge -mx-5 -my-4">
          {slice.map((lesson) => {
            const Icon = TYPE_ICONS[lesson.type] || FileText;
            const watched = lesson.secondsWatched ?? 0;
            const isInProgress = !lesson.completed && watched > 0;
            const playedPercent =
              isInProgress && lesson.durationSec && lesson.durationSec > 0
                ? Math.min(99, Math.round((watched / lesson.durationSec) * 100))
                : 0;
            return (
              <Link
                key={lesson.id}
                to={`/learning/lessons/${lesson.id}`}
                onMouseEnter={() => prefetchRoute(`/learning/lessons/${lesson.id}`)}
                onFocus={() => prefetchRoute(`/learning/lessons/${lesson.id}`)}
                className="flex flex-col gap-1.5 min-h-[48px] px-5 py-3.5 transition-colors hover:bg-surface-sunken"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-ink-muted w-6 tabular-nums shrink-0">
                      {String(lesson.order).padStart(2, '0')}.
                    </span>
                    <Icon className="size-4 text-ink-muted shrink-0" aria-hidden="true" />
                    <span className="font-ui text-sm font-medium text-ink truncate">{lesson.title}</span>
                  </div>
                  <div className="flex items-center gap-2.5 sm:gap-3 pl-8 sm:pl-0 shrink-0 font-mono tabular-nums">
                    {lesson.durationSec ? (
                      <span className="text-xs text-ink-muted">{formatDuration(lesson.durationSec)}</span>
                    ) : null}
                    {lesson.completed ? (
                      <CheckCircle2 className="size-4 text-status-approved" aria-label="Completed" />
                    ) : isInProgress ? (
                      <span className="text-xs font-ui font-semibold text-brand">
                        {playedPercent > 0 ? `${playedPercent}% played` : `${formatDuration(watched)} watched`}
                      </span>
                    ) : (
                      <span className="text-xs text-ink-muted font-ui font-medium">Not started</span>
                    )}
                  </div>
                </div>
                {isInProgress && playedPercent > 0 && (
                  <div className="ml-9 h-1 w-full max-w-[200px] overflow-hidden rounded-full bg-surface-inset" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-brand transition-[width] duration-quick"
                      style={{ width: `${playedPercent}%` }}
                    />
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      ),
    });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8 text-left pb-12">
      {/* 1. ASYMMETRIC COURSE HERO */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <BentoCard
            style={{ viewTransitionName: `course-cover-${courseKey}` }}
            className="bg-surface-raised p-6 sm:p-8 space-y-4"
          >
            <KineticHeading
              as="h1"
              indexLabel={course.category || 'COURSE'}
              kicker={course.level || 'OPEN ACCESS'}
              className="text-headline-lg sm:text-headline-xl font-bold text-ink"
            >
              {course.title}
            </KineticHeading>

            <div className="flex flex-wrap items-center gap-2">
              {course.category && <Badge label={course.category} variant="neutral" dot={false} />}
              {course.level && <Badge label={course.level} variant="info" />}
              {course.instructor && (
                <span className="text-xs font-medium text-ink-muted flex items-center gap-1">
                  <UserCheck className="size-3.5 text-brand" aria-hidden="true" /> {course.instructor}
                </span>
              )}
            </div>
            <CourseDescription text={course.description} />

            {dueDate && (
              <div
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
                  isOverdue
                    ? 'bg-status-rejected/10 border-status-rejected/30 text-status-rejected'
                    : daysRemaining !== null && daysRemaining <= 3
                    ? 'bg-warning/10 border-warning/30 text-warning'
                    : 'bg-surface-sunken border-edge text-ink-secondary'
                }`}
              >
                {isOverdue ? (
                  <AlertTriangle className="size-4 shrink-0 text-status-rejected" aria-hidden="true" />
                ) : (
                  <Calendar className="size-4 shrink-0 text-brand" aria-hidden="true" />
                )}
                <span>
                  <strong>Deadline:</strong> {dueDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} at{' '}
                  {dueDate.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                  {isOverdue
                    ? ' • Course completion is overdue'
                    : daysRemaining !== null
                    ? ` • ${daysRemaining === 0 ? 'Due today' : `${daysRemaining} days remaining`}`
                    : ''}
                </span>
              </div>
            )}

            {course.skills && course.skills.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {course.skills.map((skill) => (
                  <span key={skill} className="rounded-md border border-edge bg-surface px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                    {skill}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted border-t border-edge pt-3 font-mono tabular-nums">
              {course.estimatedHours !== null && course.estimatedHours !== undefined && (
                <span className="flex items-center gap-1">
                  <Clock className="size-3.5" aria-hidden="true" />
                  <CountUpNumber value={course.estimatedHours} duration={0.45} suffix="h total" />
                </span>
              )}
              <span className="flex items-center gap-1">
                <BookOpen className="size-3.5" aria-hidden="true" />
                <CountUpNumber value={course.lessons.length} duration={0.45} suffix=" lessons" />
              </span>
            </div>

            <div className="pt-2">
              {canDirectPlay ? (
                <div className="space-y-3">
                  {(enrollment.enrolled || enrollment.progressPercent > 0) && (
                    <ProgressBar label="Your Course Progress" value={enrollment.progressPercent} showValue />
                  )}
                  {firstUnfinishedLesson && (
                    <Link
                      to={`/learning/lessons/${firstUnfinishedLesson.id}`}
                      onMouseEnter={() => prefetchRoute(`/learning/lessons/${firstUnfinishedLesson.id}`)}
                      onFocus={() => prefetchRoute(`/learning/lessons/${firstUnfinishedLesson.id}`)}
                      className={buttonVariants({
                        variant: 'primary',
                        size: 'md',
                        className: 'gap-2 min-h-[44px] font-ui',
                      })}
                    >
                      <Play className="size-4 fill-current" aria-hidden="true" />
                      <span>
                        {enrollment.progressPercent > 0
                          ? enrollment.enrolled
                            ? 'Continue Learning'
                            : 'Continue Watching'
                          : enrollment.enrolled
                            ? 'Start Course'
                            : 'Watch Now'}
                      </span>
                    </Link>
                  )}
                </div>
              ) : (
                <MorphActionButton
                  status={enrollMutation.isPending ? 'loading' : 'idle'}
                  disabled={enrollMutation.isPending}
                  onClick={() => enrollMutation.mutate(course.id)}
                  label="Enroll in Course"
                  loadingLabel="Enrolling..."
                />
              )}
            </div>
          </BentoCard>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <h2 className="font-heading text-headline-sm font-bold text-ink">
                {needsEnrollment ? 'Course Enrolment Status' : 'Direct Play Course'}
              </h2>
              <p className="text-body-xs text-ink-secondary leading-relaxed tabular-nums">
                {enrollment.enrolled
                  ? `You are currently enrolled. Progress: ${enrollment.progressPercent}% completed.`
                  : needsEnrollment
                    ? 'Enroll in this playlist course to track your lessons, progress, and quizzes.'
                    : 'Open access course — start watching immediately without enrolling. Your progress is tracked automatically.'}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 text-label-xs font-mono text-ink-secondary tabular-nums">
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">Completed</div>
                  <div className="font-bold text-ink text-sm mt-0.5">
                    <CountUpNumber value={completedCount} duration={0.45} /> / {course.lessons.length}
                  </div>
                </div>
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">Access</div>
                  <div className="font-bold text-ink text-sm mt-0.5 truncate">
                    {needsEnrollment ? course.enrolment : 'DIRECT PLAY'}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-brand/20 flex items-center justify-between">
              <Link to="/learning/courses" className="inline-flex items-center min-h-[44px] font-ui text-label-xs font-semibold text-brand hover:underline">
                Back to Catalog
              </Link>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. OUTCOMES, PREREQUISITES & MORPH ACCORDION SYLLABUS */}
      <AsymGrid>
        {(course.outcomes || course.prerequisites) && (
          <AsymSide cols="4">
            {course.outcomes && (() => {
              const items = parseDescriptionList(course.outcomes);
              return (
                <BentoCard className="space-y-3">
                  <h3 className="font-ui text-headline-sm font-bold text-ink flex items-center gap-1.5">
                    <CheckCircle2 className="size-4 text-status-approved" aria-hidden="true" /> What You'll Learn
                  </h3>
                  {items.length > 1 ? (
                    <ul className="space-y-2 text-xs text-ink-secondary leading-relaxed">
                      {items.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-status-approved/80" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-ink-secondary whitespace-pre-line leading-relaxed">{course.outcomes}</p>
                  )}
                </BentoCard>
              );
            })()}
            {course.prerequisites && (() => {
              const items = parseDescriptionList(course.prerequisites);
              return (
                <BentoCard className="space-y-3">
                  <h3 className="font-ui text-headline-sm font-bold text-ink flex items-center gap-1.5">
                    <BookOpen className="size-4 text-brand" aria-hidden="true" /> Prerequisites
                  </h3>
                  {items.length > 1 ? (
                    <ul className="space-y-2 pl-4 text-xs text-ink-secondary leading-relaxed list-disc marker:text-brand/70">
                      {items.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-ink-secondary whitespace-pre-line leading-relaxed">{course.prerequisites}</p>
                  )}
                </BentoCard>
              );
            })()}
          </AsymSide>
        )}

        <AsymFeatured cols={course.outcomes || course.prerequisites ? '8' : '8'} className={!(course.outcomes || course.prerequisites) ? 'lg:col-span-12 xl:col-span-12' : ''}>
          <div className="space-y-4">
            <h2 className="text-headline-md font-bold text-ink font-heading">Course Syllabus</h2>
            {course.lessons.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No lessons published yet"
                description="The syllabus for this course is being prepared by faculty."
              />
            ) : (
              <MorphAccordion
                items={syllabusModules}
                allowMultiple
                defaultOpenIds={['module-1']}
              />
            )}
          </div>
        </AsymFeatured>
      </AsymGrid>
    </div>
  );
};

export default CourseDetailPage;
