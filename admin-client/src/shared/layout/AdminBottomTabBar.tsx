import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { CalendarDays, Home, MoreHorizontal, ShieldCheck, Users, Vote } from 'lucide-react';
import type { AdminTab } from './Sidebar';
import { AdminMoreSheet } from './AdminMoreSheet';
import { prefetchAdminRoute } from '@/router/routePrefetch';
import { useOptionalAuth } from '@/context/AuthContext';
import { isTabAllowedForRole } from '@/shared/lib/roles';
import { useKeyboardOpen } from '@/shared/hooks/useKeyboardOpen';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS, MOTION_SPRINGS } from '@/shared/lib/motion';
import type { AdminRole } from '@/types';

export interface AdminBottomTabBarProps {
  activeTab: AdminTab;
  pendingModeration?: number;
  onSelectTab: (tab: AdminTab) => void;
  onLogout?: () => void;
  scrollContainerRef?: React.RefObject<HTMLDivElement>;
  onMoreOpenChange?: (open: boolean) => void;
  userRole?: AdminRole | string | null;
}

interface PrimaryMobileTab {
  id: AdminTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

export const ADMIN_PRIMARY_MOBILE_TABS: PrimaryMobileTab[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Overview', icon: Home },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'moderation', label: 'Queue', icon: ShieldCheck },
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'voting', label: 'Voting', icon: Vote },
];

export function filterPrimaryMobileTabsForRole(
  tabs: PrimaryMobileTab[],
  role?: AdminRole | string | null,
): PrimaryMobileTab[] {
  return tabs.filter((tab) => isTabAllowedForRole(tab.id, role)).slice(0, 4);
}

