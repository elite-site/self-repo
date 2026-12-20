import React, { useId, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { prefetchAdminRoute } from '@/router/routePrefetch';
import { ACTIVE_EVENT_ID } from '@/shared/lib/activeEvent';
import {
  getAdminRoleLabel,
  isStudentLikeShellRole,
  isSuperAdmin,
  isTabAllowedForRole,
} from '@/shared/lib/roles';
import { useOptionalAuth } from '@/context/AuthContext';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import type { AdminRole } from '@/types';
import {
  MOTION_DURATIONS,
  MOTION_EASINGS,
  MOTION_SPRINGS,
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
  sidebarTransition,
  reducedSidebarTransition,
} from '@/shared/lib/motion';
import {
  Home,
  Users,
  LogOut,
  UserRound,
  ShieldCheck,
  CalendarDays,
  Vote,
  BarChart3,
  Download,
  Lock,
  ScrollText,
  Settings,
  Megaphone,
  Mail,
  MailOpen,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Layers,
  HardDrive,
  GraduationCap,
  LibraryBig,
  Terminal,
  Code2,
  FileCheck,
} from 'lucide-react';

export { ACTIVE_EVENT_ID };

const isCodeChefEnabled = import.meta.env.VITE_FEATURE_CODECHEF !== 'false';

export type AdminTab =
  | 'home'
  | 'dashboard'
  | 'submissions'
  | 'students'
  | 'github'
  | 'codechef'
  | 'leetcode'
  | 'moderation'
  | 'learning'
  | 'events'
  | 'event-registrations'
  | 'teams'
  | 'voting'
  | 'voting-results'
  | 'communications'
  | 'email-automation'
  | 'email-history'
  | 'analytics'
  | 'exports'
  | 'storage'
  | 'resources'
  | 'roles'
  | 'audit-logs'
  | 'resume-jobs'
  | 'settings';

interface SidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onLogout: () => void;
  userRole?: AdminRole | string | null;
}

export interface NavItemEntry {
  id: AdminTab;
  label: string;
  icon: React.FC<{ className?: string }>;
  superAdminScoped?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItemEntry[];
}

