import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Home, LayoutDashboard, LogIn, Users } from 'lucide-react';
import type { StudentSession } from '@/shared/types';
import { useKeyboardOpen } from '@/shared/hooks/useKeyboardOpen';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { useScrollCompact } from '@/shared/hooks/useScrollCompact';
import { cn } from '@/shared/lib/cn';
import { prefetchRoute } from '@/shared/utils/prefetch';

export interface PublicBottomTabBarProps {
  session?: StudentSession | null;
}

const CAPSULE_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

/**
 * Floating liquid-glass iPhone pill dock (`md:hidden`) for Public Web routes.
 * Respects `env(safe-area-inset-bottom)`, condenses gently on downward scroll,
 * and auto-hides whenever `visualViewport` detects an open iPhone keyboard.
 */
export const PublicBottomTabBar: React.FC<PublicBottomTabBarProps> = ({ session }) => {
  const shouldReduce = useReducedMotion();
  const keyboardOpen = useKeyboardOpen();
  const { compact } = useScrollCompact(32, 140);
  const { pathname } = useLocation();

  const portalPath = session ? '/dashboard' : '/login';
  const portalLabel = session ? 'Portal' : 'Sign In';
  const PortalIcon = session ? LayoutDashboard : LogIn;

  const linkTabs = [
    { label: 'Home', to: '/', icon: Home, end: true },
    { label: 'Students', to: '/students', icon: Users, end: false },
    { label: 'Events', to: '/events', icon: Calendar, end: false },
  ];

  return (
    <nav
      aria-label="Public mobile navigation"
      className={cn(
        'fixed left-[max(0.75rem,var(--safe-area-left))] right-[max(0.75rem,var(--safe-area-right))] bottom-[max(0.625rem,var(--safe-area-bottom))] z-sticky rounded-[28px] border border-edge-strong/70 bg-surface/85 px-1.5 backdrop-blur-2xl shadow-drawer transition-[transform,opacity,padding] duration-moderate md:hidden print:hidden',
        'before:pointer-events-none before:absolute before:inset-x-6 before:top-0 before:h-px before:bg-edge-strong',
        compact ? 'py-1 opacity-95' : 'py-1.5',
        keyboardOpen && 'pointer-events-none translate-y-24 opacity-0',
      )}
    >
      <ul className="flex items-stretch gap-0.5">
        {linkTabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.end ? pathname === tab.to : pathname.startsWith(tab.to);
          return (
            <li key={tab.to} className="flex-1">
              <NavLink
                to={tab.to}
                end={tab.end}
                onMouseEnter={() => prefetchRoute(tab.to)}
                className={cn(
                  'relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1 text-center font-ui text-xs leading-tight transition-colors duration-quick',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                  active ? 'font-semibold text-brand-soft-text' : 'text-ink-muted hover:text-ink',
                )}
              >
                {active ? (
                  shouldReduce ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0.5 rounded-[20px] border border-brand/20 bg-brand-soft"
                    />
                  ) : (
                    <motion.span
                      layoutId="public-bottom-tab-active"
                      aria-hidden="true"
                      transition={CAPSULE_SPRING}
                      className="pointer-events-none absolute inset-0.5 rounded-[20px] border border-brand/20 bg-brand-soft"
                    />
                  )
                ) : null}

                <Icon
                  size={18}
                  strokeWidth={active ? 2.1 : 1.75}
                  aria-hidden="true"
                  className={cn(
                    'relative z-10 transition-transform duration-quick',
                    active && !shouldReduce && 'scale-105 text-ink-brand',
                  )}
                />
                <span className="relative z-10 truncate">{tab.label}</span>
              </NavLink>
            </li>
          );
        })}

        <li className="flex-1">
          <NavLink
            to={portalPath}
            onMouseEnter={() => prefetchRoute(portalPath)}
            className={cn(
              'relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1 text-center font-ui text-xs leading-tight transition-colors duration-quick',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
              pathname.startsWith(portalPath)
                ? 'font-semibold text-brand-soft-text'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            {pathname.startsWith(portalPath) ? (
              shouldReduce ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0.5 rounded-[20px] border border-brand/20 bg-brand-soft"
                />
              ) : (
                <motion.span
                  layoutId="public-bottom-tab-active"
                  aria-hidden="true"
                  transition={CAPSULE_SPRING}
                  className="pointer-events-none absolute inset-0.5 rounded-[20px] border border-brand/20 bg-brand-soft"
                />
              )
            ) : null}

            <PortalIcon size={18} strokeWidth={1.75} aria-hidden="true" className="relative z-10" />
            <span className="relative z-10 truncate">{portalLabel}</span>
          </NavLink>
        </li>
      </ul>
    </nav>
  );
};

export default PublicBottomTabBar;
