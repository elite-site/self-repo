import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ChevronsLeft } from 'lucide-react';
import { Avatar } from '@/shared/ui/Avatar';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import {
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
} from '@/shared/lib/motion';
import { resolveMediaUrl } from '@/shared/api';
import type { StudentSession } from '@/shared/types';
import { NavItem, SIDEBAR_NAV } from './NavItem';

/**
 * `localStorage` key for the collapsed rail.
 *
 * §5.1 names this `'sidebar-collapsed'`. It is namespaced to `elite-sidebar-`
 * here so it sits beside `elite-theme` rather than sharing the bare global
 * namespace, and so it cannot collide with the token key in `lib/theme.ts`.
 * That key is the *only* theme key; this one holds one boolean about the rail
 * and nothing else.
 */
export const SIDEBAR_COLLAPSED_STORAGE_KEY = 'elite-sidebar-collapsed';

function readStoredCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeStoredCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(collapsed));
  } catch {
    // Private mode or a full quota: the rail still collapses for this session.
  }
}

/**
 * Collapsed state for the rail, read synchronously so the first paint is already
 * the right width. A rail that mounts 240px wide and then snaps to 64px is
 * exactly the layout shift §9.1 warns about.
 *
 * A hook in this file rather than a store: the rail and the spacer that keeps
 * the content clear of it are the only two consumers and both are rendered by
 * `AppLayout`, which owns the value. Nothing else has to know.
 */
export function useSidebarCollapsed(): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(readStoredCollapsed);

  const toggle = useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      writeStoredCollapsed(next);
      return next;
    });
  }, []);

  return [collapsed, toggle];
}

export interface SidebarProps {
  session: StudentSession | null;
  collapsed: boolean;
  onToggle: () => void;
  unreadCount?: number;
  className?: string;
}

/**
 * §5.1 — the desktop rail, `hidden md:flex` so it and the bottom tab bar are
 * never both interactive. `hidden` is what actually enforces that: it takes the
 * subtree out of the tab order and the accessibility tree, which is the part
 * that matters for a keyboard user on a narrow window.
 *
 * `fixed`, per §5.1 and §9.1. The content column is kept clear of it by a spacer
 * in `AppLayout` whose width carries the same CSS transition, so the two edges
 * move on one clock: `duration-moderate ease-gentle` there is
 * `MOTION_DURATIONS.moderate` / `MOTION_EASINGS.gentle`, the same pair
 * `sidebarTransition` hands to Framer Motion here.
 *
 * No `overflow-hidden` on the aside, unlike the plan's snippet. It would clip
 * the width animation — but it would also clip the collapsed-state tooltip
 * §5.1 asks for, and a tooltip that never appears is worse than a label that
 * truncates for one frame mid-collapse. The labels are `truncate` instead.
 */
export const Sidebar: React.FC<SidebarProps> = ({
  session,
  collapsed,
  onToggle,
  unreadCount = 0,
  className,
}) => {
  const shouldReduce = useReducedMotion();
  const asideRef = useRef<HTMLElement | null>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    const el = asideRef.current;
    if (!el) return;
    const targetWidth = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;

    if (firstRender.current || shouldReduce) {
      firstRender.current = false;
      el.style.width = `${targetWidth}px`;
      return;
    }

    const tween = gsap.to(el, {
      width: targetWidth,
      duration: 0.34,
      ease: 'power3.inOut',
      overwrite: 'auto',
    });

    return () => {
      tween.kill();
    };
  }, [collapsed, shouldReduce]);

  return (
    <aside
      ref={asideRef}
      aria-label="Primary"
      style={{ width: collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH }}
      className={cn(
        'fixed inset-y-0 left-0 z-sticky safe-area-pt hidden select-none flex-col border-r border-edge/80 bg-surface/95 backdrop-blur-xl md:flex will-change-[width]',
        className,
      )}
    >
      {/* Brand row: centered mark when collapsed, Sybiosme lockup when expanded */}
      <div
        className={cn(
          'flex h-14 shrink-0 items-center border-b border-edge/80 overflow-hidden',
          collapsed ? 'justify-center px-2' : 'gap-2.5 px-5',
        )}
      >
        <picture className="flex shrink-0 items-center">
          <source srcSet="/elite-logo.webp" type="image/webp" />
          <img
            src="/elite-logo.png"
            alt="ELITE"
            width={32}
            height={32}
            decoding="async"
            className="size-8 object-contain"
          />
        </picture>
        <div
          aria-hidden={collapsed}
          className={cn(
            'flex min-w-0 items-baseline gap-1.5 whitespace-nowrap transition-all duration-normal ease-in-out',
            collapsed ? 'max-w-0 opacity-0 pointer-events-none' : 'max-w-[160px] opacity-100',
          )}
        >
          <span className="truncate font-heading text-label-lg font-extrabold tracking-tight text-ink-brand">
            ELITE
          </span>
          <span className="truncate font-mono text-[10px] font-medium uppercase tracking-widest text-ink-muted">
            Portal
          </span>
        </div>
      </div>

      <nav
        id="sidebar-sections"
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2.5 py-4"
        aria-label="Sections"
      >
        <ul className="space-y-1.5">
          {SIDEBAR_NAV.map((entry) => (
            <li key={entry.path}>
              <NavItem
                entry={entry}
                collapsed={collapsed}
                badge={entry.path === '/notifications' ? unreadCount : 0}
              />
            </li>
          ))}
        </ul>
      </nav>

      <SidebarFooter collapsed={collapsed} onToggle={onToggle} session={session} />
    </aside>
  );
};

