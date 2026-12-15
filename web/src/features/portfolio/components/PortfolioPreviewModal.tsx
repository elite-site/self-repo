import React, { useEffect, useRef } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'framer-motion';
import { X } from 'lucide-react';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import {
  MOTION_SPRINGS,
  selectVariantsByName,
  transitionReduced,
} from '@/shared/lib/motion';

export interface PortfolioPreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const SHEET_DISMISS_OFFSET_PX = 100;
const SHEET_DISMISS_VELOCITY_PX = 450;

/**
 * Responsive MorphModal for portfolio previews: centered dialog on desktop,
 * iOS draggable bottom sheet (`drag="y"`, grab pill, `rounded-t-[28px]`) on iPhone.
 */
export const PortfolioPreviewModal: React.FC<PortfolioPreviewModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  badge,
  footer,
  children,
}) => {
  const isDesktop = useMediaQuery('(min-width: 768px)', true);
  const shouldReduce = useReducedMotion();
  const dragControls = useDragControls();
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      restoreFocusRef.current = document.activeElement as HTMLElement | null;
    }
  }, [open]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > SHEET_DISMISS_OFFSET_PX || info.velocity.y > SHEET_DISMISS_VELOCITY_PX) {
      onClose();
    }
  };

  const backdropVariants = selectVariantsByName(shouldReduce, 'modalBackdrop');
  const panelVariants = selectVariantsByName(shouldReduce, 'modalPanel');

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
                variants={backdropVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="fixed inset-0 z-modal bg-scrim backdrop-blur-sm"
              />
            </DialogPrimitive.Overlay>

            <DialogPrimitive.Content
              forceMount
              onOpenAutoFocus={(event) => {
                if (!panelRef.current) return;
                event.preventDefault();
                panelRef.current.focus();
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                restoreFocusRef.current?.focus();
              }}
              className={cn(
                'fixed z-modal outline-none',
                isDesktop
                  ? 'inset-0 m-auto flex h-fit max-h-[calc(100dvh-2.5rem)] w-[calc(100%-2rem)] max-w-[640px]'
                  : 'inset-x-0 bottom-0',
              )}
            >
              {isDesktop ? (
                <motion.div
                  ref={panelRef}
                  tabIndex={-1}
                  variants={panelVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="flex max-h-[calc(100dvh-2.5rem)] w-full flex-col overflow-hidden rounded-2xl border border-edge bg-surface text-ink shadow-modal"
                >
                  <div className="flex items-start justify-between gap-4 border-b border-edge px-6 py-4">
                    <div className="min-w-0 space-y-1">
                      {badge && <div className="mb-1">{badge}</div>}
                      <DialogPrimitive.Title className="font-heading text-headline-sm font-bold text-ink">
                        {title}
                      </DialogPrimitive.Title>
                      {subtitle ? (
                        <DialogPrimitive.Description className="text-body-sm text-ink-secondary">
                          {subtitle}
                        </DialogPrimitive.Description>
                      ) : (
                        <DialogPrimitive.Description className="sr-only">
                          {title} preview
                        </DialogPrimitive.Description>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close preview"
                      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge bg-surface-sunken text-ink-muted transition-colors hover:border-edge-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                    >
                      <X size={18} strokeWidth={1.85} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>

                  {footer && (
                    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-edge px-6 py-4">
                      {footer}
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  ref={panelRef}
                  tabIndex={-1}
                  initial={shouldReduce ? { opacity: 0 } : { y: '100%', opacity: 0.9 }}
                  animate={shouldReduce ? { opacity: 1 } : { y: 0, opacity: 1 }}
                  exit={shouldReduce ? { opacity: 0 } : { y: '100%', opacity: 0.9 }}
                  transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
                  drag={shouldReduce ? false : 'y'}
                  dragControls={dragControls}
                  dragListener={false}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0.04, bottom: 0.45 }}
                  onDragEnd={handleDragEnd}
                  className="flex max-h-[86dvh] w-full flex-col rounded-t-[28px] border-t border-edge-strong/70 bg-surface/95 text-ink shadow-drawer backdrop-blur-2xl safe-area-pb"
                >
                  <div
                    onPointerDown={(e) => {
                      if (!shouldReduce) dragControls.start(e);
                    }}
                    className="shrink-0 touch-none border-b border-edge px-5 pb-3 pt-2.5"
                  >
                    <div aria-hidden="true" className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-edge-strong" />
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        {badge && <div className="mb-1">{badge}</div>}
                        <DialogPrimitive.Title className="font-heading text-headline-sm font-bold text-ink">
                          {title}
                        </DialogPrimitive.Title>
                        {subtitle ? (
                          <DialogPrimitive.Description className="text-body-xs text-ink-secondary">
                            {subtitle}
                          </DialogPrimitive.Description>
                        ) : (
                          <DialogPrimitive.Description className="sr-only">
                            {title} preview
                          </DialogPrimitive.Description>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close preview"
                        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge bg-surface-sunken text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                      >
                        <X size={18} strokeWidth={1.85} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

                  {footer && (
                    <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-edge px-5 py-3.5">
                      {footer}
                    </div>
                  )}
                </motion.div>
              )}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
};

export default PortfolioPreviewModal;
