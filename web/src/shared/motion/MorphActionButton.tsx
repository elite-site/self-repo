import React from 'react';
import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from '@/shared/lib/cn';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionFast, transitionReduced } from '@/shared/lib/motion';

export type MorphButtonStatus = 'idle' | 'loading' | 'success' | 'error';

export interface MorphActionButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children'> {
  status?: MorphButtonStatus;
  label: string;
  loadingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  icon?: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost';
  compactOnLoading?: boolean;
}

const VARIANT_CLASSES: Record<NonNullable<MorphActionButtonProps['variant']>, string> = {
  primary: 'bg-brand text-on-primary hover:bg-brand-hover shadow-brand',
  secondary: 'border border-edge bg-surface text-ink hover:border-edge-strong hover:bg-surface-sunken shadow-xs',
  ghost: 'bg-transparent text-ink-secondary hover:bg-surface-sunken hover:text-ink',
};

/**
 * Pill action button that morphs across `idle` -> `loading` (compact circle
 * spinner) -> `success` (animated checkmark draw) -> `idle`. Disabled while
 * loading (`ERR-21`) and safe under `prefers-reduced-motion`.
 */
export const MorphActionButton: React.FC<MorphActionButtonProps> = ({
  status = 'idle',
  label,
  loadingLabel = 'Working',
  successLabel = 'Done',
  errorLabel = 'Retry',
  icon,
  variant = 'primary',
  compactOnLoading = true,
  disabled,
  className,
  type = 'button',
  onClick,
  ...rest
}) => {
  const shouldReduce = useReducedMotion();
  const isBusy = status === 'loading';
  const isSuccess = status === 'success';
  const isError = status === 'error';
  const isCompact = compactOnLoading && isBusy;

  const accessibleLabel = isBusy
    ? loadingLabel
    : isSuccess
      ? successLabel
      : isError
        ? errorLabel
        : label;

  return (
    <motion.button
      type={type}
      layout={!shouldReduce}
      disabled={disabled || isBusy}
      aria-busy={isBusy}
      aria-label={isCompact ? accessibleLabel : undefined}
      onClick={onClick}
      whileHover={shouldReduce || disabled || isBusy ? undefined : { scale: 1.02 }}
      whileTap={shouldReduce || disabled || isBusy ? undefined : { scale: 0.97 }}
      transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
      className={cn(
        'relative inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full font-ui text-label-lg font-semibold transition-colors duration-quick',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
        'disabled:cursor-not-allowed disabled:opacity-60',
        isCompact ? 'w-11 px-0' : 'px-5 py-2.5',
        isSuccess
          ? 'bg-status-solid-approved text-on-primary shadow-card'
          : isError
            ? 'bg-status-solid-rejected text-on-primary shadow-card'
            : VARIANT_CLASSES[variant],
        className,
      )}
      {...rest}
    >
      {shouldReduce ? (
        isBusy ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="size-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle
                cx="12"
                cy="12"
                r="9"
                stroke="currentColor"
                strokeOpacity="0.28"
                strokeWidth="2.5"
              />
              <path
                d="M12 3a9 9 0 0 1 9 9"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
            {!isCompact && <span>{loadingLabel}</span>}
          </span>
        ) : isSuccess ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="size-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M5 12.5l4.5 4.5L19 7.5"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{successLabel}</span>
          </span>
        ) : (
          <span className="flex items-center justify-center gap-2">
            {icon}
            <span>{isError ? errorLabel : label}</span>
          </span>
        )
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          {isBusy ? (
            <motion.span
              key="loading"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={transitionFast}
              className="flex items-center justify-center gap-2"
            >
              <svg
                className="size-4 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  stroke="currentColor"
                  strokeOpacity="0.28"
                  strokeWidth="2.5"
                />
                <path
                  d="M12 3a9 9 0 0 1 9 9"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
              {!isCompact && <span>{loadingLabel}</span>}
            </motion.span>
          ) : isSuccess ? (
            <motion.span
              key="success"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={MOTION_SPRINGS.spring}
              className="flex items-center justify-center gap-2"
            >
              <svg className="size-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <motion.path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                />
              </svg>
              <span>{successLabel}</span>
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={transitionFast}
              className="flex items-center justify-center gap-2"
            >
              {icon}
              <span>{isError ? errorLabel : label}</span>
            </motion.span>
          )}
        </AnimatePresence>
      )}
    </motion.button>
  );
};
