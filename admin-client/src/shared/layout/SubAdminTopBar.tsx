import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Inbox,
  LogOut,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import type { AdminStats, AdminUser } from '@/types';
import type { AdminTab } from './Sidebar';
import { useTheme, type ThemeMode } from '@/context/ThemeContext';
import { useOptionalAuth } from '@/context/AuthContext';
import { BrandLogo } from '@/shared/ui/BrandLogo';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import {
  getAdminRoleLabel,
  getDefaultPathForRole,
  isTabAllowedForRole,
} from '@/shared/lib/roles';
import { prefetchAdminRoute } from '@/router/routePrefetch';
import { findSubAdminCategoryForTab, getVisibleSubAdminCategories } from './subAdminNav';

export interface SubAdminTopBarProps {
  user?: AdminUser | null;
  portalStats?: AdminStats | null;
  activeTab: AdminTab;
  onLogout?: () => void;
}

const UNDERLINE_TRANSITION = { duration: 0.26, ease: [0.4, 0, 0.2, 1] } as const;

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: React.FC<{ className?: string }> }[] = [
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
  { mode: 'system', label: 'System', icon: Monitor },
];

/**
 * Student-portal-style sticky top navigation bar for all sub-admin roles
 * (`ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`).
 *
 * `SUPER_ADMIN` continues to use the control-studio `Sidebar` + `AdminHeader` shell.
 */
