import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { prefetchAdminRoute } from '@/router/routePrefetch';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import { CountUpNumber } from '@/shared/motion';
import {
  Bell,
  User,
  Menu,
  Sun,
  Moon,
  Monitor,
  ChevronDown,
  ShieldCheck,
  Settings,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Inbox,
} from 'lucide-react';
import { AdminUser, AdminStats } from '@/types';
import { useTheme, ThemeMode } from '@/context/ThemeContext';
import { useOptionalAuth } from '@/context/AuthContext';
import { getAdminRoleLabel, isTabAllowedForRole } from '@/shared/lib/roles';

interface AdminHeaderProps {
  user?: AdminUser | null;
  portalStats?: AdminStats | null;
  onToggleMobileSidebar?: () => void;
  onLogout?: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  user,
  portalStats = null,
  onToggleMobileSidebar,
  onLogout,
}) => {
  const auth = useOptionalAuth();
  const effectiveUser = user !== undefined ? user : (auth?.user ?? null);
  const canViewModeration = isTabAllowedForRole('moderation', effectiveUser?.role);
  const canViewSettings = isTabAllowedForRole('settings', effectiveUser?.role);

  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const navigate = useNavigate();
  const shouldReduce = useReducedMotion();

  const { theme, setTheme } = useTheme();

  const themeRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click or Escape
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

  const getThemeIcon = (m: ThemeMode) => {
    if (m === 'dark') return <Moon className="w-4 h-4 text-brand" />;
    if (m === 'light') return <Sun className="w-4 h-4 text-brand" />;
    return <Monitor className="w-4 h-4 text-brand" />;
  };

  const pendingModeration = portalStats?.portal?.pendingModeration || 0;
  const hasAlerts = pendingModeration > 0;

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

  return (
    <header className="w-full safe-area-pt transform-gpu will-change-transform bg-surface/95 backdrop-blur-sm border-b border-edge sticky top-0 z-sticky transition-colors">
      <div className="h-16 px-4 sm:px-8 flex items-center justify-between gap-2">
        {/* LEFT: MOBILE SIDEBAR TRIGGER & LIVE TELEMETRY PILL */}
        <div className="flex items-center gap-3 min-w-0">
          {onToggleMobileSidebar && (
            <button
              type="button"
              onClick={onToggleMobileSidebar}
              className="md:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg bg-surface-sunken hover:bg-surface-inset text-ink-secondary transition-colors cursor-pointer"
              aria-label="Open sidebar"
            >
              <Menu strokeWidth={1.75} className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
          <AnimatePresence initial={false}>
            {hasAlerts && (
              <motion.button
                key="pending-moderation-pill"
                type="button"
                initial={shouldReduce ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                transition={
                  shouldReduce
                    ? { duration: 0 }
                    : { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.snappy }
                }
                onClick={() => navigate('/admin/moderation')}
                onMouseEnter={() => prefetchAdminRoute('moderation')}
                className="hidden sm:inline-flex items-center gap-2 min-h-[36px] px-3 py-1 rounded-full bg-brand-soft border border-brand/25 text-brand-soft-text text-xs font-medium hover:border-brand/50 transition-colors cursor-pointer"
              >
                <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                  {!shouldReduce && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand opacity-65" />
                  )}
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-brand" />
                </span>
                <CountUpNumber value={pendingModeration} className="font-semibold" />
                <span>pending review</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* RIGHT: THEME TOGGLE, NOTIFICATIONS & USER PROFILE BADGE */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* 1. Theme Selector Dropdown */}
          <div className="relative" ref={themeRef}>
            <button
              type="button"
              onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
              className="min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-sunken border border-edge hover:bg-surface-inset text-ink transition-colors cursor-pointer text-xs font-medium"
              title="Switch Theme"
              aria-expanded={themeDropdownOpen}
              aria-haspopup="menu"
              aria-label="Theme selector"
            >
              {getThemeIcon(theme)}
              <span className="capitalize hidden md:inline">{theme}</span>
              <ChevronDown className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            </button>

            <AnimatePresence>
              {themeDropdownOpen && (
                <motion.div
                  {...dropdownMotionProps}
                  className="absolute right-0 mt-2 w-40 bg-surface border border-edge rounded-xl shadow-raised z-overlay py-1.5 overflow-hidden origin-top-right"
                  role="menu"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('light');
                      setThemeDropdownOpen(false);
                    }}
                    role="menuitem"
                    className={`w-full min-h-[40px] px-3.5 py-2 text-left text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                      theme === 'light'
                        ? 'bg-brand-soft text-brand-soft-text'
                        : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink'
                    }`}
                  >
                    <Sun className="w-4 h-4 text-brand" aria-hidden="true" />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('dark');
                      setThemeDropdownOpen(false);
                    }}
                    role="menuitem"
                    className={`w-full min-h-[40px] px-3.5 py-2 text-left text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                      theme === 'dark'
                        ? 'bg-brand-soft text-brand-soft-text'
                        : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink'
                    }`}
                  >
                    <Moon className="w-4 h-4 text-brand" aria-hidden="true" />
                    <span>Dark</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('system');
                      setThemeDropdownOpen(false);
                    }}
                    role="menuitem"
                    className={`w-full min-h-[40px] px-3.5 py-2 text-left text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                      theme === 'system'
                        ? 'bg-brand-soft text-brand-soft-text'
                        : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink'
                    }`}
                  >
                    <Monitor className="w-4 h-4 text-brand" aria-hidden="true" />
                    <span>System</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 2. Interactive Notifications Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
              className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-sunken transition-colors cursor-pointer"
              title="System Alerts & Notifications"
              aria-expanded={notifDropdownOpen}
              aria-haspopup="menu"
              aria-label="Notifications"
            >
              <Bell strokeWidth={1.75} className="w-5 h-5" aria-hidden="true" />
              {hasAlerts && (
                <span
                  className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 inline-flex items-center justify-center rounded-full bg-brand text-on-primary font-mono tabular-nums text-xs font-bold ring-2 ring-surface"
                  aria-label={`${pendingModeration} pending moderation items`}
                >
                  {pendingModeration > 99 ? '99+' : pendingModeration}
                </span>
              )}
            </button>

            {/* Admin Notifications Dropdown */}
            <AnimatePresence>
              {notifDropdownOpen && (
                <motion.div
                  {...dropdownMotionProps}
                  className="fixed inset-x-3 top-[calc(4.25rem+var(--safe-area-top))] max-w-sm mx-auto sm:mx-0 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96 sm:max-w-none bg-surface border border-edge rounded-xl shadow-raised z-overlay overflow-hidden text-left origin-top-right"
                  role="menu"
                >
                  <div className="px-4 py-3 border-b border-edge flex items-center justify-between bg-surface-sunken">
                    <div className="flex items-center gap-2">
                      <span className="font-ui text-xs font-semibold text-ink">
                        Admin alerts
                      </span>
                      {pendingModeration > 0 && (
                        <span className="text-xs font-mono tabular-nums font-semibold bg-brand-soft text-brand-soft-text px-2 py-0.5 rounded-full">
                          {pendingModeration} pending
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifDropdownOpen(false)}
                      className="text-xs font-semibold text-ink-muted hover:text-ink min-h-[44px] sm:min-h-[36px] px-2 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-edge">
                    {pendingModeration > 0 ? (
                      <div
                        onClick={() => {
                          setNotifDropdownOpen(false);
                          navigate('/admin/moderation');
                        }}
                        onMouseEnter={() => prefetchAdminRoute('moderation')}
                        className="p-4 hover:bg-surface-sunken transition-colors cursor-pointer flex items-start gap-3"
                        role="menuitem"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            setNotifDropdownOpen(false);
                            navigate('/admin/moderation');
                          }
                        }}
                      >
                        <div className="p-2 rounded-xl bg-status-bg-pending text-status-pending shrink-0">
                          <AlertCircle className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-ink">
                            Moderation Queue Required
                          </h4>
                          <p className="text-xs text-ink-muted mt-0.5 leading-snug">
                            <span className="font-mono tabular-nums font-semibold text-ink">{pendingModeration}</span> student submission{pendingModeration > 1 ? 's' : ''} awaiting review. Click to process.
                          </p>
                        </div>
                      </div>
                    ) : null}

                    <div className="p-4 flex items-start gap-3">
                      <div className="p-2 rounded-xl bg-status-bg-approved text-status-approved shrink-0">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-ink">
                          System Operational
                        </h4>
                        <p className="text-xs text-ink-muted mt-0.5 leading-snug">
                          Database pool, Google Drive OAuth, and background queues running normally.
                        </p>
                      </div>
                    </div>

                    {pendingModeration === 0 && (
                      <div className="py-6 px-4 text-center">
                        <Inbox className="w-8 h-8 text-ink-muted mx-auto mb-2" aria-hidden="true" />
                        <div className="text-xs font-bold text-ink">You're all caught up.</div>
                        <div className="text-xs text-ink-muted mt-0.5">
                          No pending moderation requests at this time.
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 border-t border-edge bg-surface-sunken text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifDropdownOpen(false);
                        navigate('/admin/moderation');
                      }}
                      onMouseEnter={() => prefetchAdminRoute('moderation')}
                      className="text-xs font-bold text-brand hover:underline min-h-[44px] sm:min-h-[36px] px-3 cursor-pointer"
                    >
                      Open Moderation Workspace →
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 3. User Profile Dropdown Pill */}
          <div className="relative pl-2 sm:pl-3 border-l border-edge" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountDropdownOpen(!accountDropdownOpen)}
              className="min-h-[44px] flex items-center gap-2.5 px-2 py-1 rounded-lg hover:bg-surface-sunken transition-colors cursor-pointer"
              aria-expanded={accountDropdownOpen}
              aria-haspopup="menu"
              aria-label="Account menu"
            >
              <div className="w-8 h-8 rounded-lg bg-brand-soft border border-brand/30 flex items-center justify-center text-brand shrink-0">
                <User strokeWidth={1.75} className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="text-left leading-tight hidden sm:block">
                <div className="flex items-center gap-2">
                  <span className="font-ui text-xs font-semibold text-ink truncate max-w-[130px]">
                    {effectiveUser?.username || effectiveUser?.email || 'Admin'}
                  </span>
                  {effectiveUser?.role === 'TEACHER' && (
                    <span className="inline-flex items-center rounded-full border border-brand/25 bg-brand-soft px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-soft-text whitespace-nowrap">
                      Teacher reviewer
                    </span>
                  )}
                </div>
                <div className="text-xs text-ink-muted font-medium">
                  {effectiveUser?.role === 'TEACHER' ? 'Moderation & review' : getAdminRoleLabel(effectiveUser?.role)}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-ink-muted hidden sm:block" aria-hidden="true" />
            </button>

            {/* Account Menu Dropdown */}
            <AnimatePresence>
              {accountDropdownOpen && (
                <motion.div
                  {...dropdownMotionProps}
                  className="absolute right-0 mt-2 w-56 bg-surface border border-edge rounded-xl shadow-raised z-overlay py-2 text-left origin-top-right"
                  role="menu"
                >
                  <div className="px-4 py-2 border-b border-edge">
                    <div className="font-ui text-xs font-bold text-ink truncate">
                      {effectiveUser?.username || effectiveUser?.email || 'Admin'}
                    </div>
                    <div className="text-xs text-ink-muted truncate font-mono">
                      {effectiveUser?.email || 'admin@sasi.ac.in'}
                    </div>
                  </div>

                  <div className="py-1">
                  {canViewModeration && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountDropdownOpen(false);
                        navigate('/admin/moderation');
                      }}
                      onMouseEnter={() => prefetchAdminRoute('moderation')}
                      role="menuitem"
                      className="w-full min-h-[44px] flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-sunken hover:text-ink transition-colors cursor-pointer"
                    >
                      <ShieldCheck strokeWidth={1.75} className="w-4 h-4 text-brand" aria-hidden="true" />
                      <span>Moderation Queue</span>
                    </button>
                  )}
                  {canViewSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountDropdownOpen(false);
                          navigate('/admin/settings');
                        }}
                        onMouseEnter={() => prefetchAdminRoute('settings')}
                        role="menuitem"
                        className="w-full min-h-[44px] flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-sunken hover:text-ink transition-colors cursor-pointer"
                      >
                        <Settings strokeWidth={1.75} className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                        <span>System Settings</span>
                      </button>
                    )}
                  </div>

                  {onLogout && (
                    <div className="border-t border-edge pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAccountDropdownOpen(false);
                          onLogout();
                        }}
                        role="menuitem"
                        className="w-full min-h-[40px] flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-status-rejected hover:bg-status-bg-rejected transition-colors cursor-pointer"
                      >
                        <LogOut strokeWidth={1.75} className="w-4 h-4" aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    </div>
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
