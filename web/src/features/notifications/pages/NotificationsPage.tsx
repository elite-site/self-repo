import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Loader2, CheckCheck, AlertCircle, RefreshCw, ChevronRight, Inbox } from 'lucide-react';
import { SkeletonListPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { CountUpNumber, KineticHeading, MorphActionButton } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS, transitionReduced } from '@/shared/lib/motion';
import { useNotifications } from '../hooks/useNotifications';
import { NotificationItem, NotificationFilters } from '../components';

export const NotificationsPage: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const {
    unreadCount,
    hasMore,
    loading,
    isFetching,
    loadingMore,
    deletingId,
    error,
    activeFilter,
    setActiveFilter,
    markingAll,
    filteredNotifs,
    loadNotifications,
    handleLoadMore,
    handleMarkAllRead,
    handleDeleteNotification,
    handleNotificationClick,
  } = useNotifications();

  if (loading) {
    return <SkeletonListPage label="Loading notifications" rows={5} />;
  }

  return (
    <div className="space-y-8 text-left max-w-6xl mx-auto pb-12">
      {/* 1. ASYMMETRICAL FILTER & SUMMARY HEADER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <KineticHeading
                    as="h1"
                    indexLabel="10"
                    kicker="Portal Inbox"
                    className="text-2xl sm:text-4xl font-bold text-ink"
                  >
                    Notification Inbox
                  </KineticHeading>
                  {unreadCount > 0 && (
                    <span className="badge badge-brand font-mono tabular-nums">
                      <CountUpNumber value={unreadCount} duration={0.35} suffix=" Unread" />
                    </span>
                  )}
                </div>
                <p className="text-body-sm text-ink-secondary">
                  Announcements, event confirmations, change request decisions, and system alerts.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                {unreadCount > 0 && (
                  <MorphActionButton
                    status={markingAll ? 'loading' : 'idle'}
                    variant="secondary"
                    onClick={handleMarkAllRead}
                    disabled={markingAll}
                    label="Mark All Read"
                    loadingLabel="Marking"
                    icon={<CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                    aria-label={markingAll ? 'Marking all as read' : `Mark all ${unreadCount} notifications as read`}
                    className="text-xs px-4"
                  />
                )}

                <button
                  type="button"
                  onClick={() => void loadNotifications()}
                  disabled={isFetching}
                  aria-busy={isFetching}
                  className="btn btn-ghost p-2.5 min-h-[44px] min-w-[44px] rounded-xl transition-colors"
                  aria-label="Refresh notifications"
                >
                  <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
                </button>
              </div>
            </div>

            <NotificationFilters
              activeFilter={activeFilter}
              unreadCount={unreadCount}
              onFilterChange={setActiveFilter}
            />
          </div>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                  <Inbox size={16} className="text-brand shrink-0" aria-hidden="true" />
                  <span>Inbox Summary</span>
                </h2>
                <span className="badge badge-brand text-label-xs font-mono tabular-nums">
                  <CountUpNumber value={unreadCount} duration={0.35} suffix=" New" />
                </span>
              </div>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Clicking any item routes directly to the relevant event, submission feedback, or election ballot.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-brand/20 font-mono text-label-xs text-ink-muted tabular-nums">
              <span>Showing <CountUpNumber value={filteredNotifs.length} duration={0.35} /> notifications</span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {error && (
        <div
          className="surface-sunken border border-status-rejected bg-status-bg-rejected text-status-rejected text-body-sm flex items-center justify-between p-4 rounded-2xl gap-3"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadNotifications()}
            className="text-label-sm font-semibold underline cursor-pointer min-h-[44px] px-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. NOTIFICATION CARDS GRID */}
      {filteredNotifs.length === 0 ? (
        <div className="surface text-center py-16 px-4 rounded-2xl border border-edge">
          <div className="w-12 h-12 rounded-full bg-brand-soft flex items-center justify-center mx-auto mb-4">
            <Bell className="w-6 h-6 text-brand" aria-hidden="true" />
          </div>
          <h3 className="text-body-lg font-bold text-ink font-heading">No notifications to display</h3>
          <p className="text-body-sm text-ink-secondary mt-1 max-w-sm mx-auto">
            You're all caught up! New updates from faculty, moderation, or event registrations will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AnimatePresence initial={false}>
            {filteredNotifs.map((n, index) => (
              <motion.div
                key={n.id}
                layout={!shouldReduce}
                initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={
                  shouldReduce
                    ? transitionReduced
                    : {
                        duration: MOTION_DURATIONS.normal,
                        delay: Math.min(index * 0.04, 0.24),
                        ease: MOTION_EASINGS.snappy,
                      }
                }
                className="surface rounded-2xl border border-edge overflow-hidden hover:border-edge-strong hover:shadow-card-hover transition-colors"
              >
                <NotificationItem
                  notification={n}
                  onClick={handleNotificationClick}
                  onDelete={handleDeleteNotification}
                  deletingId={deletingId}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {hasMore && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="btn btn-secondary min-h-[44px] px-6"
            aria-busy={loadingMore}
          >
            {loadingMore ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 rotate-90" aria-hidden="true" />
            )}
            <span>{loadingMore ? 'Loading…' : 'Load more'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
