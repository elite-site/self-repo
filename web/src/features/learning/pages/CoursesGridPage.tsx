import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGroup } from 'framer-motion';
import { Search, ChevronLeft, ChevronRight, BookOpen, AlertCircle, Sparkles } from 'lucide-react';
import { useCoursesQuery } from '../hooks';
import { CourseCard } from '../components';
import { Button } from '@/shared/ui/Button';
import { Skeleton } from '@/shared/ui/Skeleton';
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

const CATEGORIES = [
  'All',
  'Backend',
  'Frontend',
  'Database',
  'Web Development',
  'Mobile',
  'Data Science',
  'AI & ML',
  'DevOps',
] as const;
const LEVELS = ['All', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;

export const CoursesGridPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const category = searchParams.get('category') || 'All';
  const level = searchParams.get('level') || 'All';
  const filter = searchParams.get('filter') || '';
  const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (!val || val === 'All') next.delete(key);
    else next.set(key, val);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const { data, isLoading, isFetching, error, refetch } = useCoursesQuery({
    page,
    limit: 12,
    category: category !== 'All' ? category : undefined,
    level: level !== 'All' ? level : undefined,
    filter: filter || undefined,
    search: searchParams.get('search') || undefined,
  });

  const clearAllFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  const categoryItems: MorphFilterItem<string>[] = CATEGORIES.map((c) => ({
    value: c,
    label: c,
  }));

  const levelItems: MorphFilterItem<string>[] = LEVELS.map((lvl) => ({
    value: lvl,
    label: lvl.charAt(0) + lvl.slice(1).toLowerCase(),
  }));

  return (
    <div className="space-y-8 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto text-left pb-12">
      {/* 1. ASYMMETRICAL CATALOG HERO BANNER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <header className="space-y-2">
            <KineticHeading
              as="h1"
              indexLabel="07"
              kicker="Course Index"
              className="text-2xl sm:text-4xl font-bold text-ink"
            >
              Explore Engineering Courses
            </KineticHeading>
            <p className="text-sm text-ink-muted max-w-xl">
              Curated masterclasses, hands-on tutorials, and project-based assignments across technology domains.
            </p>
          </header>

          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateParam('search', searchInput);
                }}
                className="relative flex-1 min-w-0 w-full sm:min-w-[240px] max-w-lg"
              >
                <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search courses by topic, skill, or keyword..."
                  aria-label="Search courses"
                  className="input pl-10 min-h-[44px]"
                />
              </form>

              <ViewModeMorph
                value={viewMode}
                onChange={setViewMode}
                modes={['grid', 'list']}
                ariaLabel="Courses view layout"
              />
            </div>

            <div className="flex flex-col gap-2">
              <MorphFilterBar
                items={categoryItems}
                value={category}
                onChange={(val) => updateParam('category', val)}
                ariaLabel="Filter by category"
              />
              <MorphFilterBar
                items={levelItems}
                value={level}
                onChange={(val) => updateParam('level', val)}
                ariaLabel="Filter by level"
                showActiveCheck={false}
              />
            </div>
          </div>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-2">
              <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                <Sparkles size={16} className="text-brand shrink-0" aria-hidden="true" />
                <span>Continuous Learning</span>
              </h2>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Filter courses by difficulty level to match your current academic year and career trajectory.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-brand/20 flex items-center justify-between font-mono text-label-xs text-ink-muted tabular-nums">
              <span>
                {data?.pagination?.total !== undefined ? (
                  <>
                    <CountUpNumber value={data.pagination.total} duration={0.45} className="font-bold text-ink" /> total courses
                  </>
                ) : (
                  'Curated catalog'
                )}
              </span>
              <span className="font-semibold text-brand">
                Page {page} / {data?.pagination?.totalPages || 1}
              </span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. MORPHING COURSE CARDS */}
      {isLoading ? (
        <MasonryGrid cols={3}>
          {Array.from({ length: 6 }).map((_, i) => (
            <MasonryItem key={i}>
              <div className="rounded-2xl border border-edge bg-surface p-4 space-y-3">
                <Skeleton className="aspect-video w-full rounded-xl" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </MasonryItem>
          ))}
        </MasonryGrid>
      ) : error ? (
        <div className="surface border border-edge rounded-2xl p-8 text-center space-y-3 max-w-md mx-auto" role="alert">
          <AlertCircle className="size-8 text-status-rejected mx-auto" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">Failed to load courses</h2>
          <p className="text-xs text-ink-muted leading-relaxed">
            {error instanceof Error ? error.message : 'Database connection error. Please try again.'}
          </p>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : data?.courses?.length ? (
        <div className={isFetching ? 'opacity-65 transition-opacity duration-quick ease-in-out' : 'transition-opacity duration-quick ease-in-out'}>
          <LayoutGroup>
            {viewMode === 'list' ? (
              <div className="space-y-4">
                {data.courses.map((course) => (
                  <CourseCard key={course.id} course={course} layoutMode="list" />
                ))}
              </div>
            ) : (
              <MasonryGrid cols={3}>
                {data.courses.map((course) => (
                  <MasonryItem key={course.id}>
                    <CourseCard course={course} layoutMode="grid" />
                  </MasonryItem>
                ))}
              </MasonryGrid>
            )}
          </LayoutGroup>
        </div>
      ) : (
        <EmptyState
          icon={BookOpen}
          title="No courses found"
          description="Try loosening your filters or searching with different keywords."
          action={
            category !== 'All' || level !== 'All' || Boolean(filter) || Boolean(searchParams.get('search')) ? (
              <Button variant="secondary" size="sm" onClick={clearAllFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      )}

      {data?.pagination && data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-edge pt-4">
          <Button variant="secondary" size="sm" className="min-h-[44px]" disabled={page <= 1} onClick={() => updateParam('page', String(page - 1))}>
            <ChevronLeft className="size-4" aria-hidden="true" /> Previous
          </Button>
          <span className="font-mono text-xs text-ink-muted tabular-nums">Page {data.pagination.page} of {data.pagination.totalPages}</span>
          <Button variant="secondary" size="sm" className="min-h-[44px]" disabled={page >= data.pagination.totalPages} onClick={() => updateParam('page', String(page + 1))}>
            Next <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
};

export default CoursesGridPage;
