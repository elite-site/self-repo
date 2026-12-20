import React from 'react';
import { Link } from 'react-router-dom';
import { Play, Sparkles, BookOpen, AlertCircle, ArrowRight, GraduationCap } from 'lucide-react';
import { useLearningHomeQuery } from '../hooks';
import { CourseRow, RowSkeleton } from '../components';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { Button, buttonVariants } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { BentoCard, CountUpNumber, KineticHeading } from '@/shared/motion';
import { requiresEnrollment } from '../lib/courseMode';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { CourseCardSummary } from '../types';
import { formatDescriptionExcerpt } from '../components/CourseDescription';

export const LearningHomePage: React.FC = () => {
  const { data, isLoading, error, refetch } = useLearningHomeQuery();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8" aria-busy="true">
        <div className="skeleton aspect-[21/9] w-full max-h-72 rounded-2xl" />
        <RowSkeleton cardsCount={4} />
        <RowSkeleton cardsCount={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <div>
          <h1 className="text-headline-lg font-bold tracking-tight text-ink sm:text-headline-xl font-heading">LearningHub</h1>
          <p className="text-sm text-ink-muted">Springboard your skills with curated courses and interactive lessons.</p>
        </div>
        <div className="surface border border-edge rounded-2xl p-8 text-center space-y-3 max-w-md mx-auto" role="alert">
          <AlertCircle className="size-8 text-status-rejected mx-auto" aria-hidden="true" />
          <h2 className="font-ui text-headline-sm font-bold text-ink">Failed to load courses</h2>
          <p className="text-xs text-ink-muted leading-relaxed">
            {error instanceof Error ? error.message : 'The database is temporarily busy or unreachable. Please try again.'}
          </p>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const hero = data.hero;
  const historyCourses: CourseCardSummary[] = (data.rows.history || []).map((h) => ({
    id: h.courseId,
    title: h.courseTitle,
    slug: h.courseSlug,
    description: h.lastLessonTitle ? `Last lesson: ${h.lastLessonTitle}` : '',
    thumbnailUrl: h.thumbnailUrl,
    category: null,
    level: null,
    estimatedHours: null,
    status: 'PUBLISHED',
    enrolment: 'OPEN',
    featured: false,
    dueAt: null,
    lessonCount: 0,
    totalDurationSec: 0,
  }));

  const hasRows =
    (data.rows.continueLearning?.length ?? 0) > 0 ||
    (data.rows.assignedToYou?.length ?? 0) > 0 ||
    (data.rows.topCourses?.length ?? 0) > 0 ||
    (data.rows.newCourses?.length ?? 0) > 0 ||
    (data.rows.categories?.length ?? 0) > 0 ||
    historyCourses.length > 0;

  if (!hero && !hasRows) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <div>
          <h1 className="text-headline-lg font-bold tracking-tight text-ink sm:text-headline-xl font-heading">LearningHub</h1>
          <p className="text-sm text-ink-muted">Springboard your skills with curated courses and interactive lessons.</p>
        </div>
        <EmptyState
          icon={BookOpen}
          title="No courses available yet"
          description="Courses will appear here once published by faculty. Check back soon!"
        />
      </div>
    );
  }

  const activeCoursesCount = data.rows.continueLearning?.length || 0;
  const assignedCount = data.rows.assignedToYou?.length || 0;

  return (
    <div className="space-y-8 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto text-left pb-12">
      {/* 1. BENTO CONTINUE-LEARNING HERO */}
      <AsymGrid>
        <AsymFeatured cols="8">
          {hero ? (
            <section aria-label="Featured Course">
              <BentoCard
                interactive
                style={{ viewTransitionName: `course-cover-${hero.slug || hero.id}` }}
                className="bg-surface-raised p-6 sm:p-8 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <KineticHeading
                    as="h1"
                    indexLabel="07"
                    kicker={hero.isEnrolled ? 'Continue Learning' : 'Featured Course'}
                    className="text-headline-lg sm:text-headline-xl font-bold text-ink"
                  >
                    {hero.title}
                  </KineticHeading>
                  <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-brand-soft px-3 py-1 font-ui text-xs font-semibold text-brand shrink-0">
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    <span>{hero.isEnrolled ? 'Continue Learning' : 'Featured Course'}</span>
                  </span>
                </div>
                <p className="line-clamp-2 text-sm text-ink-secondary leading-relaxed max-w-2xl">
                  {formatDescriptionExcerpt(hero.description) || 'Open this course to explore the syllabus and lessons.'}
                </p>
                {(hero.isEnrolled || (hero.progressPercent ?? 0) > 0) && hero.progressPercent !== undefined && (
                  <ProgressBar label="Course Progress" value={hero.progressPercent} showValue className="max-w-md" />
                )}
                <div className="pt-2">
                  <Link
                    to={`/learning/courses/${hero.slug || hero.id}`}
                    onMouseEnter={() => prefetchRoute(`/learning/courses/${hero.slug || hero.id}`)}
                    onFocus={() => prefetchRoute(`/learning/courses/${hero.slug || hero.id}`)}
                    className={buttonVariants({
                      variant: 'primary',
                      size: 'lg',
                      className: 'gap-2 min-h-[44px] font-ui',
                    })}
                  >
                    <Play className="size-4 fill-current" aria-hidden="true" />
                    <span>{hero.isEnrolled ? 'Continue Learning' : requiresEnrollment(hero) ? 'Start Course' : 'Watch Now'}</span>
                  </Link>
                </div>
              </BentoCard>
            </section>
          ) : (
            <BentoCard className="bg-surface-raised p-6 sm:p-8 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <KineticHeading
                    as="h1"
                    indexLabel="07"
                    kicker="Knowledge Studio"
                    className="text-headline-lg sm:text-headline-xl font-bold text-ink"
                  >
                    Learning Hub
                  </KineticHeading>
                  <p className="text-sm text-ink-secondary max-w-xl">
                    Springboard your engineering skills with curated courses, verified certificates, and interactive lessons.
                  </p>
                </div>
                <Link to="/learning/courses" className="btn btn-primary inline-flex items-center gap-2 min-h-[44px] font-ui shrink-0 self-start sm:self-auto">
                  <span>Explore Catalog</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </BentoCard>
          )}
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                <GraduationCap size={18} className="text-brand shrink-0" aria-hidden="true" />
                <span>Learning Spotlight</span>
              </h2>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Complete assignments, quizzes, and projects to earn badges and boost your placement readiness.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 text-label-xs font-mono text-ink-secondary tabular-nums">
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">Active</div>
                  <div className="font-bold text-ink text-sm mt-0.5">
                    <CountUpNumber value={activeCoursesCount} duration={0.45} suffix=" courses" />
                  </div>
                </div>
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">Assigned</div>
                  <div className="font-bold text-ink text-sm mt-0.5">
                    <CountUpNumber value={assignedCount} duration={0.45} suffix=" tasks" />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-brand/20 flex flex-wrap items-center gap-2">
              <Link to="/learning/my-learning" className="btn btn-primary font-ui text-xs px-4 py-2 min-h-[44px] rounded-full inline-flex items-center gap-1.5">
                <span>My Learning</span>
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
              <Link to="/learning/courses" className="btn btn-secondary font-ui text-xs px-4 py-2 min-h-[44px] rounded-full inline-flex items-center">
                All Courses
              </Link>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. COURSE ROWS */}
      {data.rows.continueLearning?.length > 0 && (
        <CourseRow title="Continue Learning" courses={data.rows.continueLearning} seeAllHref="/learning/my-learning" />
      )}
      {data.rows.assignedToYou?.length > 0 && (
        <CourseRow title="Assigned to You" courses={data.rows.assignedToYou} seeAllHref="/learning/courses?filter=assigned" />
      )}
      {data.rows.topCourses?.length > 0 && (
        <CourseRow title="Top Courses" courses={data.rows.topCourses} seeAllHref="/learning/courses?filter=top" />
      )}
      {data.rows.newCourses?.length > 0 && (
        <CourseRow title="New Courses" courses={data.rows.newCourses} seeAllHref="/learning/courses?filter=new" />
      )}
      {data.rows.categories?.map((cat) => (
        <CourseRow key={cat.category} title={cat.category} courses={cat.courses} seeAllHref={`/learning/courses?category=${encodeURIComponent(cat.category)}`} />
      ))}
      {historyCourses.length > 0 && (
        <CourseRow title="Learning History" courses={historyCourses} seeAllHref="/learning/my-learning" />
      )}
    </div>
  );
};

export default LearningHomePage;
