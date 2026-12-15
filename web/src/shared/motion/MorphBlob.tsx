import React, { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/shared/lib/cn';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

/**
 * Default organic morphing aura paths in `viewBox="0 0 280 280"`, matching
 * Spark's `AURA_PATHS` vocabulary.
 */
export const DEFAULT_BLOB_PATHS: readonly string[] = [
  'M 140 24 C 194 24 244 58 252 114 C 260 170 226 236 168 250 C 110 264 42 232 28 174 C 14 116 56 46 112 28 C 122 25 131 24 140 24 Z',
  'M 148 26 C 208 30 248 76 250 132 C 252 188 212 246 150 252 C 88 258 30 218 26 156 C 22 94 74 34 132 26 Z',
  'M 134 22 C 192 20 250 66 254 128 C 258 190 218 242 156 252 C 94 262 38 224 26 162 C 14 100 66 28 134 22 Z',
];

export interface MorphBlobProps {
  paths?: readonly string[];
  activeIndex?: number;
  autoCycle?: boolean;
  intervalMs?: number;
  durationSec?: number;
  tone?: 'brand' | 'subtle';
  accentColor?: string;
  className?: string;
}

/**
 * Organic SVG morphing backdrop halo. Lazy-loads `gsap` + `MorphSVGPlugin`
 * only when animated morphing is active so initial public FCP stays lean.
 * Under `prefers-reduced-motion`, renders the static initial SVG shape.
 */
export const MorphBlob: React.FC<MorphBlobProps> = ({
  paths = DEFAULT_BLOB_PATHS,
  activeIndex,
  autoCycle = true,
  intervalMs = 3800,
  durationSec = 1.6,
  tone = 'brand',
  accentColor = 'var(--brand)',
  className,
}) => {
  const shouldReduce = useReducedMotion();
  const pathRef = useRef<SVGPathElement | null>(null);
  const [internalIndex, setInternalIndex] = useState(0);
  const gradId = useId().replace(/:/g, '');

  const currentIndex =
    typeof activeIndex === 'number' ? activeIndex % paths.length : internalIndex % paths.length;
  const targetD = paths[currentIndex] ?? paths[0];

  useEffect(() => {
    if (shouldReduce || typeof activeIndex === 'number' || !autoCycle || paths.length < 2) {
      return;
    }
    const timer = window.setInterval(() => {
      setInternalIndex((prev) => (prev + 1) % paths.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [shouldReduce, activeIndex, autoCycle, intervalMs, paths.length]);

  useEffect(() => {
    const el = pathRef.current;
    if (!el) return;

    if (shouldReduce || typeof el.getTotalLength !== 'function') {
      el.setAttribute('d', targetD);
      return;
    }

    let cancelled = false;
    let activeTween: { kill: () => void } | null = null;

    Promise.all([import('gsap'), import('gsap/MorphSVGPlugin')])
      .then(([{ default: gsap }, { MorphSVGPlugin }]) => {
        if (cancelled || !pathRef.current) return;
        gsap.registerPlugin(MorphSVGPlugin);
        activeTween = gsap.to(pathRef.current, {
          duration: durationSec,
          morphSVG: { shape: targetD, shapeIndex: 'auto' },
          ease: 'sine.inOut',
          overwrite: 'auto',
        });
      })
      .catch(() => {
        if (!cancelled && pathRef.current) {
          pathRef.current.setAttribute('d', targetD);
        }
      });

    return () => {
      cancelled = true;
      activeTween?.kill();
    };
  }, [targetD, durationSec, shouldReduce]);

  return (
    <svg
      viewBox="0 0 280 280"
      aria-hidden="true"
      focusable="false"
      className={cn('pointer-events-none select-none overflow-visible', className)}
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
          <stop
            offset="0%"
            stopColor={accentColor}
            stopOpacity={tone === 'brand' ? 0.26 : 0.14}
            style={{ transition: 'stop-color 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
          <stop
            offset="65%"
            stopColor={accentColor}
            stopOpacity={tone === 'brand' ? 0.1 : 0.05}
            style={{ transition: 'stop-color 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
          <stop
            offset="100%"
            stopColor={accentColor}
            stopOpacity={0}
            style={{ transition: 'stop-color 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </radialGradient>
      </defs>
      <path
        ref={pathRef}
        d={paths[0]}
        fill={`url(#${gradId})`}
        stroke={accentColor}
        strokeOpacity={tone === 'brand' ? 0.28 : 0.16}
        strokeWidth={1.25}
        style={{ transition: 'stroke 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
      />
    </svg>
  );
};
