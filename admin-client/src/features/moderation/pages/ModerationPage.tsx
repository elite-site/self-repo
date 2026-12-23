import React from 'react';
import { Loader2, AlertCircle, Inbox, ShieldCheck } from 'lucide-react';
import { useModeration } from '../hooks/useModeration';
import { ModerationHeader } from '../components/ModerationHeader';
import { ModerationFilterTabs } from '../components/ModerationFilterTabs';
import { ModerationQueueTable } from '../components/ModerationQueueTable';
import { GithubProjectsTable } from '../components/GithubProjectsTable';
import { ModerationReviewModal } from '../components/ModerationReviewModal';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import { CountUpNumber } from '@/shared/motion';

export const ModerationPage: React.FC = () => {
  const {
    items,
    setItems,
    githubProjects,
    canViewGithub,
    githubLoading,
    githubError,
    loading,
    error,
    activeTab,
    setActiveTab,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    sortField,
    sortDirection,
    toggleSort,
    resetFilters,
    currentPage,
    setCurrentPage,
    PAGE_SIZE,
    totalPages,
    paginatedItems,
    filteredItems,
    counts,
    setSelectedItemId,
    selectedItem,
    selectedIndex,
    toast,
    setToast,
    showToast,
    fetchItems,
    typeKeyFor,
    getDriveWatchUrl,
  } = useModeration();

  return (
    <div className="space-y-8 text-left">
      {/* 1. ASYMMETRICAL QUEUE STATUS & FILTER CONTROLS */}
      <AsymGrid>
        <AsymFeatured cols={8}>
          <ModerationHeader
            toast={toast}
            loading={loading}
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            onDismissToast={() => setToast(null)}
            onRefresh={fetchItems}
            onSearchChange={setSearchQuery}
            onStatusFilterChange={setStatusFilter}
          />
        </AsymFeatured>

        <AsymSide cols={4}>
          <AsymAccent className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-brand text-on-primary shadow-xs">
                  <ShieldCheck size={13} />
                  Queue Control
                </span>
                <span className="text-xs font-mono font-semibold text-brand-soft-text">
                  <CountUpNumber value={counts.all} /> Total
                </span>
              </div>
              <h2 className="font-display text-base font-bold text-ink">Artifact Verification Pipeline</h2>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Review submissions for quality, authenticity, and compliance with SASI IT department guidelines.
              </p>
              <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-brand/20 text-xs">
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Videos &amp; Resumes</span>
                  <span className="font-mono font-bold text-ink text-sm tabular-nums">
                    <CountUpNumber value={counts.videos + counts.resumes} />
                  </span>
                </div>
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Projects &amp; Awards</span>
                  <span className="font-mono font-bold text-ink text-sm tabular-nums">
                    <CountUpNumber value={counts.projects + counts.certificates + counts.achievements} />
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 pt-2 flex items-center justify-between text-xs text-ink-muted">
              <span>Status: <strong className="text-ink">{statusFilter}</strong></span>
              <span className="font-mono tabular-nums">
                Showing: <strong className="text-ink"><CountUpNumber value={filteredItems.length} /></strong> items
              </span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. PILL / CHIP FILTER BAR */}
      <ModerationFilterTabs
        activeTab={activeTab}
        counts={counts}
        onTabChange={setActiveTab}
        showGithubTab={canViewGithub}
      />

      {/* 3. RESPONSIVE TABLE VIEW */}
      {activeTab === 'github-projects' ? (
        githubLoading ? (
          <div className="flex flex-col items-center justify-center h-64 surface-sunken rounded-xl gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-brand" />
            <p className="text-sm text-ink-muted font-medium">Loading showcased GitHub projects…</p>
          </div>
        ) : githubError ? (
          <div className="flex flex-col items-center justify-center h-64 surface-sunken rounded-xl gap-3 text-center p-6">
            <AlertCircle className="w-8 h-8 text-status-rejected" />
            <p className="text-sm text-ink-muted">{githubError}</p>
            <button
              type="button"
              onClick={() => void fetchItems()}
              className="btn btn-secondary min-h-[44px] px-4 text-xs"
            >
              Retry
            </button>
          </div>
        ) : (
          <GithubProjectsTable githubProjects={githubProjects} />
        )
      ) : loading && items.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 surface-sunken rounded-xl gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-brand" />
          <p className="text-sm text-ink-muted font-medium">Loading moderation items…</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center h-64 surface-sunken rounded-xl gap-3 text-center p-6">
          <AlertCircle className="w-8 h-8 text-status-rejected" />
          <p className="text-sm text-ink-muted">{error}</p>
          <button
            type="button"
            onClick={fetchItems}
            className="btn btn-secondary min-h-[44px] text-sm cursor-pointer shadow-xs"
          >
            Try again
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 surface-sunken rounded-xl gap-3 text-center p-6">
          <Inbox className="w-12 h-12 text-ink-muted" />
          <p className="text-base font-semibold text-ink">Queue is clear</p>
          <p className="text-sm text-ink-muted max-w-md">
            No submissions matching your current filters require moderation right now.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="btn btn-secondary min-h-[40px] px-4 text-xs font-semibold cursor-pointer"
          >
            Show all
          </button>
        </div>
      ) : (
        <ModerationQueueTable
          paginatedItems={paginatedItems}
          filteredCount={filteredItems.length}
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={PAGE_SIZE}
          searchQuery={searchQuery}
          statusFilter={statusFilter}
          sortField={sortField}
          sortDirection={sortDirection}
          onSearchChange={setSearchQuery}
          onStatusFilterChange={setStatusFilter}
          onToggleSort={toggleSort}
          onResetFilters={resetFilters}
          onSelect={(id) => setSelectedItemId(id)}
          onPageChange={setCurrentPage}
        />
      )}

      {selectedItem && (
        <ModerationReviewModal
          selectedItem={selectedItem}
          filteredItems={filteredItems}
          selectedIndex={selectedIndex}
          typeKeyFor={typeKeyFor}
          onClose={() => setSelectedItemId(null)}
          onSelectItem={(id) => setSelectedItemId(id)}
          onUpdateItems={(updater) => setItems(updater)}
          showToast={showToast}
          getDriveWatchUrl={getDriveWatchUrl}
        />
      )}
    </div>
  );
};

export default ModerationPage;
