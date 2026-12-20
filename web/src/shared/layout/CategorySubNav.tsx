import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  ClipboardList,
  Edit3,
  FileBadge,
  FolderGit2,
  Github,
  GraduationCap,
  LibraryBig,
  Settings,
  Sparkles,
  Terminal,
  Code2,
  User,
  Users,
  Video,
  Vote,
  type LucideIcon,
} from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { formatCount } from './NavItem';

interface SubNavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  end?: boolean;
  matchPrefixes?: string[];
}

interface SubNavGroup {
  id: string;
  label: string;
  match: (pathname: string) => boolean;
  items: SubNavItem[];
}

const isLearningHubEnabled = import.meta.env.VITE_FEATURE_LEARNINGHUB !== 'false';
const isCodeChefEnabled = import.meta.env.VITE_FEATURE_CODECHEF !== 'false';
const EASE_IN_OUT = { duration: 0.24, ease: [0.4, 0, 0.2, 1] } as const;

const CATEGORY_GROUPS: SubNavGroup[] = [
  ...(isLearningHubEnabled
    ? [
        {
          id: 'learn',
          label: 'Learn',
          match: (p: string) =>
            (p.startsWith('/learning') && !p.startsWith('/learning/lessons/')) ||
            p.startsWith('/resources'),
          items: [
            { label: 'LearningHub', path: '/learning', icon: GraduationCap, end: true },
            { label: 'All Courses', path: '/learning/courses', icon: BookOpen, matchPrefixes: ['/learning/courses'] },
            { label: 'My Learning', path: '/learning/my-learning', icon: Sparkles },
            { label: 'Resources', path: '/resources', icon: LibraryBig },
          ],
        },
      ]
    : []),
  {
    id: 'portfolio',
    label: 'Portfolio',
    match: (p) =>
      p.startsWith('/portfolio') ||
      p.startsWith('/github') ||
      p.startsWith('/codechef') ||
      p.startsWith('/leetcode') ||
      p.startsWith('/intro-video'),
    items: [
      { label: 'Projects', path: '/portfolio/projects', icon: FolderGit2, matchPrefixes: ['/portfolio/projects'] },
      { label: 'Achievements', path: '/portfolio/achievements', icon: Award, matchPrefixes: ['/portfolio/achievements'] },
      { label: 'Certificates', path: '/portfolio/certificates', icon: FileBadge, matchPrefixes: ['/portfolio/certificates'] },
      { label: 'GitHub', path: '/github', icon: Github },
      ...(isCodeChefEnabled ? [{ label: 'CodeChef', path: '/codechef', icon: Terminal }] : []),
      { label: 'LeetCode', path: '/leetcode', icon: Code2 },
      { label: 'Intro Video', path: '/intro-video', icon: Video },
    ],
  },
  {
    id: 'events',
    label: 'Campus & Events',
    match: (p) =>
      p.startsWith('/events') ||
      p.startsWith('/registrations') ||
      p.startsWith('/teams') ||
      p.startsWith('/voting'),
    items: [
      { label: 'Events', path: '/events', icon: Calendar, matchPrefixes: ['/events'] },
      { label: 'Registrations', path: '/registrations', icon: ClipboardList },
      { label: 'Teams', path: '/teams', icon: Users },
      { label: 'Voting', path: '/voting', icon: Vote, matchPrefixes: ['/voting'] },
    ],
  },
  {
    id: 'profile',
    label: 'Account',
    match: (p) =>
      p.startsWith('/profile') ||
      p.startsWith('/notifications') ||
      p.startsWith('/announcements') ||
      p.startsWith('/settings'),
    items: [
      { label: 'Profile', path: '/profile', icon: User, end: true },
      { label: 'Edit Profile', path: '/profile/edit', icon: Edit3 },
      { label: 'Notifications', path: '/notifications', icon: Bell, matchPrefixes: ['/notifications', '/announcements'] },
      { label: 'Settings', path: '/settings', icon: Settings },
    ],
  },
];

export const CategorySubNav: React.FC<{ unreadCount?: number }> = ({ unreadCount = 0 }) => {
  const { pathname } = useLocation();
  const shouldReduce = useReducedMotion();
  const group = CATEGORY_GROUPS.find((g) => g.match(pathname));

  if (!group) return null;

  const badgeText = formatCount(unreadCount);

  return (
    <nav
      aria-label={`${group.label} sections`}
      className="mb-6 flex items-center gap-3 overflow-x-auto border-b border-edge/70 pt-0.5 pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <span className="hidden shrink-0 font-mono text-label-xs font-semibold uppercase tracking-[0.14em] text-ink-muted sm:inline">
        {group.label}
      </span>
      <span className="hidden h-4 w-px shrink-0 bg-edge sm:inline-block" aria-hidden="true" />

      <div className="flex items-center gap-1.5">
        {group.items.map((item) => {
          const Icon = item.icon;
          const isPrefixActive = item.matchPrefixes?.some((prefix) => pathname.startsWith(prefix));

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              data-nav-target={item.path}
              onMouseEnter={() => prefetchRoute(item.path)}
              onFocus={() => prefetchRoute(item.path)}
              className={({ isActive }) => {
                const active = Boolean(isPrefixActive || isActive);
                return cn(
                  'relative inline-flex min-h-11 md:min-h-9 shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 font-ui text-label-sm font-medium transition-colors duration-quick ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                  active ? 'font-semibold text-brand-soft-text' : 'text-ink-secondary hover:text-ink',
                );
              }}
            >
              {({ isActive }) => {
                const active = Boolean(isPrefixActive || isActive);
                return (
                  <>
                    {active ? (
                      shouldReduce ? (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-full border border-brand/25 bg-brand-soft"
                        />
                      ) : (
                        <motion.span
                          layoutId={`category-subnav-${group.id}`}
                          aria-hidden="true"
                          transition={EASE_IN_OUT}
                          className="pointer-events-none absolute inset-0 rounded-full border border-brand/25 bg-brand-soft"
                        />
                      )
                    ) : null}
                    <Icon size={14} strokeWidth={active ? 2 : 1.75} className="relative z-10" aria-hidden="true" />
                    <span className="relative z-10 whitespace-nowrap">{item.label}</span>
                    {item.path === '/notifications' && badgeText ? (
                      <span className="relative z-10 rounded-full bg-brand px-1.5 py-0.5 font-mono text-xs font-bold leading-none tabular-nums text-on-brand">
                        {badgeText}
                      </span>
                    ) : null}
                  </>
                );
              }}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
