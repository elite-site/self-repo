import React from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, ChevronDown, LogOut, Settings, Sparkles, User } from 'lucide-react';
import { Avatar } from '@/shared/ui/Avatar';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { selectVariantsByName, transitionFast, transitionReduced } from '@/shared/lib/motion';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { formatCount } from './NavItem';
import { ThemeToggle } from './ThemeToggle';
import { resolveMediaUrl } from '@/shared/api';
import type { StudentSession } from '@/shared/types';

export interface TopBarProps {
  session: StudentSession | null;
  unreadCount?: number;
  onLogout: () => void;
}

const isLearningHubEnabled = import.meta.env.VITE_FEATURE_LEARNINGHUB !== 'false';

interface TopNavCategory {
  label: string;
  path: string;
  matches: (pathname: string) => boolean;
}

const TOP_NAV_LINKS: TopNavCategory[] = [
  { label: 'Dashboard', path: '/dashboard', matches: (p) => p === '/dashboard' },
  ...(isLearningHubEnabled
    ? [
        {
          label: 'Learn',
          path: '/learning',
          matches: (p: string) => p.startsWith('/learning') || p.startsWith('/resources'),
        },
      ]
    : [
        {
          label: 'Resources',
          path: '/resources',
          matches: (p: string) => p.startsWith('/resources'),
        },
      ]),
  {
    label: 'Portfolio',
    path: '/portfolio',
    matches: (p) =>
      p.startsWith('/portfolio') ||
      p.startsWith('/github') ||
      p.startsWith('/codechef') ||
      p.startsWith('/intro-video'),
  },
  {
    label: 'Resume',
    path: '/resume',
    matches: (p) => p.startsWith('/resume'),
  },
  {
    label: 'Events',
    path: '/events',
    matches: (p) =>
      p.startsWith('/events') ||
      p.startsWith('/registrations') ||
      p.startsWith('/teams') ||
      p.startsWith('/voting'),
  },
  {
    label: 'Profile',
    path: '/profile',
    matches: (p) =>
      p.startsWith('/profile') ||
      p.startsWith('/notifications') ||
      p.startsWith('/announcements') ||
      p.startsWith('/settings'),
  },
];

const SOLEA_UNDERLINE_TRANSITION = { duration: 0.26, ease: [0.4, 0, 0.2, 1] } as const;

/**
 * Expanded clean TopBar inspired by SIMEON SH & Solea:
 * - Left: ELITE brand lockup
 * - Center: 7 clean category links with smooth Solea underline indicator
 * - Right: compact circular utilities (Theme, Notifications, Account dropdown)
 */