export const SubAdminTopBar: React.FC<SubAdminTopBarProps> = ({
  user,
  portalStats = null,
  activeTab,
  onLogout,
}) => {
  const auth = useOptionalAuth();
  const effectiveUser = user !== undefined ? user : (auth?.user ?? null);
  const role = effectiveUser?.role ?? null;
  const canViewModeration = isTabAllowedForRole('moderation', role);
  const roleLabel = getAdminRoleLabel(role);
  const displayName = effectiveUser?.username || effectiveUser?.email?.split('@')[0] || roleLabel;
  const defaultPath = getDefaultPathForRole(role);

  const visibleCategories = getVisibleSubAdminCategories(role);
  const activeCategory = findSubAdminCategoryForTab(activeTab, role);
  const pendingModeration = portalStats?.portal?.pendingModeration || 0;
  const hasAlerts = canViewModeration && pendingModeration > 0;

  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const shouldReduce = useReducedMotion();

  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);

  const themeRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifDropdownOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setThemeDropdownOpen(false);
        setNotifDropdownOpen(false);
        setAccountDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const dropdownMotionProps = shouldReduce
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.08 } },
        exit: { opacity: 0, transition: { duration: 0.06 } },
      }
    : {
        initial: { opacity: 0, scale: 0.96, y: -4 },
        animate: {
          opacity: 1,
          scale: 1,
          y: 0,
          transition: { duration: MOTION_DURATIONS.quick, ease: MOTION_EASINGS.snappy },
        },
        exit: {
          opacity: 0,
          scale: 0.96,
          y: -4,
          transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASINGS.in },
        },
      };

  const renderThemeIcon = (m: ThemeMode) => {
    if (m === 'dark') return <Moon size={16} strokeWidth={1.75} aria-hidden="true" />;
    if (m === 'light') return <Sun size={16} strokeWidth={1.75} aria-hidden="true" />;
    return <Monitor size={16} strokeWidth={1.75} aria-hidden="true" />;
  };

  return (
    <header className="sticky top-0 z-sticky safe-area-pt transform-gpu will-change-transform border-b border-edge/80 bg-surface/95 backdrop-blur-sm transition-colors">
      <div className="mx-auto flex h-14 w-full max-w-canvas items-center gap-4 px-4 sm:px-6 md:px-8">
        {/* LEFT: ELITE brand lockup + role label */}
        <Link
          to={defaultPath}
          className="flex shrink-0 items-center gap-2 rounded-full py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <BrandLogo alt="ELITE" size={28} className="size-7 object-contain" />
          <span className="truncate font-heading text-label-lg font-extrabold tracking-tight text-ink">
            ELITE
          </span>
          <span className="hidden truncate rounded-full border border-brand/25 bg-brand-soft px-2 py-0.5 font-mono text-label-xs font-semibold uppercase tracking-[0.1em] text-brand-soft-text sm:inline-flex">
            {roleLabel}
          </span>
        </Link>

        {/* CENTER: Expanded clean category links with smooth underline indicator */}
        <nav
          aria-label="Primary"
          className="mx-auto hidden min-w-0 items-center gap-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] md:flex [&::-webkit-scrollbar]:hidden lg:gap-2"
        >
          {visibleCategories.map((category) => {
            const active = activeCategory?.id === category.id;
            const showModerationBadge = category.id === 'moderation' && pendingModeration > 0;

            return (
              <NavLink
                key={category.id}
                to={`/admin/${category.targetTab}`}
                onMouseEnter={() => prefetchAdminRoute(category.targetTab)}
                onFocus={() => prefetchAdminRoute(category.targetTab)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-14 shrink-0 items-center gap-1.5 px-2.5 font-ui text-label-md transition-colors duration-quick ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring lg:px-3 ${
                  active ? 'font-semibold text-ink' : 'font-medium text-ink-secondary hover:text-ink'
                }`}
              >
                <span>{category.topBarLabel}</span>
                {showModerationBadge && (
                  <span
                    className="rounded-full bg-brand px-1.5 py-0.5 font-mono text-label-xs font-bold leading-none tabular-nums text-on-primary"
                    aria-label={`${pendingModeration} pending`}
                  >
                    {pendingModeration > 99 ? '99+' : pendingModeration}
                  </span>
                )}
                {active ? (
                  shouldReduce ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-brand lg:inset-x-3"
                    />
                  ) : (
                    <motion.span
                      layoutId="subadmin-topbar-active-underline"
                      aria-hidden="true"
                      transition={UNDERLINE_TRANSITION}
                      className="pointer-events-none absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-brand lg:inset-x-3"
                    />
                  )
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        {/* RIGHT: Circular utility cluster matching student TopBar */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 md:ml-0">
          {/* Theme selector */}
          <div className="relative" ref={themeRef}>
            <button
              type="button"
              onClick={() => {
                setThemeDropdownOpen((prev) => !prev);
                setNotifDropdownOpen(false);
                setAccountDropdownOpen(false);
              }}
              aria-label="Theme selector"
              aria-expanded={themeDropdownOpen}
              aria-haspopup="menu"
              title="Switch theme"
              className="flex size-11 shrink-0 items-center justify-center rounded-full border border-edge bg-surface-sunken/70 text-ink-secondary transition-colors duration-quick ease-in-out hover:border-edge-strong hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface md:size-10 cursor-pointer"
            >
              {renderThemeIcon(theme)}
            </button>

            <AnimatePresence>
              {themeDropdownOpen && (
                <motion.div
                  {...dropdownMotionProps}
                  role="menu"
                  className="absolute right-0 mt-2 w-40 origin-top-right overflow-hidden rounded-2xl border border-edge bg-surface p-1.5 shadow-modal z-overlay"
                >
                  {THEME_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setTheme(opt.mode);
                          setThemeDropdownOpen(false);
                        }}
                        className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-brand-soft text-brand-soft-text'
                            : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink'
                        }`}
                      >
                        <Icon className="h-4 w-4 text-brand" aria-hidden="true" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Notifications bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifDropdownOpen((prev) => !prev);
                setThemeDropdownOpen(false);
                setAccountDropdownOpen(false);
              }}
              aria-label={hasAlerts ? `Notifications, ${pendingModeration} pending` : 'Notifications'}
              aria-expanded={notifDropdownOpen}
              aria-haspopup="menu"
              title="Notifications"
              className="relative flex size-11 shrink-0 items-center justify-center rounded-full border border-edge bg-surface-sunken/70 text-ink-secondary transition-colors duration-quick ease-in-out hover:border-edge-strong hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface md:size-10 cursor-pointer"
            >
              <Bell size={16} strokeWidth={1.75} aria-hidden="true" />
              {hasAlerts && (
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -top-0.5 inline-flex items-center justify-center rounded-full bg-brand px-1.5 py-0.5 font-mono text-label-xs font-bold leading-none tabular-nums text-on-primary ring-2 ring-surface"
                >
                  {pendingModeration > 99 ? '99+' : pendingModeration}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notifDropdownOpen && (
                <motion.div
                  {...dropdownMotionProps}
                  role="menu"
                  className="fixed inset-x-3 top-[calc(3.75rem+var(--safe-area-top))] mx-auto max-w-sm origin-top-right overflow-hidden rounded-2xl border border-edge bg-surface text-left shadow-modal z-overlay sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mx-0 sm:mt-2 sm:w-96 sm:max-w-none"
                >
                  <div className="flex items-center justify-between border-b border-edge bg-surface-sunken px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-ui text-xs font-semibold text-ink">Alerts</span>
                      {hasAlerts && (
                        <span className="rounded-full bg-brand-soft px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-brand-soft-text">
                          {pendingModeration} pending
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifDropdownOpen(false)}
                      className="min-h-[44px] sm:min-h-[36px] px-2 text-xs font-semibold text-ink-muted hover:text-ink cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>

                  <div className="max-h-72 divide-y divide-edge overflow-y-auto">
                    {hasAlerts && (
                      <div
                        role="menuitem"
                        tabIndex={0}
                        onClick={() => {
                          setNotifDropdownOpen(false);
                          navigate('/admin/moderation');
                        }}
                        onMouseEnter={() => prefetchAdminRoute('moderation')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            setNotifDropdownOpen(false);
                            navigate('/admin/moderation');
                          }
                        }}
                        className="flex cursor-pointer items-start gap-3 p-4 transition-colors hover:bg-surface-sunken"
                      >
                        <div className="shrink-0 rounded-xl bg-status-bg-pending p-2 text-status-pending">
                          <AlertCircle className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-ink">Moderation Queue Required</h4>
                          <p className="mt-0.5 text-xs leading-snug text-ink-muted">
                            <span className="font-mono font-semibold tabular-nums text-ink">
                              {pendingModeration}
                            </span>{' '}
                            student submission{pendingModeration > 1 ? 's' : ''} awaiting review.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-3 p-4">
                      <div className="shrink-0 rounded-xl bg-status-bg-approved p-2 text-status-approved">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-ink">System Operational</h4>
                        <p className="mt-0.5 text-xs leading-snug text-ink-muted">
                          Portal services and review queues are running normally.
                        </p>
                      </div>
                    </div>

                    {!hasAlerts && (
                      <div className="px-4 py-6 text-center">
                        <Inbox className="mx-auto mb-2 h-8 w-8 text-ink-muted" aria-hidden="true" />
                        <div className="text-xs font-bold text-ink">You&apos;re all caught up.</div>
                        <div className="mt-0.5 text-xs text-ink-muted">
                          No pending moderation alerts right now.
                        </div>
                      </div>
                    )}
                  </div>

                  {canViewModeration && (
                    <div className="border-t border-edge bg-surface-sunken p-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifDropdownOpen(false);
                          navigate('/admin/moderation');
                        }}
                        onMouseEnter={() => prefetchAdminRoute('moderation')}
                        className="min-h-[44px] sm:min-h-[36px] cursor-pointer px-3 text-xs font-bold text-brand hover:underline"
                      >
                        Open Moderation Queue →
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Account menu pill */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => {
                setAccountDropdownOpen((prev) => !prev);
                setThemeDropdownOpen(false);
                setNotifDropdownOpen(false);
              }}
              aria-label={`Account menu for ${displayName}`}
              aria-expanded={accountDropdownOpen}
              aria-haspopup="menu"
              className="ml-1 flex min-h-11 items-center gap-2 rounded-full border border-edge bg-surface-sunken/70 px-1.5 py-1 pr-2.5 transition-colors duration-quick ease-in-out hover:border-edge-strong hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface md:min-h-10 cursor-pointer"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-brand/30 bg-brand-soft text-brand">
                <User size={15} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="hidden max-w-28 truncate font-ui text-label-md font-semibold text-ink lg:inline">
                {displayName}
              </span>
              <ChevronDown
                size={14}
                strokeWidth={1.75}
                className={`hidden text-ink-muted transition-transform duration-quick lg:inline ${
                  accountDropdownOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence>
              {accountDropdownOpen && (
                <motion.div
                  {...dropdownMotionProps}
                  role="menu"
                  className="absolute right-0 mt-2 min-w-56 origin-top-right rounded-2xl border border-edge bg-surface p-1.5 text-left shadow-modal z-overlay"
                >
                  <div className="px-3 py-2">
                    <span className="block truncate font-ui text-label-md font-semibold text-ink">
                      {displayName}
                    </span>
                    <span className="block truncate font-mono text-label-sm text-ink-muted">
                      {effectiveUser?.email || ''}
                    </span>
                    <span className="mt-1 inline-flex rounded-full border border-brand/25 bg-brand-soft px-2 py-0.5 font-mono text-label-xs font-semibold uppercase tracking-wider text-brand-soft-text">
                      {roleLabel}
                    </span>
                  </div>

                  {canViewModeration && (
                    <>
                      <div className="my-1 h-px bg-edge" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountDropdownOpen(false);
                          navigate('/admin/moderation');
                        }}
                        onMouseEnter={() => prefetchAdminRoute('moderation')}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 font-ui text-label-lg text-ink-secondary transition-colors hover:bg-surface-sunken hover:text-ink cursor-pointer"
                      >
                        <ShieldCheck size={16} strokeWidth={1.75} className="text-brand" aria-hidden="true" />
                        <span>Moderation Queue</span>
                      </button>
                    </>
                  )}

                  {onLogout && (
                    <>
                      <div className="my-1 h-px bg-edge" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountDropdownOpen(false);
                          onLogout();
                        }}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 font-ui text-label-lg font-semibold text-status-rejected transition-colors hover:bg-status-bg-rejected cursor-pointer"
                      >
                        <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};