export const AdminBottomTabBar: React.FC<AdminBottomTabBarProps> = ({
  activeTab,
  pendingModeration = 0,
  onSelectTab,
  onLogout,
  scrollContainerRef,
  onMoreOpenChange,
  userRole,
}) => {
  const auth = useOptionalAuth();
  const effectiveRole = userRole !== undefined ? userRole : (auth?.user?.role ?? null);
  const visiblePrimaryTabs = filterPrimaryMobileTabsForRole(ADMIN_PRIMARY_MOBILE_TABS, effectiveRole);
  const visiblePrimaryTabIds = new Set<AdminTab>(visiblePrimaryTabs.map((t) => t.id));

  const shouldReduce = useReducedMotion();
  const keyboardOpen = useKeyboardOpen();
  const [moreOpen, setMoreOpen] = useState(false);
  const [condensed, setCondensed] = useState(false);
  const lastScrollTop = useRef(0);

  const setMoreSheetOpen = (next: boolean) => {
    setMoreOpen(next);
    onMoreOpenChange?.(next);
  };

  // Scroll-aware compact morph: gently condenses on downward scroll, restores immediately on upward scroll
  useEffect(() => {
    const target = scrollContainerRef?.current;
    if (!target) return undefined;

    const handleScroll = () => {
      const top = target.scrollTop;
      const delta = top - lastScrollTop.current;
      if (top < 64) {
        setCondensed(false);
      } else if (delta > 12) {
        setCondensed(true);
      } else if (delta < -6) {
        setCondensed(false);
      }
      lastScrollTop.current = top;
    };

    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => target.removeEventListener('scroll', handleScroll);
  }, [scrollContainerRef]);

  const isMoreActive = moreOpen || !visiblePrimaryTabIds.has(activeTab);

  return (
    <>
      <AnimatePresence>
        {!keyboardOpen && (
          <motion.nav
            aria-label="Mobile admin navigation"
            initial={shouldReduce ? false : { opacity: 0, y: 20 }}
            animate={{
              opacity: condensed ? 0.92 : 1,
              y: condensed && !shouldReduce ? 2 : 0,
              scale: condensed && !shouldReduce ? 0.985 : 1,
            }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
            transition={
              shouldReduce
                ? { duration: 0 }
                : { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.snappy }
            }
            className="fixed left-[max(0.75rem,var(--safe-area-left))] right-[max(0.75rem,var(--safe-area-right))] bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-sticky md:hidden will-change-transform"
          >
            <LayoutGroup id="admin-mobile-dock">
              <ul className="flex items-stretch gap-1 rounded-[28px] border border-edge-strong/70 bg-surface/85 px-1.5 py-1.5 backdrop-blur-2xl shadow-drawer">
                {visiblePrimaryTabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = !moreOpen && activeTab === tab.id;
                  const showQueueBadge = tab.id === 'moderation' && pendingModeration > 0;

                  return (
                    <li key={tab.id} className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setMoreSheetOpen(false);
                          onSelectTab(tab.id);
                        }}
                        onMouseEnter={() => prefetchAdminRoute(tab.id)}
                        onFocus={() => prefetchAdminRoute(tab.id)}
                        onTouchStart={() => prefetchAdminRoute(tab.id)}
                        aria-current={isActive ? 'page' : undefined}
                        aria-label={
                          showQueueBadge
                            ? `${tab.label} (${pendingModeration} pending)`
                            : tab.label
                        }
                        className={`relative flex min-h-[48px] w-full flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1.5 font-ui text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                          isActive
                            ? 'font-semibold text-brand-soft-text'
                            : 'font-medium text-ink-muted hover:text-ink'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId={shouldReduce ? undefined : 'admin-bottom-tab-active'}
                            aria-hidden="true"
                            transition={shouldReduce ? { duration: 0 } : MOTION_SPRINGS.tab}
                            className="absolute inset-0 rounded-[22px] bg-brand-soft border border-brand/25"
                          />
                        )}
                        <span className="relative z-10 flex items-center justify-center">
                          <Icon
                            className={`h-5 w-5 ${isActive ? 'text-brand' : 'text-current'}`}
                            aria-hidden="true"
                          />
                          {showQueueBadge && (
                            <span
                              aria-hidden="true"
                              className="absolute -right-2.5 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-brand px-1 font-mono text-xs font-bold tabular-nums text-on-primary ring-2 ring-surface"
                            >
                              {pendingModeration > 99 ? '99+' : pendingModeration}
                            </span>
                          )}
                        </span>
                        <span className="relative z-10 truncate max-w-full leading-none mt-0.5">
                          {tab.label}
                        </span>
                      </button>
                    </li>
                  );
                })}

                {/* More Sheet Trigger */}
                <li className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMoreSheetOpen(!moreOpen)}
                    aria-expanded={moreOpen}
                    aria-haspopup="dialog"
                    aria-label="More admin modules"
                    className={`relative flex min-h-[48px] w-full flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1.5 font-ui text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                      isMoreActive
                        ? 'font-semibold text-brand-soft-text'
                        : 'font-medium text-ink-muted hover:text-ink'
                    }`}
                  >
                    {isMoreActive && (
                      <motion.span
                        layoutId={shouldReduce ? undefined : 'admin-bottom-tab-active'}
                        aria-hidden="true"
                        transition={shouldReduce ? { duration: 0 } : MOTION_SPRINGS.tab}
                        className="absolute inset-0 rounded-[22px] bg-brand-soft border border-brand/25"
                      />
                    )}
                    <span className="relative z-10 flex items-center justify-center">
                      <MoreHorizontal
                        className={`h-5 w-5 ${isMoreActive ? 'text-brand' : 'text-current'}`}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="relative z-10 truncate max-w-full leading-none mt-0.5">
                      More
                    </span>
                  </button>
                </li>
              </ul>
            </LayoutGroup>
          </motion.nav>
        )}
      </AnimatePresence>

      <AdminMoreSheet
        open={moreOpen}
        activeTab={activeTab}
        onClose={() => setMoreSheetOpen(false)}
        onSelectTab={onSelectTab}
        onLogout={onLogout}
        userRole={effectiveRole}
      />
    </>
  );
};
