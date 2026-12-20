import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGroup } from 'framer-motion';
import { AlertCircle, BookOpen, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { useMyLearningQuery } from '../hooks';
import { CourseCard } from '../components';
import { Skeleton } from '@/shared/ui/Skeleton';
import { Button, buttonVariants } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import {
  CountUpNumber,
  KineticHeading,
  MorphFilterBar,
  ViewModeMorph,
  type MorphFilterItem,
  type ViewMode,
} from '@/shared/motion';

type TabKey = 'inProgress' | 'completed' | 'deadlines';

export const MyLearningPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('inProgress');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const { data, isLoading, error, refetch } = useMyLearningQuery();

  const tabs: MorphFilterItem<TabKey>[] = [
    { value: 'inProgress', label: 'In Progress', count: data?.inProgress?.length ?? 0 },
    { value: 'completed', label: 'Completed', count: data?.completed?.length ?? 0 },
    { value: 'deadlines', label: 'Deadlines', count: data?.deadlines?.length ?? 0 },
  ];

  return (
    <div className="space-y-8 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto text-left pb-12">
      {/* 1. ASYMMETRICAL LEARNING TRACKER HEADER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <header className="space-y-2">
            <KineticHeading
              as="h1"
              indexLabel="08"
              kicker="Progress Ledger"
              className="text-2xl sm:text-4xl font-bold text-ink"
            >
              My Learning Dashboard
            </KineticHeading>
            <p className="text-sm text-ink-muted max-w-xl">
              Track your enrolled courses, completions, assessment deadlines, and verified certificates.
            </p>
          </header>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <MorphFilterBar
              items={tabs}
              value={activeTab}
              onChange={setActiveTab}
              ariaLabel="Learning progress sections"
            />
            {activeTab !== 'deadlines' && (
              <ViewModeMorph
                value={viewMode}
                onChange={setViewMode}
                modes={['grid', 'list']}
                ariaLabel="Courses view layout"
              />
            )}
          </div>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                <Sparkles size={16} className="text-brand shrink-0" aria-hidden="true" />
                <span>Completion Spotlight</span>
              </h2>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Finished courses are automatically eligible for verified digital certificates on your student portfolio.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-label-xs tabular-nums">
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">In Progress</div>
                  <div className="font-bold text-ink text-sm mt-0.5">
                    <CountUpNumber value={data?.inProgress?.length ?? 0} duration={0.45} />
                  </div>
                </div>
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">Completed</div>
                  <div className="font-bold text-ink text-sm mt-0.5">
                    <CountUpNumber value={data?.completed?.length ?? 0} duration={0.45} />
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-brand/20 flex items-center justify-between">
              <Link
                to="/learning/courses"
                className="inline-flex items-center min-h-[44px] text-label-xs font-semibold text-brand hover:underline"
              >
                <span>Browse All Courses</span>
              </Link>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. MORPHING CONTENT AREA */}
      {isLoading ? (
        <MasonryGrid cols={3}>
          {Array.from({ length: 6 }).map((_, i) => (
            <MasonryItem key={i}>
              <Skeleton className="aspect-video w-full rounded-2xl" />
            </MasonryItem>
          ))}
        </MasonryGrid>
      ) : error ? (
        <div className="surface border border-edge rounded-2xl p-8 text-center space-y-3 max-w-md mx-auto" role="alert">
          <AlertCircle className="size-8 text-status-rejected mx-auto" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">Failed to load learning progress</h2>
          <p className="text-xs text-ink-muted leading-relaxed">
            {error instanceof Error ? error.message : 'Database connection error. Please try again.'}
          </p>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : activeTab === 'inProgress' ? (
        data?.inProgress?.length ? (
          <LayoutGroup>
            {viewMode === 'list' ? (
              <div className="space-y-4">
                {data.inProgress.map((course) => (
                  <CourseCard key={course.id} course={course} layoutMode="list" />
                ))}
              </div>
            ) : (
              <MasonryGrid cols={3}>
                {data.inProgress.map((course) => (
                  <MasonryItem key={course.id}>
                    <CourseCard course={course} layoutMode="grid" />
                  </MasonryItem>
                ))}
              </MasonryGrid>
            )}
          </LayoutGroup>
        ) : (
          <EmptyState
            icon={BookOpen}
            title="No courses in progress"
            description="You don't have any courses in progress right now. Explore the catalog to start learning."
            action={<Link to="/learning/courses" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>Browse Courses</Link>}
          />
        )
      ) : activeTab === 'completed' ? (
        data?.completed?.length ? (
          <LayoutGroup>
            {viewMode === 'list' ? (
              <div className="space-y-4">
                {data.completed.map((course) => (
                  <CourseCard key={course.id} course={course} layoutMode="list" />
                ))}
              </div>
            ) : (
              <MasonryGrid cols={3}>
                {data.completed.map((course) => (
                  <MasonryItem key={course.id}>
                    <CourseCard course={course} layoutMode="grid" />
                  </MasonryItem>
                ))}
              </MasonryGrid>
            )}
          </LayoutGroup>
        ) : (
          <EmptyState
            icon={CheckCircle2}
            title="No completed courses yet"
            description="Complete all lessons in a course to record your achievements here."
            action={<Link to="/learning/courses" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>Browse Courses</Link>}
          />
        )
      ) : data?.deadlines?.length ? (
        <div className="space-y-3 max-w-3xl">
          {data.deadlines.map((item, idx) => (
            <div key={`${item.courseId}-${idx}`} className="flex flex-col sm:flex-row sm:items-center justify-between rounded-2xl border border-edge bg-surface p-4 card-lift gap-3 sm:gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase text-brand">{item.type}</span>
                  <span className="text-xs text-ink-muted truncate">· {item.courseTitle}</span>
                </div>
                <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                <p className="flex items-center gap-1.5 font-mono text-xs text-danger tabular-nums">
                  <AlertCircle className="size-3.5" aria-hidden="true" />
                  Due {new Date(item.dueAt).toLocaleDateString()}
                </p>
              </div>
              <Link
                to={`/learning/courses/${item.courseSlug || item.courseId}`}
                className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'shrink-0 min-h-[44px]' })}
              >
                Go to Course
              </Link>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Clock}
          title="No upcoming deadlines"
          description="Great job! You have no pending deadlines or upcoming quizzes."
        />
      )}
    </div>
  );
};

export default MyLearningPage;
