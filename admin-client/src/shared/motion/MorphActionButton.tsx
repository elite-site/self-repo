import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, AlertCircle } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, MOTION_DURATIONS } from '@/shared/lib/motion';

export type MorphActionStatus = 'idle' | 'loading' | 'success' | 'error';

export interface MorphActionButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  status?: MorphActionStatus;
  idleLabel: React.ReactNode;
  loadingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<'primary' | 'secondary' | 'danger', string> = {
  primary: 'bg-brand text-on-primary hover:bg-brand-hover border border-transparent shadow-xs',
  secondary: 'bg-surface text-ink hover:bg-surface-sunken border border-edge shadow-xs',
  danger: 'bg-status-solid-rejected text-on-primary hover:opacity-90 border border-transparent shadow-xs',
};

export const MorphActionButton: React.FC<MorphActionButtonProps> = ({
  status = 'idle',
  idleLabel,
  loadingLabel = 'Working',
  successLabel = 'Done',
  errorLabel = 'Retry',
  variant = 'primary',
  icon,
  disabled,
  className = '',
  type = 'button',
  ...rest
}) => {
  const shouldReduce = useReducedMotion();
  const isBusy = status === 'loading';
  const isDisabled = Boolean(disabled) || isBusy;

  const activeVariantClass =
    status === 'success'
      ? 'bg-status-solid-approved text-on-primary border border-transparent shadow-xs'
      : status === 'error'
        ? 'bg-status-solid-rejected text-on-primary border border-transparent shadow-xs'
        : VARIANT_CLASSES[variant];

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      aria-busy={isBusy}
      aria-live="polite"
      layout={!shouldReduce}
      transition={shouldReduce ? { duration: 0 } : MOTION_SPRINGS.tab}
      whileTap={shouldReduce || isDisabled ? undefined : { scale: 0.97 }}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 font-ui text-xs font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer ${activeVariantClass} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      <AnimatePresence mode="wait" initial={false}>
        {status === 'loading' && (
          <motion.span
            key="loading"
            initial={shouldReduce ? { opacity: 1 } : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            transition={{ duration: shouldReduce ? 0 : MOTION_DURATIONS.fast }}
            className="inline-flex items-center gap-2"
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{loadingLabel}</span>
          </motion.span>
        )}

        {status === 'success' && (
          <motion.span
            key="success"
            initial={shouldReduce ? { opacity: 1 } : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            transition={{ duration: shouldReduce ? 0 : MOTION_DURATIONS.fast }}
            className="inline-flex items-center gap-1.5"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{successLabel}</span>
          </motion.span>
        )}

        {status === 'error' && (
          <motion.span
            key="error"
            initial={shouldReduce ? { opacity: 1 } : { opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, x: 4 }}
            transition={{ duration: shouldReduce ? 0 : MOTION_DURATIONS.fast }}
            className="inline-flex items-center gap-1.5"
          >
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <span>{errorLabel}</span>
          </motion.span>
        )}

        {status === 'idle' && (
          <motion.span
            key="idle"
            initial={shouldReduce ? { opacity: 1 } : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
            transition={{ duration: shouldReduce ? 0 : MOTION_DURATIONS.fast }}
            className="inline-flex items-center gap-2"
          >
            {icon ? <span aria-hidden="true">{icon}</span> : null}
            <span>{idleLabel}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
};
