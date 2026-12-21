import React from 'react';
import { NavLink } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'framer-motion';
import { LogOut, X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { MOTION_EASINGS, transitionFast, transitionReduced } from '@/shared/lib/motion';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { formatCount, MORE_SHEET_NAV } from './NavItem';
import { ThemeToggle } from './ThemeToggle';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { useReducedMotion } from '../hooks/useReducedMotion';

export interface DoorsMenuProps {
  open: boolean;
  onClose: () => void;
  unreadCount?: number;
  onLogout?: () => void;
}

const SHEET_DISMISS_OFFSET_PX = 100;
const SHEET_DISMISS_VELOCITY_PX = 450;

/**
 * iOS draggable bottom sheet (`md:hidden`) for the Student Portal's `More` tab.
 * Features a top grab pill (`drag="y"` with velocity snap-to-close), quick-launch
 * Bento tiles for all secondary destinations, a theme switcher, and Sign Out.
 */
export const DoorsMenu: React.FC<DoorsMenuProps> = ({
  open,
  onClose,
  unreadCount = 0,
  onLogout,
}) => {
  const shouldReduce = useReducedMotion();
  const dragControls = useDragControls();
  const confirm = useConfirm();

  const handleConfirmLogout = async () => {
    onClose();
    if (!onLogout) return;
    const ok = await confirm({
      title: 'Sign out?',
      description: 'You will be signed out of the portal and returned to the home page.',
      confirmLabel: 'Sign out',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (ok) onLogout();
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > SHEET_DISMISS_OFFSET_PX || info.velocity.y > SHEET_DISMISS_VELOCITY_PX) {
      onClose();
    }
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={shouldReduce ? transitionReduced : transitionFast}
                onClick={onClose}
                className="fixed inset-0 z-modal bg-scrim md:hidden"
              />
            </DialogPrimitive.Overlay>

            <DialogPrimitive.Content
              forceMount
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                document.getElementById('more-sheet-trigger')?.focus();
              }}
              className="fixed inset-x-0 bottom-0 z-modal outline-none md:hidden"
            >
              <DialogPrimitive.Title className="sr-only">More portal destinations</DialogPrimitive.Title>

              <motion.div
                initial={shouldReduce ? { opacity: 0 } : { y: '100%' }}
                animate={
                  shouldReduce
                    ? { opacity: 1, transition: transitionReduced }
                    : {
                        y: 0,
                        transition: { duration: 0.3, ease: MOTION_EASINGS.snappy },
                      }
                }
                exit={
                  shouldReduce
                    ? { opacity: 0, transition: transitionReduced }
                    : {
                        y: '100%',
                        transition: { duration: 0.2, ease: MOTION_EASINGS.in },
                      }
                }
                drag={shouldReduce ? false : 'y'}
                dragControls={dragControls}
                dragListener={false}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.04, bottom: 0.45 }}
                onDragEnd={handleDragEnd}
                className="flex max-h-[85dvh] flex-col rounded-t-[28px] border-t border-edge-strong/70 bg-surface shadow-drawer will-change-transform safe-area-pb"
              >
                {/* Grab pill + Header (drag handle) */}
                <div
                  onPointerDown={(e) => {
                    if (!shouldReduce) dragControls.start(e);
                  }}
                  className="shrink-0 touch-none px-5 pb-3 pt-2.5"
                >
                  <div
                    aria-hidden="true"
                    className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-edge-strong"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-heading text-label-lg font-extrabold tracking-tight text-ink">
                        Explore Portal
                      </p>
                      <p className="font-ui text-label-xs text-ink-muted">
                        Quick-launch workspaces &amp; preferences
                      </p>
                    </div>
                    <DialogPrimitive.Close asChild>
                      <button
                        type="button"
                        aria-label="Close menu"
                        className="flex size-11 items-center justify-center rounded-full border border-edge bg-surface-sunken text-ink transition-colors hover:border-edge-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                      >
                        <X size={18} strokeWidth={1.85} aria-hidden="true" />
                      </button>
                    </DialogPrimitive.Close>
                  </div>
                </div>

                {/* Scrollable Bento Quick-Launch Grid */}
                <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                  <ul className="grid grid-cols-2 gap-2.5">
                    {MORE_SHEET_NAV.map((entry) => {
                      const Icon = entry.icon;
                      const badge = entry.path === '/notifications' ? formatCount(unreadCount) : '';

                      return (
                        <li key={entry.path}>
                          <NavLink
                            to={entry.path}
                            data-nav-target={entry.path}
                            onClick={onClose}
                            onMouseEnter={() => prefetchRoute(entry.path)}
                            onFocus={() => prefetchRoute(entry.path)}
                            className={({ isActive }) =>
                              cn(
                                'group flex min-h-[76px] flex-col justify-between rounded-2xl border p-3.5 transition-colors duration-quick',
                                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                                isActive
                                  ? 'border-brand/30 bg-brand-soft text-brand-soft-text'
                                  : 'border-edge bg-surface-sunken/60 text-ink hover:border-edge-strong hover:bg-surface-sunken',
                              )
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={cn(
                                      'flex size-8 items-center justify-center rounded-xl',
                                      isActive
                                        ? 'bg-brand text-on-primary'
                                        : 'bg-surface text-ink-secondary shadow-xs',
                                    )}
                                  >
                                    <Icon size={16} strokeWidth={1.85} aria-hidden="true" />
                                  </span>
                                  {badge ? (
                                    <span className="rounded-full bg-brand px-1.5 py-0.5 font-mono text-xs font-bold leading-none tabular-nums text-on-brand">
                                      {badge}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="mt-2.5">
                                  <span className="block font-ui text-label-md font-semibold text-ink">
                                    {entry.label}
                                  </span>
                                  {entry.description ? (
                                    <span className="mt-0.5 line-clamp-1 block text-xs text-ink-muted">
                                      {entry.description}
                                    </span>
                                  ) : null}
                                </div>
                              </>
                            )}
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Bottom Utility Row: Theme + Sign Out */}
                <div className="shrink-0 border-t border-edge bg-surface px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex min-h-11 items-center gap-2 rounded-xl border border-edge bg-surface-sunken/70 px-3 py-1">
                      <ThemeToggle />
                      <span className="font-ui text-label-sm font-medium text-ink-secondary">
                        Theme
                      </span>
                    </div>

                    {onLogout ? (
                      <button
                        type="button"
                        onClick={() => void handleConfirmLogout()}
                        className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-edge bg-surface px-4 py-2.5 font-ui text-label-lg font-semibold text-status-rejected transition-colors duration-quick hover:bg-status-bg-rejected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                      >
                        <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
};
