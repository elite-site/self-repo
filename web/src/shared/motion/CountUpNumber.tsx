import React from 'react';
import { cn } from '@/shared/lib/cn';
import { useCountUp } from '@/shared/hooks/useCountUp';

export interface CountUpNumberProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  format?: (value: number) => string;
  className?: string;
}

/**
 * `JetBrains Mono` `tabular-nums` animated telemetry counter powered by `useCountUp`.
 * Automatically renders the final target immediately under `prefers-reduced-motion`.
 */
export const CountUpNumber: React.FC<CountUpNumberProps> = ({
  value,
  duration = 0.7,
  prefix = '',
  suffix = '',
  format,
  className,
}) => {
  const current = useCountUp(value, duration);
  const formatted = format ? format(current) : current.toLocaleString();

  return (
    <span className={cn('font-mono tabular-nums', className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};
