/**
 * Animated circular progress ring — DESIGN.md §5.3
 *
 * SVG-based, zero-dependency radial progress indicator. Animates the
 * stroke-dashoffset from 0 → target on mount. Works in both light and dark
 * mode; stroke color comes from a CSS class passed by the caller.
 *
 * Usage:
 *   <RadialRing value={68} size={96} strokeWidth={8} className="text-brand" />
 */

import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

export interface RadialRingProps {
  /** Percentage 0–100 */
  value: number;
  /** Diameter of the SVG in px. Default 96. */
  size?: number;
  /** Ring stroke width in px. Default 8. */
  strokeWidth?: number;
  /** Tailwind text-color class applied to the progress arc. Default 'text-brand'. */
  className?: string;
  /** Content rendered inside the ring. Defaults to `{value}%`. */
  children?: React.ReactNode;
  /** Accessible label for the progress value. */
  label?: string;
}

/**
 * Lightweight SVG radial progress ring with a one-shot fill animation.
 * Uses `stroke-dashoffset` animation — no canvas, no library.
 */
export const RadialRing: React.FC<RadialRingProps> = ({
  value,
  size = 96,
  strokeWidth = 8,
  className = 'text-brand',
  children,
  label,
}) => {
  const circleRef = useRef<SVGCircleElement>(null);
  const guideRef = useRef<SVGCircleElement>(null);
  const shouldReduce = useReducedMotion();

  const outerRadius = Math.max((size - 2) / 2, 1);
  const radius = Math.max((size - strokeWidth) / 2 - 3, strokeWidth);
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  useEffect(() => {
    const el = circleRef.current;
    const guideEl = guideRef.current;
    if (!el) return;

    const targetOffset = circumference * (1 - Math.min(Math.max(value, 0), 100) / 100);

    if (shouldReduce) {
      el.style.transition = '';
      el.style.strokeDashoffset = String(targetOffset);
      if (guideEl) {
        guideEl.style.transition = '';
        guideEl.style.opacity = '1';
      }
      return;
    }

    // Start fully hidden, then animate smoothly with ease-in-out to target.
    el.style.strokeDashoffset = String(circumference);
    if (guideEl) guideEl.style.opacity = '0';
    const raf = requestAnimationFrame(() => {
      el.style.transition = 'stroke-dashoffset 0.85s cubic-bezier(0.4, 0, 0.2, 1)';
      el.style.strokeDashoffset = String(targetOffset);
      if (guideEl) {
        guideEl.style.transition = 'opacity 0.55s cubic-bezier(0.4, 0, 0.2, 1)';
        guideEl.style.opacity = '1';
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [value, circumference, shouldReduce]);

  return (
    <div
      role="img"
      aria-label={label ?? `${value}%`}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        {/* Main track — kept as first <circle> with stroke-edge for test contract */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-edge"
        />
        {/* Subtle concentric outer guide track ring */}
        <circle
          ref={guideRef}
          cx={center}
          cy={center}
          r={outerRadius}
          fill="none"
          strokeWidth={1}
          strokeDasharray="2 3"
          className="stroke-edge-strong/70"
        />
        {/* Progress arc */}
        <circle
          ref={circleRef}
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          style={{ strokeDasharray: circumference }}
          className={`stroke-current ${className}`}
        />
      </svg>
      {/* Inner content */}
      <div className="relative z-10 flex flex-col items-center justify-center">
        {children ?? (
          <span className="font-heading text-headline-sm font-bold tabular-nums text-ink">
            {value}%
          </span>
        )}
      </div>
    </div>
  );
};
