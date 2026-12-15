import React from 'react';
import { FolderOpen, Sparkles } from 'lucide-react';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { ErrorState } from '@/shared/ui/ErrorState';
import { EmptyState } from '@/shared/ui/EmptyState';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import { CountUpNumber, KineticHeading } from '@/shared/motion';
import { useResources } from '../hooks/useResources';
import { SemesterTabs } from '../components/SemesterTabs';
import { ResourcesFilterBar } from '../components/ResourcesFilterBar';
import { SubjectCard } from '../components/SubjectCard';

export const ResourcesPage: React.FC = () => {
  const {
    allowedSemesters,
    selectedSemester,
    setSelectedSemester,
    selectedType,
    setSelectedType,
    searchQuery,
    setSearchQuery,
    groupedBySubject,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useResources();

  if (isLoading && !groupedBySubject.length) {
    return <SkeletonPage label="Loading study resources" cards={3} rows={3} />;
  }

  const totalMaterials = groupedBySubject.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className="space-y-8 text-left max-w-6xl mx-auto pb-12 select-none" role="main">
      {/* 1. ASYMMETRIC RESOURCE HERO */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <header className="space-y-2">
            <KineticHeading
              as="h1"
              indexLabel="09"
              kicker="Academic Library"
              className="text-2xl sm:text-4xl font-bold text-ink"
            >
              Study Resources
            </KineticHeading>
            <p className="text-body-md text-ink-secondary max-w-xl">
              Verified lecture notes, presentation decks, past question papers, and lab manuals.
            </p>
          </header>

          <div className="space-y-3 pt-2">
            {/* Semester Navigation Tabs */}
            <SemesterTabs
              allowedSemesters={allowedSemesters}
              selectedSemester={selectedSemester}
              onSelectSemester={setSelectedSemester}
            />

            {/* Filter and Search Controls */}
            <ResourcesFilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedType={selectedType}
              onTypeChange={setSelectedType}
            />
          </div>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                  <Sparkles size={16} className="text-brand shrink-0" aria-hidden="true" />
                  <span>Resource Spotlight</span>
                </h2>
                <span className="badge badge-brand text-[11px] tabular-nums">
                  Semester {selectedSemester}
                </span>
              </div>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Study materials are reviewed by faculty for curriculum alignment and exam preparation.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 text-label-xs font-mono text-ink-secondary tabular-nums">
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">Subjects</div>
                  <div className="font-bold text-ink text-sm mt-0.5">
                    <CountUpNumber value={groupedBySubject.length} duration={0.45} />
                  </div>
                </div>
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">Documents</div>
                  <div className="font-bold text-ink text-sm mt-0.5">
                    <CountUpNumber value={totalMaterials} duration={0.45} />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-brand/20 flex items-center justify-between text-label-xs text-ink-muted">
              <span>Verified Department Notes</span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* Error state */}
      {isError && (
        <ErrorState
          title="Could not load resources"
          message={error || 'An error occurred while fetching study materials. Please try again.'}
          onRetry={refetch}
        />
      )}

      {/* 2. MASONRY RESOURCE CARDS */}
      <div className={`transition-opacity duration-200 ${isFetching ? 'opacity-60' : 'opacity-100'}`}>
        {groupedBySubject.length > 0 ? (
          <MasonryGrid cols={2}>
            {groupedBySubject.map((group) => (
              <MasonryItem key={group.subject}>
                <SubjectCard
                  subject={group.subject}
                  items={group.items}
                />
              </MasonryItem>
            ))}
          </MasonryGrid>
        ) : (
          <EmptyState
            icon={FolderOpen}
            title="No materials uploaded yet for this semester"
            description={
              searchQuery || selectedType !== 'ALL'
                ? 'No resources match your search criteria. Try clearing the filter or search term.'
                : `Semester ${selectedSemester} study materials are currently being prepared and curated by department coordinators.`
            }
            action={
              searchQuery || selectedType !== 'ALL' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedType('ALL');
                  }}
                  className="btn btn-secondary text-sm min-h-[44px]"
                >
                  Clear all filters
                </button>
              ) : undefined
            }
          />
        )}
      </div>
    </div>
  );
};

export default ResourcesPage;