export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'dashboard', label: 'Dashboard', icon: Home },
    ],
  },
  {
    label: 'Students',
    items: [
      { id: 'students', label: 'All students', icon: Users },
      { id: 'github', label: 'GitHub', icon: HardDrive },
      ...(isCodeChefEnabled ? [{ id: 'codechef' as AdminTab, label: 'CodeChef', icon: Terminal }] : []),
      { id: 'leetcode', label: 'LeetCode', icon: Code2 },
      { id: 'moderation', label: 'Moderation queue', icon: ShieldCheck },
    ],
  },
  {
    label: 'Learning',
    items: [
      { id: 'learning', label: 'Courses & Quizzes', icon: GraduationCap },
      { id: 'resources', label: 'Resources', icon: LibraryBig },
    ],
  },
  {
    label: 'Events',
    items: [
      { id: 'events', label: 'All events', icon: CalendarDays },
      { id: 'event-registrations', label: 'Registrations', icon: Layers },
      { id: 'teams', label: 'Teams', icon: Users },
    ],
  },
  {
    label: 'Voting',
    items: [
      { id: 'voting', label: 'Voting Management', icon: Vote },
      { id: 'voting-results', label: 'Voting Results', icon: BarChart3 },
    ],
  },
  {
    label: 'Communications',
    items: [
      { id: 'communications', label: 'Announcements', icon: Megaphone },
      { id: 'email-automation', label: 'Email Automation', icon: Mail },
      { id: 'email-history', label: 'Email History', icon: MailOpen },
    ],
  },
  {
    label: 'Data',
    items: [
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'exports', label: 'Exports', icon: Download },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'storage', label: 'Storage', icon: HardDrive },
      { id: 'roles', label: 'Roles & Permissions', icon: Lock, superAdminScoped: true },
      { id: 'audit-logs', label: 'Audit Logs', icon: ScrollText },
      { id: 'resume-jobs', label: 'Resume Jobs', icon: FileCheck },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function filterNavGroupsForRole(
  groups: NavGroup[],
  role?: AdminRole | string | null,
): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => isTabAllowedForRole(item.id, role)),
    }))
    .filter((group) => group.items.length > 0);
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onLogout,
  userRole,
}) => {
  const auth = useOptionalAuth();
  const effectiveRole = userRole !== undefined ? userRole : (auth?.user?.role ?? null);
  const useStudentLikeShell = isStudentLikeShellRole(effectiveRole);
  const showSuperAdminBadge = isSuperAdmin({ role: effectiveRole });
  const visibleGroups = filterNavGroupsForRole(ADMIN_NAV_GROUPS, effectiveRole);
  const flatVisibleItems = visibleGroups.flatMap((group) => group.items);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [railCollapsed, setRailCollapsed] = useState(false);
  const shouldReduce = useReducedMotion();
  const groupInstanceId = useId();

  const toggle = (label: string) =>
    setCollapsed((c) => ({ ...c, [label]: !c[label] }));

  const renderNavItem = (item: NavItemEntry) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectTab(item.id)}
        onMouseEnter={() => prefetchAdminRoute(item.id)}
        onFocus={() => prefetchAdminRoute(item.id)}
        onTouchStart={() => prefetchAdminRoute(item.id)}
        title={railCollapsed ? item.label : undefined}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        aria-pressed={isActive}
        className={`relative w-full min-h-[44px] flex items-center ${
          railCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
        } py-2 rounded-lg text-xs font-medium transition-colors duration-fast cursor-pointer group ${
          isActive
            ? 'text-brand-soft-text font-semibold'
            : 'text-ink-secondary hover:text-ink hover:bg-surface-sunken'
        }`}
      >
        {isActive && (
          <motion.span
            layoutId={shouldReduce ? undefined : 'admin-nav-pill'}
            aria-hidden="true"
            transition={shouldReduce ? { duration: 0 } : MOTION_SPRINGS.tab}
            className="absolute inset-0 rounded-lg bg-brand-soft border border-brand/20"
          >
            <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand" />
          </motion.span>
        )}
        <Icon
          className={`relative z-10 w-4 h-4 shrink-0 transition-colors duration-fast ${
            isActive ? 'text-brand' : 'text-ink-muted group-hover:text-ink'
          }`}
          aria-hidden="true"
        />
        {!railCollapsed && (
          <span className="relative z-10 flex-1 flex items-center justify-between gap-1.5 min-w-0">
            <span className="truncate">{item.label}</span>
            {item.superAdminScoped && showSuperAdminBadge && (
              <span
                aria-hidden="true"
                className="shrink-0 rounded px-1.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider bg-surface-sunken border border-edge text-ink-muted"
              >
                SA
              </span>
            )}
          </span>
        )}
        {railCollapsed && (
          <span
            role="tooltip"
            className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 fixed left-[78px] z-toast px-2.5 py-1.5 rounded-md bg-surface-inverse text-ink-inverse text-xs font-medium whitespace-nowrap shadow-raised transition-opacity duration-fast motion-reduce:transition-none"
          >
            {item.label}
          </span>
        )}
      </button>
    );
  };

  return (
    <motion.aside
      initial={false}
      animate={{ width: railCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH }}
      transition={shouldReduce ? reducedSidebarTransition : sidebarTransition}
      className="bg-surface border-r border-edge flex flex-col shrink-0 h-[100dvh] sticky top-0 text-left z-sticky select-none overflow-hidden"
    >
      <div className="flex flex-col h-full overflow-y-auto overflow-x-hidden">
        {/* BRAND */}
        <div className={`h-16 px-3.5 border-b border-edge flex items-center ${railCollapsed ? 'justify-center' : 'justify-between'} gap-2 shrink-0`}>
          {!railCollapsed && (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-brand text-on-primary flex items-center justify-center shrink-0 shadow-xs">
                <UserRound strokeWidth={2} className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 font-display text-sm font-bold tracking-tight leading-tight">
                  <span className="text-ink">ELITE</span>
                  <span className="text-brand">Admin</span>
                </div>
                {useStudentLikeShell ? (
                  <div className="text-xs font-mono font-semibold uppercase tracking-[0.12em] text-brand truncate">
                    {getAdminRoleLabel(effectiveRole)}
                  </div>
                ) : (
                  <div className="text-xs font-mono text-ink-muted truncate">Control Studio</div>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setRailCollapsed((prev) => !prev)}
            aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!railCollapsed}
            title={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden md:inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-ink-muted hover:text-ink hover:bg-surface-sunken transition-colors duration-fast cursor-pointer shrink-0"
          >
            {railCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* NAV ITEMS: Flat student-portal rail for scoped sub-admins; collapsible groups for full admins */}
        <LayoutGroup id={`admin-sidebar-${groupInstanceId}`}>
          <nav className="flex-1 p-2.5 space-y-2 overflow-y-auto" aria-label="Admin navigation">
            {useStudentLikeShell ? (
              <div className="space-y-1">
                {flatVisibleItems.map((item) => renderNavItem(item))}
              </div>
            ) : (
            visibleGroups.map((group) => {
              if (group.items.length === 1) {
                return (
                  <div key={group.label} className="pb-1">
                    {renderNavItem(group.items[0])}
                  </div>
                );
              }
              const hasActive = group.items.some((i) => i.id === activeTab);
              // The group holding the current page can never be collapsed, so the
              // sidebar always shows where the admin is rather than hiding the page
              // they are looking at behind a closed disclosure.
              const isOpen = railCollapsed || hasActive || !collapsed[group.label];
              const groupSlug = group.label.replace(/\s+/g, '-').toLowerCase();

              return (
                <div key={group.label} className="pt-1 border-t border-edge/60 first:border-t-0 first:pt-0">
                  {!railCollapsed && (
                    <button
                      type="button"
                      onClick={() => toggle(group.label)}
                      className="w-full min-h-[36px] flex items-center justify-between px-2.5 py-1.5 font-ui text-xs uppercase tracking-wider font-semibold text-ink-muted hover:text-ink transition-colors duration-fast cursor-pointer"
                      aria-expanded={isOpen}
                      aria-controls={`nav-group-${groupSlug}`}
                    >
                      <span id={`nav-group-label-${groupSlug}`} className={hasActive ? 'text-brand' : ''}>
                        {group.label}
                      </span>
                      <motion.span
                        aria-hidden="true"
                        animate={{ rotate: isOpen ? 0 : -90 }}
                        transition={
                          shouldReduce
                            ? { duration: 0 }
                            : { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.snappy }
                        }
                        className="inline-flex items-center justify-center"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </motion.span>
                    </button>
                  )}
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`nav-group-${groupSlug}`}
                        role="group"
                        aria-labelledby={railCollapsed ? undefined : `nav-group-label-${groupSlug}`}
                        aria-label={railCollapsed ? group.label : undefined}
                        initial={shouldReduce ? false : { opacity: 0, y: -4 }}
                        animate={
                          shouldReduce
                            ? { opacity: 1 }
                            : {
                                opacity: 1,
                                y: 0,
                                transition: {
                                  duration: MOTION_DURATIONS.normal,
                                  ease: MOTION_EASINGS.out,
                                },
                              }
                        }
                        exit={
                          shouldReduce
                            ? { opacity: 0 }
                            : {
                                opacity: 0,
                                y: -4,
                                transition: {
                                  duration: MOTION_DURATIONS.fast,
                                  ease: MOTION_EASINGS.in,
                                },
                              }
                        }
                        className="space-y-0.5 mt-0.5 will-change-transform"
                      >
                        {group.items.map((item) => renderNavItem(item))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
            )}
          </nav>
        </LayoutGroup>

        {/* FOOTER */}
        <div className="p-2.5 border-t border-edge">
          <button
            type="button"
            onClick={onLogout}
            title={railCollapsed ? 'Sign out' : undefined}
            aria-label="Sign out"
            className={`w-full min-h-[44px] flex items-center ${
              railCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 text-xs font-semibold text-ink-secondary hover:text-brand hover:bg-brand-soft rounded-lg transition-colors duration-fast cursor-pointer`}
          >
            <LogOut strokeWidth={1.75} className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!railCollapsed && <span>Sign out</span>}
          </button>
        </div>
      </div>
    </motion.aside>
  );
};
