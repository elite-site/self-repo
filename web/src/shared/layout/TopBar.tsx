import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { motion } from 'framer-motion';
import { Bell, ChevronDown, LogOut, Sparkles, User } from 'lucide-react';
import { Avatar } from '@/shared/ui/Avatar';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { selectVariantsByName } from '@/shared/lib/motion';
import { formatCount } from './NavItem';
import { ThemeToggle } from './ThemeToggle';
import { resolveMediaUrl } from '@/shared/api';
import type { StudentSession } from '@/shared/types';

export interface TopBarProps {
  session: StudentSession | null;
  unreadCount?: number;
  onLogout: () => void;
}

/**
 * The top bar.
 *
 * The left is the brand lockup, the right is the utilities cluster. There is no
 * search control here: the command palette still opens with ⌘K / Ctrl+K, but the
 * bar keeps one job — identity and navigation — instead of carrying a second
 * near-empty input that competed with the page's own hierarchy.
 *
 * `sticky` rather than `fixed`: a fixed element is positioned against the
 * viewport, so it would have to be handed the rail's inset separately and would
 * drift half a frame out of step with it while the rail collapses.
 */
export const TopBar: React.FC<TopBarProps> = ({ session, unreadCount = 0, onLogout }) => {
  const shouldReduce = useReducedMotion();
  const navigate = useNavigate();
  const iconPress = selectVariantsByName(shouldReduce, 'iconButton');

  const student = session?.student;
  const name = student?.name ?? 'Student';
  const rollNo = student?.rollNo ?? '';
  const photo = student?.photoUrl ? resolveMediaUrl(student.photoUrl) : undefined;
  const count = formatCount(unreadCount);

  return (
    <header className="sticky top-0 z-sticky safe-area-pt border-b border-edge bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-canvas items-center gap-2 px-4 sm:px-6 md:px-8">
        <Link
          to="/dashboard"
          className="flex min-w-0 items-center gap-2 rounded-lg py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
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

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <ThemeToggle />

          <motion.button
            type="button"
            onClick={() => navigate('/notifications')}
            aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
            title="Notifications"
            {...iconPress}
            className="relative flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary transition-colors duration-quick hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
            {count ? (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 inline-flex items-center justify-center"
              >
                <span className="relative rounded-full bg-brand px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums text-on-brand ring-2 ring-surface">
                  {count}
                </span>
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

/** A 32px avatar opening a small menu of Profile, Edit profile and Sign out. */
const AccountMenu: React.FC<AccountMenuProps> = ({ name, rollNo, photo, detail, onLogout }) => {
  const itemClass =
    'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 font-ui text-label-lg text-ink-secondary outline-none transition-colors duration-quick data-[highlighted]:bg-surface-sunken data-[highlighted]:text-ink';

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`Account menu for ${name}`}
          className="group ml-1 flex min-h-11 items-center gap-2 rounded-full px-1.5 py-1 pr-2.5 transition-colors duration-quick hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <Avatar name={name} src={photo} size="sm" />
          <span className="hidden max-w-32 truncate font-ui text-label-md font-semibold text-ink lg:inline">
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
          className="z-modal min-w-56 rounded-xl border border-edge bg-surface p-1.5 shadow-modal"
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

          <DropdownMenu.Separator className="my-1 h-px bg-edge" />

          <DropdownMenu.Item asChild>
            <button
              type="button"
              onClick={onLogout}
              className={cn(
                itemClass,
                'font-semibold text-status-rejected data-[highlighted]:bg-status-bg-rejected data-[highlighted]:text-status-rejected',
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
