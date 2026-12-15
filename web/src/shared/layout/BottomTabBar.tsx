import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MoreHorizontal } from 'lucide-react';
import { useKeyboardOpen } from '@/shared/hooks/useKeyboardOpen';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { useScrollCompact } from '@/shared/hooks/useScrollCompact';
import { cn } from '@/shared/lib/cn';
import { selectVariantsByName } from '@/shared/lib/motion';
import { BOTTOM_TAB_NAV, NavItem } from './NavItem';
import { DoorsMenu } from './DoorsMenu';

const BOTTOM_CAPSULE_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

/**
 * Floating liquid-glass iPhone pill dock (`md:hidden`) for the authenticated
 * Student Portal. Shares `layoutId="bottom-tab-active"` with `NavItem`,
 * condenses gently on scroll, and auto-hides when `useKeyboardOpen` detects
 * an open virtual keyboard.
 */
export const BottomTabBar: React.FC<{
  unreadCount?: number;
  onLogout?: () => void;
}> = ({ unreadCount = 0, onLogout }) => {
  const shouldReduce = useReducedMotion();
  const keyboardOpen = useKeyboardOpen();
  const { compact } = useScrollCompact(32, 140);
  const [sheetOpen, setSheetOpen] = useState(false);
  const pressProps = selectVariantsByName(shouldReduce, 'buttonPress');

  const moreHasBadge = unreadCount > 0;

  return (
    <>
      <nav
        aria-label="Primary"
        className={cn(
          'fixed inset-x-3 bottom-[max(0.625rem,var(--safe-area-bottom))] z-sticky rounded-[28px] border border-edge-strong/70 bg-surface/85 px-1.5 backdrop-blur-2xl shadow-drawer transition-all duration-moderate md:hidden print:hidden',
          'before:pointer-events-none before:absolute before:inset-x-6 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-edge-strong before:to-transparent',
          compact && !sheetOpen ? 'py-1 opacity-95' : 'py-1.5',
          keyboardOpen && 'pointer-events-none translate-y-24 opacity-0',
        )}
      >
        <ul className="flex items-stretch gap-0.5">
          {BOTTOM_TAB_NAV.map((entry) => (
            <li key={entry.path} className="flex-1">
              <NavItem
                entry={entry}
                layout="stacked"
                hideActiveIndicator={sheetOpen}
                onNavigate={() => setSheetOpen(false)}
              />
            </li>
          ))}

          <li className="flex-1">
            <button
              id="more-sheet-trigger"
              data-nav-target="more"
              type="button"
              onClick={() => setSheetOpen((open) => !open)}
              aria-expanded={sheetOpen}
              aria-haspopup="dialog"
              className={cn(
                'group relative flex min-h-11 w-full cursor-pointer flex-col items-center justify-center gap-0.5',
                'rounded-[22px] px-1 py-1 text-center font-ui text-[11px] leading-tight',
                'transition-colors duration-quick',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                'focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                sheetOpen ? 'font-semibold text-brand-soft-text' : 'text-ink-muted hover:text-ink',
              )}
            >
              {sheetOpen ? (
                shouldReduce ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0.5 rounded-[20px] border border-brand/20 bg-brand-soft"
                  />
                ) : (
                  <AnimatePresence initial={false}>
                    <motion.span
                      key="bottom-tab-active"
                      layoutId="bottom-tab-active"
                      aria-hidden="true"
                      transition={BOTTOM_CAPSULE_SPRING}
                      className="pointer-events-none absolute inset-0.5 rounded-[20px] border border-brand/20 bg-brand-soft"
                    />
                  </AnimatePresence>
                )
              ) : null}

              <span className="relative z-10 flex items-center justify-center">
                <motion.span
                  aria-hidden="true"
                  {...pressProps}
                  className="flex items-center justify-center"
                >
                  <MoreHorizontal
                    size={19}
                    strokeWidth={sheetOpen ? 2.1 : 1.75}
                    className={cn(sheetOpen && 'text-ink-brand')}
                  />
                </motion.span>
                {moreHasBadge ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute -right-1.5 -top-1 size-2 rounded-full bg-brand ring-2 ring-surface',
                      !shouldReduce && 'animate-pulse',
                    )}
                  />
                ) : null}
              </span>

              <span className="relative z-10 flex items-center gap-1">
                <span>More</span>
                {moreHasBadge ? <span className="sr-only">({unreadCount} unread)</span> : null}
              </span>
            </button>
          </li>
        </ul>
      </nav>

      <DoorsMenu
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        unreadCount={unreadCount}
        onLogout={onLogout}
      />
    </>
  );
};

export default BottomTabBar;
