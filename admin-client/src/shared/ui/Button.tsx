import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Loader2, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon-only';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface CommonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: React.ReactNode;
  iconPosition?: 'start' | 'end';
  icon?: LucideIcon;
}

export type LabelledButtonProps = CommonProps & {
  iconOnly?: false;
  children?: React.ReactNode;
};

export type IconOnlyButtonProps = CommonProps & {
  iconOnly?: true;
  icon: LucideIcon;
  children?: never;
  'aria-label': string;
};

export type ButtonProps = LabelledButtonProps | IconOnlyButtonProps;

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-ui font-semibold ' +
  'transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-fast ease-standard active:brightness-95 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring ' +
  'focus-visible:ring-offset-2 focus-visible:ring-offset-surface ' +
  'disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none';

const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[36px] sm:h-9 px-3.5 text-sm',
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-5 text-base',
};

const ICON_SIZE: Record<ButtonSize, number> = { sm: 16, md: 18, lg: 20 };

const ICON_ONLY_SIZE: Record<ButtonSize, string> = {
  sm: 'size-11 sm:size-9',
  md: 'size-11',
  lg: 'size-12',
};

const VARIANT: Record<Exclude<ButtonVariant, 'icon-only'>, string> = {
  primary: 'bg-brand text-on-brand enabled:hover:bg-brand-hover enabled:hover:shadow-brand',
  secondary:
    'border border-edge bg-surface text-ink enabled:hover:border-edge-strong enabled:hover:bg-surface-sunken',
  ghost: 'bg-transparent text-ink-secondary enabled:hover:bg-surface-sunken enabled:hover:text-ink',
  danger: 'bg-danger text-on-brand enabled:hover:bg-status-solid-rejected',
};

export function buttonVariants({
  variant = 'primary',
  size = 'md',
  iconOnly,
  loading = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  loading?: boolean;
  className?: string;
} = {}): string {
  const isIconOnly = iconOnly ?? variant === 'icon-only';
  const colour = variant === 'icon-only' ? 'secondary' : variant;
  return cn(
    BASE,
    isIconOnly ? `${ICON_ONLY_SIZE[size]} p-0` : SIZE[size],
    VARIANT[colour],
    loading && 'opacity-80',
    className,
  );
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingLabel,
    iconPosition = 'start',
    icon: Icon,
    iconOnly: iconOnlyProp,
    className,
    children,
    disabled = false,
    type = 'button',
    ...rest
  },
  ref,
) {
  const shouldReduce = useReducedMotion();
  const isIconOnly = iconOnlyProp ?? variant === 'icon-only';
  const colour = variant === 'icon-only' ? 'secondary' : variant;
  const isInert = disabled || loading;
  const iconSize = ICON_SIZE[size];

  const iconNode = loading ? (
    <Loader2 size={iconSize} strokeWidth={2} className="animate-spin" aria-hidden="true" />
  ) : Icon ? (
    <Icon size={iconSize} strokeWidth={2} aria-hidden="true" />
  ) : null;

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={isInert}
      aria-busy={loading || undefined}
      className={cn(
        BASE,
        !shouldReduce && !isInert && 'active:scale-[0.985]',
        isIconOnly ? `${ICON_ONLY_SIZE[size]} p-0` : SIZE[size],
        VARIANT[colour],
        loading && 'opacity-80',
        className,
      )}
      {...rest}
    >
      {iconPosition === 'start' && iconNode}
      {!isIconOnly && (loading && loadingLabel ? loadingLabel : children)}
      {iconPosition === 'end' && iconNode}
    </motion.button>
  );
});

export default Button;