export const TopBar: React.FC<TopBarProps> = ({ session, unreadCount = 0, onLogout }) => {
  const shouldReduce = useReducedMotion();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const iconPress = selectVariantsByName(shouldReduce, 'iconButton');

  const student = session?.student;
  const name = student?.name ?? 'Student';
  const rollNo = student?.rollNo ?? '';
  const photo = student?.photoUrl ? resolveMediaUrl(student.photoUrl) : undefined;
  const count = formatCount(unreadCount);

  return (
    <header className="sticky top-0 z-sticky safe-area-pt border-b border-edge/80 bg-surface/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-canvas items-center gap-4 px-4 sm:px-6 md:px-8">
        <Link
          to="/dashboard"
          className="flex shrink-0 items-center gap-2 rounded-full py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <picture className="flex shrink-0 items-center">
            <source srcSet="/elite-logo.webp" type="image/webp" />
            <img
              src="/elite-logo.png"
              alt="ELITE"
              width={28}
              height={28}
              decoding="async"
              className="size-7 object-contain"
            />
          </picture>
          <span className="truncate font-heading text-label-lg font-extrabold tracking-tight text-ink-brand">
            ELITE
          </span>
          <span className="hidden truncate font-ui text-label-sm font-medium text-ink-muted sm:inline">
            Student Portal
          </span>
        </Link>

        {/* SIMEON SH + Solea expanded clean category links */}
        <nav
          aria-label="Primary"
          className="mx-auto hidden min-w-0 items-center gap-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] md:flex [&::-webkit-scrollbar]:hidden lg:gap-2"
        >
          {TOP_NAV_LINKS.map((item) => {
            const active = item.matches(pathname);
            return (
              <NavLink
                key={item.path}
                to={item.path}
                data-nav-target={item.path}
                onMouseEnter={() => prefetchRoute(item.path)}
                onFocus={() => prefetchRoute(item.path)}
                className={cn(
                  'relative flex h-14 shrink-0 items-center px-2.5 font-ui text-label-md transition-colors duration-quick ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring lg:px-3',
                  active ? 'font-semibold text-ink' : 'font-medium text-ink-secondary hover:text-ink',
                )}
              >
                <span>{item.label}</span>
                {active ? (
                  shouldReduce ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-brand lg:inset-x-3"
                    />
                  ) : (
                    <motion.span
                      layoutId="topbar-active-underline"
                      aria-hidden="true"
                      transition={SOLEA_UNDERLINE_TRANSITION}
                      className="pointer-events-none absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-brand lg:inset-x-3"
                    />
                  )
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        {/* Right utility cluster */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 md:ml-0">
          <ThemeToggle />

          <motion.button
            type="button"
            onClick={() => navigate('/notifications')}
            aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
            title="Notifications"
            {...iconPress}
            className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-edge bg-surface-sunken/70 text-ink-secondary transition-colors duration-quick ease-in-out hover:border-edge-strong hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <Bell size={16} strokeWidth={1.75} aria-hidden="true" />
            {count ? (
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 inline-flex items-center justify-center"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={count}
                    initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                    transition={shouldReduce ? transitionReduced : transitionFast}
                    className="relative rounded-full bg-brand px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums text-on-brand ring-2 ring-surface"
                  >
                    {count}
                  </motion.span>
                </AnimatePresence>
              </span>
            ) : null}
          </motion.button>

          <AccountMenu
            name={name}
            rollNo={rollNo}
            photo={photo}
            detail={
              student ? `Year ${student.year} · Section ${student.section} · ${student.branch}` : ''
            }
            onLogout={onLogout}
          />
        </div>
      </div>
    </header>
  );
};

interface AccountMenuProps {
  name: string;
  rollNo: string;
  photo?: string;
  detail: string;
  onLogout: () => void;
}

/** A 32px avatar opening a small menu of Profile, Edit profile, Settings and Sign out. */
const AccountMenu: React.FC<AccountMenuProps> = ({ name, rollNo, photo, detail, onLogout }) => {
  const confirm = useConfirm();
  const itemClass =
    'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 font-ui text-label-lg text-ink-secondary outline-none transition-colors duration-quick data-[highlighted]:bg-surface-sunken data-[highlighted]:text-ink';

  const handleConfirmLogout = async () => {
    const ok = await confirm({
      title: 'Sign out?',
      description: 'You will be signed out of the portal and returned to the home page.',
      confirmLabel: 'Sign out',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (ok) onLogout();
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`Account menu for ${name}`}
          className="group ml-1 flex min-h-10 items-center gap-2 rounded-full border border-edge bg-surface-sunken/70 px-1.5 py-1 pr-2.5 transition-colors duration-quick ease-in-out hover:border-edge-strong hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <Avatar name={name} src={photo} size="sm" />
          <span className="hidden max-w-28 truncate font-ui text-label-md font-semibold text-ink lg:inline">
            {name}
          </span>
          <ChevronDown
            size={14}
            strokeWidth={1.75}
            className="hidden text-ink-muted transition-transform duration-quick group-data-[state=open]:rotate-180 lg:inline"
            aria-hidden="true"
          />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-modal min-w-56 rounded-2xl border border-edge bg-surface p-1.5 shadow-modal"
        >
          <DropdownMenu.Label className="px-3 py-2">
            <span className="block truncate font-ui text-label-md font-semibold text-ink">{name}</span>
            <span className="block truncate font-mono text-label-sm tabular-nums text-ink-muted">
              {rollNo}
            </span>
            {detail ? (
              <span className="mt-0.5 block text-label-sm font-normal text-ink-muted">
                {detail}
              </span>
            ) : null}
          </DropdownMenu.Label>

          <DropdownMenu.Separator className="my-1 h-px bg-edge" />

          <DropdownMenu.Item asChild>
            <Link to="/profile" className={itemClass}>
              <User size={16} strokeWidth={1.75} className="text-ink-muted" aria-hidden="true" />
              <span>View Profile</span>
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link to="/profile/edit" className={itemClass}>
              <Sparkles size={16} strokeWidth={1.75} className="text-ink-muted" aria-hidden="true" />
              <span>Edit Profile &amp; Links</span>
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link to="/settings" className={itemClass}>
              <Settings size={16} strokeWidth={1.75} className="text-ink-muted" aria-hidden="true" />
              <span>Settings</span>
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="my-1 h-px bg-edge" />

          <DropdownMenu.Item asChild>
            <button
              type="button"
              onClick={() => void handleConfirmLogout()}
              className={cn(
                itemClass,
                'w-full font-semibold text-status-rejected data-[highlighted]:bg-status-bg-rejected data-[highlighted]:text-status-rejected',
              )}
            >
              <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
};
