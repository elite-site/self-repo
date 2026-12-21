import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'framer-motion';
import { Eye, X } from 'lucide-react';
import { useKeyboardOpen } from '@/shared/hooks/useKeyboardOpen';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { selectVariantsByName } from '@/shared/lib/motion';
import { LiveProfileCard, type LiveProfileCardProps } from './LiveProfileCard';

export type LiveCardDrawerProps = LiveProfileCardProps;

const SHEET_DISMISS_OFFSET_PX = 100;
const SHEET_DISMISS_VELOCITY_PX = 450;

export const LiveCardDrawer: React.FC<LiveCardDrawerProps> = (props) => {
  const [open, setOpen] = useState(false);
  const shouldReduce = useReducedMotion();
  const keyboardOpen = useKeyboardOpen();
  const dragControls = useDragControls();

  const sheetVariants = selectVariantsByName(shouldReduce, 'bottomSheet');
  const backdropVariants = selectVariantsByName(shouldReduce, 'modalBackdrop');

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > SHEET_DISMISS_OFFSET_PX || info.velocity.y > SHEET_DISMISS_VELOCITY_PX) {
      setOpen(false);
    }
  };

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
      {/* Floating Mobile Preview Pill (clears floating iPhone BottomTabBar & auto-hides for keyboard) */}
      <div
        className={cn(
          'pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+var(--safe-area-bottom))] z-overlay flex justify-center px-4 transition-[transform,opacity] duration-quick md:bottom-6',
          keyboardOpen && 'translate-y-4 opacity-0',
        )}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="live-card-mobile-drawer"
          tabIndex={keyboardOpen ? -1 : undefined}
          className={cn(
            'pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-ring bg-brand px-5 py-2.5 font-ui text-sm font-semibold text-on-primary shadow-modal transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
            keyboardOpen && 'pointer-events-none',
          )}
        >
          <Eye className="size-4" aria-hidden="true" />
          <span className="tabular-nums">Preview Live Card ({props.draft.readinessPct}%)</span>
        </button>
      </div>

      {/* iOS Draggable Bottom Sheet Drawer */}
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
              className="fixed inset-0 bg-scrim backdrop-blur-sm"
              aria-hidden="true"
            />

            <motion.div
              variants={sheetVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              drag={shouldReduce ? false : 'y'}
              dragControls={dragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.04, bottom: 0.45 }}
              onDragEnd={handleDragEnd}
              className="relative z-10 flex max-h-[88dvh] w-full flex-col rounded-t-[28px] border-t border-edge-strong/70 bg-surface/95 shadow-drawer backdrop-blur-2xl safe-area-pb"
            >
              <div
                onPointerDown={(e) => {
                  if (!shouldReduce) dragControls.start(e);
                }}
                className="shrink-0 touch-none px-4 pb-2 pt-3"
              >
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-edge-strong" aria-hidden="true" />
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-base font-bold text-ink">
                    Your Live Public Card
                  </h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close live card preview"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface-sunken text-ink-secondary hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-1">
                <LiveProfileCard {...props} layoutPrefix="drawer" disableViewTransition />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
