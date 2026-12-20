import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'framer-motion';
import {
  BarChart3,
  Download,
  FileCheck,
  GraduationCap,
  HardDrive,
  Layers,
  LibraryBig,
  Lock,
  LogOut,
  Mail,
  MailOpen,
  Megaphone,
  Monitor,
  Moon,
  ScrollText,
  Settings,
  Sun,
  Terminal,
  Code2,
  Users,
  Vote,
  X,
} from 'lucide-react';
import type { AdminTab } from './Sidebar';
import { prefetchAdminRoute } from '@/router/routePrefetch';
import { useTheme, type ThemeMode } from '@/context/ThemeContext';
import { useOptionalAuth } from '@/context/AuthContext';
import { getAdminRoleLabel, isStudentLikeShellRole, isTabAllowedForRole } from '@/shared/lib/roles';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { bottomSheetVariants, reducedBottomSheetVariants, selectVariants } from '@/shared/lib/motion';
import type { AdminRole } from '@/types';

const isCodeChefEnabled = import.meta.env.VITE_FEATURE_CODECHEF !== 'false';

export interface AdminMoreItem {
  id: AdminTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

export const ADMIN_MORE_ITEMS: AdminMoreItem[] = [
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'learning', label: 'Learning', icon: GraduationCap },
  { id: 'github', label: 'GitHub', icon: HardDrive },
  ...(isCodeChefEnabled ? [{ id: 'codechef' as AdminTab, label: 'CodeChef', icon: Terminal }] : []),
  { id: 'leetcode', label: 'LeetCode', icon: Code2 },
  { id: 'event-registrations', label: 'Registrations', icon: Layers },
  { id: 'teams', label: 'Teams', icon: Users },
  { id: 'voting', label: 'Voting', icon: Vote },
  { id: 'voting-results', label: 'Vote Results', icon: BarChart3 },
  { id: 'communications', label: 'Communications', icon: Megaphone },
  { id: 'email-automation', label: 'Email Auto', icon: Mail },
  { id: 'email-history', label: 'Email History', icon: MailOpen },
  { id: 'exports', label: 'Exports', icon: Download },
  { id: 'storage', label: 'Storage', icon: HardDrive },
  { id: 'resources', label: 'Resources', icon: LibraryBig },
  { id: 'resume-jobs', label: 'Resume Jobs', icon: FileCheck },
  { id: 'roles', label: 'Roles', icon: Lock },
  { id: 'audit-logs', label: 'Audit Logs', icon: ScrollText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export interface AdminMoreSheetProps {
  open: boolean;
  activeTab: AdminTab;
  onClose: () => void;
  onSelectTab: (tab: AdminTab) => void;
  onLogout?: () => void;
  userRole?: AdminRole | string | null;
}

export function filterMoreItemsForRole(
  items: AdminMoreItem[],
  role?: AdminRole | string | null,
): AdminMoreItem[] {
  return items.filter((item) => isTabAllowedForRole(item.id, role));
}

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: React.FC<{ className?: string }> }[] = [
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
  { mode: 'system', label: 'System', icon: Monitor },
];

export const AdminMoreSheet: React.FC<AdminMoreSheetProps> = ({
  open,
  activeTab,
  onClose,
  onSelectTab,
  onLogout,
  userRole,
}) => {
  const shouldReduce = useReducedMotion();
  const { theme, setTheme } = useTheme();
  const auth = useOptionalAuth();
  const effectiveRole = userRole !== undefined ? userRole : (auth?.user?.role ?? null);
  const visibleItems = filterMoreItemsForRole(ADMIN_MORE_ITEMS, effectiveRole);
  const isScopedRole = isStudentLikeShellRole(effectiveRole);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dragControls = useDragControls();
  const sheetVariants = selectVariants(shouldReduce, bottomSheetVariants, reducedBottomSheetVariants);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    const timer = window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 450) {
      onClose();
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-modal flex items-end justify-center md:hidden">
          {/* Backdrop */}
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduce ? 0 : 0.2 }}
            className="fixed inset-0 bg-scrim"
          />

          {/* Draggable iOS Sheet */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="More admin modules"
            variants={sheetVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            drag={shouldReduce ? false : 'y'}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.5 }}
            onDragEnd={handleDragEnd}
            className="relative z-10 flex max-h-[86dvh] w-full flex-col rounded-t-[28px] border-t border-edge bg-surface shadow-modal safe-area-pb will-change-transform"
          >
            {/* Drag Handle & Header */}
            <div
              onPointerDown={(e) => {
                if (!shouldReduce) dragControls.start(e);
              }}
              className="flex flex-col items-center px-4 pt-2.5 pb-3 border-b border-edge/80 shrink-0 touch-none"
            >
              <div
                aria-hidden="true"
                className="mb-2.5 h-1.5 w-10 rounded-full bg-edge-strong"
              />
              <div className="flex w-full items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">
                    {isScopedRole ? `${getAdminRoleLabel(effectiveRole)} Controls` : 'All Admin Modules'}
                  </h2>
                  <p className="font-mono text-xs text-ink-muted">
                    {visibleItems.length === 0
                      ? 'Theme & session preferences'
                      : `${visibleItems.length} available ${visibleItems.length === 1 ? 'module' : 'modules'}`}
                  </p>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={onClose}
                  aria-label="Close more modules sheet"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-surface-sunken text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
              {/* Theme row */}
              <div className="space-y-2.5">
                <div
                  role="group"
                  aria-label="Theme mode"
                  className="grid grid-cols-3 gap-1.5 rounded-2xl border border-edge bg-surface-sunken p-1"
                >
                  {THEME_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => setTheme(opt.mode)}
                        aria-pressed={active}
                        className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 font-ui text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-surface text-brand-soft-text border border-edge shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bento Tile Grid */}
              {visibleItems.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        onClose();
                      }}
                      onMouseEnter={() => prefetchAdminRoute(item.id)}
                      onFocus={() => prefetchAdminRoute(item.id)}
                      onTouchStart={() => prefetchAdminRoute(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[56px] flex-col items-start justify-between rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'border-brand/35 bg-brand-soft text-brand-soft-text'
                          : 'border-edge bg-surface-sunken/70 text-ink-secondary hover:border-edge-strong hover:bg-surface-sunken hover:text-ink'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 ${isActive ? 'text-brand' : 'text-ink-muted'}`}
                        aria-hidden="true"
                      />
                      <span className="mt-2 font-ui text-xs font-semibold leading-tight truncate w-full">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
                </div>
              ) : (
                <div className="rounded-2xl border border-edge bg-surface-sunken p-4 text-left">
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand">
                    Teacher reviewer
                  </p>
                  <p className="mt-1 font-body text-xs text-ink-secondary leading-relaxed">
                    Moderation queue and student directory are pinned directly in your bottom navigation dock.
                  </p>
                </div>
              )}

              {/* Logout */}
              {onLogout && (
                <div className="pt-2 border-t border-edge">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLogout();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-status-bg-rejected px-4 py-2.5 font-ui text-xs font-semibold text-status-rejected transition-opacity hover:opacity-90 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