interface SidebarFooterProps {
  collapsed: boolean;
  onToggle: () => void;
  session: StudentSession | null;
}

/** Sybiosme-styled identity capsule + GSAP-smooth circular collapse toggle. */
const SidebarFooter: React.FC<SidebarFooterProps> = ({ collapsed, onToggle, session }) => {
  const shouldReduce = useReducedMotion();
  const chevronRef = useRef<HTMLSpanElement | null>(null);
  const firstRender = useRef(true);
  const student = session?.student;
  const name = student?.name ?? 'Student';
  const rollNo = student?.rollNo ?? '';
  const photo = student?.photoUrl ? resolveMediaUrl(student.photoUrl) : undefined;

  useEffect(() => {
    const el = chevronRef.current;
    if (!el) return;
    const targetRotate = collapsed ? 180 : 0;

    if (firstRender.current || shouldReduce) {
      firstRender.current = false;
      el.style.transform = `rotate(${targetRotate}deg)`;
      return;
    }

    const tween = gsap.to(el, {
      rotation: targetRotate,
      duration: 0.34,
      ease: 'power3.inOut',
      overwrite: 'auto',
    });

    return () => {
      tween.kill();
    };
  }, [collapsed, shouldReduce]);

  return (
    <div className="shrink-0 border-t border-edge/80 p-2.5">
      <div
        className={cn(
          'flex min-h-11 items-center overflow-hidden transition-colors duration-quick ease-in-out',
          collapsed
            ? 'mx-auto size-11 justify-center rounded-full px-0 py-0'
            : 'gap-3 rounded-full border border-edge bg-surface-sunken/70 px-3 py-2',
        )}
      >
        <Avatar name={name} src={photo} size="sm" />
        <div
          aria-hidden={collapsed}
          className={cn(
            'min-w-0 whitespace-nowrap transition-all duration-normal ease-in-out',
            collapsed ? 'max-w-0 opacity-0 pointer-events-none' : 'flex-1 max-w-[150px] opacity-100',
          )}
        >
          <p className="truncate font-ui text-label-md font-semibold text-ink">{name}</p>
          {rollNo ? (
            <p className="truncate font-mono text-label-sm tabular-nums text-ink-muted">
              {rollNo}
            </p>
          ) : null}
        </div>
      </div>

      <div className={cn('mt-2 flex items-center', collapsed ? 'justify-center' : '')}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls="sidebar-sections"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'flex min-h-11 items-center overflow-hidden rounded-full font-ui text-label-md font-medium text-ink-muted',
            'transition-colors duration-quick ease-in-out hover:bg-surface-sunken hover:text-ink',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
            'focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
            collapsed ? 'size-11 justify-center' : 'w-full gap-2.5 px-3.5',
          )}
        >
          <span
            ref={chevronRef}
            aria-hidden="true"
            className="flex shrink-0 items-center justify-center"
          >
            <ChevronsLeft size={18} strokeWidth={1.75} />
          </span>
          <span
            aria-hidden={collapsed}
            className={cn(
              'truncate whitespace-nowrap transition-all duration-normal ease-in-out',
              collapsed ? 'max-w-0 opacity-0' : 'max-w-[140px] opacity-100',
            )}
          >
            Collapse rail
          </span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;