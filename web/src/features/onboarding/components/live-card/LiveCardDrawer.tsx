import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, X } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { selectVariantsByName } from '@/shared/lib/motion';
import { LiveProfileCard, type LiveProfileCardProps } from './LiveProfileCard';

export type LiveCardDrawerProps = LiveProfileCardProps;

export const LiveCardDrawer: React.FC<LiveCardDrawerProps> = (props) => {
  const [open, setOpen] = useState(false);
  const shouldReduce = useReducedMotion();

  const sheetVariants = selectVariantsByName(shouldReduce, 'bottomSheet');
  const backdropVariants = selectVariantsByName(shouldReduce, 'modalBackdrop');

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <div className="lg:hidden">
      {/* Floating Mobile Preview Pill (clears mobile BottomTabBar) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 md:bottom-6">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="live-card-mobile-drawer"
          className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-ring bg-brand px-5 py-2.5 font-ui text-sm font-semibold text-on-primary shadow-modal transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <Eye className="size-4" aria-hidden="true" />
          <span>Preview Live Card ({props.draft.readinessPct}%)</span>
        </button>
      </div>

      {/* Bottom Sheet Drawer */}
      <AnimatePresence>
        {open && (
          <div
            id="live-card-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Live Public Profile Card Preview"
            className="fixed inset-0 z-modal flex items-end justify-center"
          >
            <motion.div
              variants={backdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-scrim"
              aria-hidden="true"
            />

            <motion.div
              variants={sheetVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="relative z-10 max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl border-t border-edge bg-surface-canvas p-4 pb-8 shadow-modal"
            >
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-edge-strong" aria-hidden="true" />
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-heading text-base font-bold text-ink">
                  Your Live Public Card
                </h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close live card preview"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface text-ink-secondary hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <LiveProfileCard {...props} layoutPrefix="drawer" disableViewTransition />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
