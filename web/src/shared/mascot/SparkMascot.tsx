import React, { useEffect, useId, useRef, useState } from 'react';
import { motion, type TargetAndTransition, type Transition } from 'framer-motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import {
  AURA_PATHS,
  MASCOT_BODY_PATH,
  MOUTH_PATHS,
  PROP_PATHS,
  type SparkMood,
  type SparkStageIndex,
} from './sparkPaths';
import { useSparkEyeTracking } from './useSparkEyeTracking';

export interface SparkMascotProps {
  mood?: SparkMood;
  stage?: SparkStageIndex;
  compact?: boolean;
  /** Lazily loads GSAP MorphSVG when morphing aura/mouth/prop paths. */
  enableMorph?: boolean;
  className?: string;
}

const BLINK_MIN_MS = 2800;
const BLINK_MAX_MS = 5200;
const BLINK_DURATION_MS = 140;

function resolvePropIndex(stage: SparkStageIndex, mood: SparkMood): SparkStageIndex {
  if (mood === 'syncing') return 1;
  if (mood === 'reading') return 2;
  if (mood === 'celebrating' || mood === 'launching') return 5;
  return stage;
}

function getBodyAnimation(
  mood: SparkMood,
  shouldReduce: boolean,
): { animate: TargetAndTransition; transition: Transition } {
  if (shouldReduce) {
    return { animate: { x: 0, y: 0, rotate: 0, scale: 1 }, transition: { duration: 0 } };
  }

  switch (mood) {
    case 'greeting':
      return {
        animate: { y: [8, -4, 0], rotate: [0, -2, 0], scale: 1 },
        transition: { duration: 0.65, ease: 'easeOut' },
      };
    case 'curious':
      return { animate: { rotate: 6, y: 0, scale: 1 }, transition: MOTION_SPRINGS.spring };
    case 'listening':
      return {
        animate: { y: [0, 2, 0], rotate: 2, scale: 1 },
        transition: { duration: 1.6, repeat: Infinity, ease: 'easeInOut' },
      };
    case 'syncing':
      return {
        animate: { y: [0, -3, 0], rotate: [0, 1.5, -1.5, 0], scale: 1 },
        transition: { duration: 1.2, repeat: Infinity, ease: 'easeInOut' },
      };
    case 'impressed':
      return {
        animate: { scale: [1, 1.07, 1], y: [0, -6, 0], rotate: 0 },
        transition: { duration: 0.5, ease: 'easeOut' },
      };
    case 'reading':
      return { animate: { y: 3, rotate: -2, scale: 1 }, transition: MOTION_SPRINGS.spring };
    case 'nodding':
      return {
        animate: { y: [0, 6, 0], rotate: 0, scale: 1 },
        transition: { duration: 0.36, ease: 'easeInOut' },
      };
    case 'supportive':
      return { animate: { rotate: -4, y: 0, scale: 1 }, transition: MOTION_SPRINGS.spring };
    case 'error_gentle':
      return {
        animate: { x: [-4, 4, -3, 3, 0], rotate: [0, -2, 2, 0] },
        transition: { duration: 0.42, ease: 'easeInOut' },
      };
    case 'sleepy':
      return { animate: { scale: 1, y: 2, rotate: -2 }, transition: { duration: 0.4, ease: 'easeOut' } };
    case 'celebrating':
      return {
        animate: { y: [0, -14, 0], scale: [1, 1.05, 1], rotate: [0, -3, 3, 0] },
        transition: { duration: 0.75, ease: 'easeOut' },
      };
    case 'launching':
      return {
        animate: { y: -12, scale: 0.92, rotate: 0 },
        transition: MOTION_SPRINGS.tab,
      };
  }
}

function useLazyMorphPath(
  pathRef: React.RefObject<SVGPathElement | null>,
  targetPathD: string,
  durationSec: number,
  enabled: boolean,
): void {
  const shouldReduce = useReducedMotion();

  useEffect(() => {
    const el = pathRef.current;
    if (!el) return;

    if (!enabled || shouldReduce || typeof el.getTotalLength !== 'function') {
      el.setAttribute('d', targetPathD);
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
          morphSVG: { shape: targetPathD, shapeIndex: 'auto' },
          ease: 'power3.inOut',
          overwrite: 'auto',
        });
      })
      .catch(() => {
        if (!cancelled && pathRef.current) {
          pathRef.current.setAttribute('d', targetPathD);
        }
      });

    return () => {
      cancelled = true;
      activeTween?.kill();
    };
  }, [pathRef, targetPathD, durationSec, enabled, shouldReduce]);
}

/**
 * Lightweight, shareable Spark mascot SVG core for Public pages and shared
 * stages. Keeps GSAP MorphSVG lazy-loaded so initial public FCP stays fast.
 */
export const SparkMascot: React.FC<SparkMascotProps> = ({
  mood = 'greeting',
  stage = 0,
  compact = false,
  enableMorph = true,
  className,
}) => {
  const uid = useId().replace(/:/g, '');
  const bodyGradientId = `spark-body-grad-${uid}`;
  const highlightGradientId = `spark-specular-grad-${uid}`;
  const haloGradientId = `spark-halo-grad-${uid}`;

  const shouldReduce = useReducedMotion();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const auraRef = useRef<SVGPathElement | null>(null);
  const mouthRef = useRef<SVGPathElement | null>(null);
  const propRef = useRef<SVGPathElement | null>(null);
  const [isBlinking, setIsBlinking] = useState(false);

  const eyeTrackingEnabled = mood !== 'celebrating' && mood !== 'sleepy';
  const { leftX, leftY, rightX, rightY } = useSparkEyeTracking(
    svgRef,
    `left-eye-socket-${uid}`,
    `right-eye-socket-${uid}`,
    eyeTrackingEnabled,
  );

  useLazyMorphPath(auraRef, AURA_PATHS[stage], 0.55, enableMorph);
  useLazyMorphPath(mouthRef, MOUTH_PATHS[mood], 0.35, enableMorph);
  useLazyMorphPath(propRef, PROP_PATHS[resolvePropIndex(stage, mood)], 0.45, enableMorph);

  useEffect(() => {
    if (shouldReduce || mood === 'celebrating' || mood === 'sleepy') {
      setIsBlinking(false);
      return;
    }

    let nextTimer: ReturnType<typeof setTimeout> | null = null;
    let openTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleBlink = () => {
      const delay = BLINK_MIN_MS + Math.random() * (BLINK_MAX_MS - BLINK_MIN_MS);
      nextTimer = setTimeout(() => {
        setIsBlinking(true);
        openTimer = setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, BLINK_DURATION_MS);
      }, delay);
    };

    scheduleBlink();

    return () => {
      if (nextTimer) clearTimeout(nextTimer);
      if (openTimer) clearTimeout(openTimer);
    };
  }, [shouldReduce, mood]);

  const bodyAnim = getBodyAnimation(mood, shouldReduce);
  const isImpressed = mood === 'impressed';
  const isSleepy = mood === 'sleepy';
  const isCelebrating = mood === 'celebrating' || mood === 'launching';

  const sizeClass = compact ? 'h-14 w-14' : 'h-40 w-40 sm:h-48 sm:w-48';

  return (
    <div
      className={cn('relative inline-flex select-none items-center justify-center', className)}
      style={
        shouldReduce
          ? undefined
          : {
              background:
                'radial-gradient(circle at center, rgba(225, 29, 72, 0.22) 0%, rgba(225, 29, 72, 0.06) 46%, transparent 72%)',
            }
      }
    >
      <svg
        ref={svgRef}
        viewBox="0 0 280 280"
        aria-hidden="true"
        focusable="false"
        className={cn(sizeClass, 'overflow-visible')}
      >
        <defs>
          <linearGradient id={bodyGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--brand)" />
            <stop offset="100%" stopColor="var(--brand-hover)" />
          </linearGradient>

          <linearGradient id={highlightGradientId} x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#FB7185" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#FB7185" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
          </linearGradient>

          <radialGradient id={haloGradientId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="140" cy="140" r="126" fill={`url(#${haloGradientId})`} />
        <motion.path
          ref={auraRef}
          d={AURA_PATHS[stage]}
          fill="var(--brand-soft)"
          stroke="var(--brand-ring)"
          strokeOpacity={isSleepy ? 0.25 : 0.45}
          strokeWidth={1.5}
          animate={
            shouldReduce
              ? { scale: 1, opacity: isSleepy ? 0.55 : 1 }
              : isImpressed
                ? { scale: [1, 1.08, 1], opacity: 1 }
                : { scale: 1, opacity: isSleepy ? 0.55 : 1 }
          }
          transition={{ duration: 0.45, ease: 'easeOut' }}
          style={{ transformOrigin: '140px 140px' }}
        />

        <motion.g
          animate={bodyAnim.animate}
          transition={bodyAnim.transition}
          style={{ transformOrigin: '140px 206px' }}
        >
          <line
            x1="140"
            y1="74"
            x2="140"
            y2="56"
            stroke="var(--brand-hover)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <motion.circle
            cx="140"
            cy="50"
            r="7"
            fill={
              mood === 'error_gentle'
                ? 'var(--warning)'
                : isCelebrating
                  ? 'var(--status-approved)'
                  : 'var(--brand)'
            }
            stroke="#FB7185"
            strokeWidth="2"
            animate={
              shouldReduce
                ? { scale: 1 }
                : mood === 'syncing'
                  ? { scale: [1, 1.25, 1] }
                  : { scale: 1 }
            }
            transition={
              mood === 'syncing' && !shouldReduce
                ? { duration: 0.8, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.2 }
            }
            style={{ transformOrigin: '140px 50px' }}
          />

          <rect x="63" y="122" width="12" height="32" rx="6" fill="var(--brand-hover)" />
          <rect x="205" y="122" width="12" height="32" rx="6" fill="var(--brand-hover)" />

          <path d={MASCOT_BODY_PATH} fill={`url(#${bodyGradientId})`} />
          <path d={MASCOT_BODY_PATH} fill={`url(#${highlightGradientId})`} />

          <rect
            x="88"
            y="94"
            width="104"
            height="74"
            rx="22"
            fill="var(--surface-inverse)"
            stroke="var(--brand-ring)"
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />

          <path
            d="M 140 179 L 142.2 184.8 L 148 187 L 142.2 189.2 L 140 195 L 137.8 189.2 L 132 187 L 137.8 184.8 Z"
            fill="#FFFFFF"
            fillOpacity="0.9"
          />

          <g>
            {isCelebrating ? (
              <>
                <path
                  id={`left-eye-socket-${uid}`}
                  d="M 107 128 Q 118 115 129 128"
                  fill="none"
                  stroke="var(--text-inverse)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  id={`right-eye-socket-${uid}`}
                  d="M 151 128 Q 162 115 173 128"
                  fill="none"
                  stroke="var(--text-inverse)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <motion.g
                animate={
                  isSleepy
                    ? { scaleY: 0.45 }
                    : isBlinking
                      ? { scaleY: 0.08 }
                      : isImpressed
                        ? { scale: 1.15 }
                        : { scaleY: 1, scale: 1 }
                }
                transition={{ duration: shouldReduce ? 0 : 0.12 }}
                style={{ transformOrigin: '140px 126px' }}
              >
                <g id={`left-eye-socket-${uid}`}>
                  <ellipse
                    cx="118"
                    cy="126"
                    rx="12.5"
                    ry="14.5"
                    fill="#FFFFFF"
                    stroke="var(--text-inverse)"
                    strokeWidth="2"
                  />
                  <motion.circle
                    cx="118"
                    cy="126"
                    r="6.2"
                    fill="var(--slate-900, #0F172A)"
                    style={{ x: leftX, y: leftY }}
                  />
                  <motion.circle
                    cx="120.4"
                    cy="123.5"
                    r="2.2"
                    fill="#FFFFFF"
                    style={{ x: leftX, y: leftY }}
                  />
                </g>

                <g id={`right-eye-socket-${uid}`}>
                  <ellipse
                    cx="162"
                    cy="126"
                    rx="12.5"
                    ry="14.5"
                    fill="#FFFFFF"
                    stroke="var(--text-inverse)"
                    strokeWidth="2"
                  />
                  <motion.circle
                    cx="162"
                    cy="126"
                    r="6.2"
                    fill="var(--slate-900, #0F172A)"
                    style={{ x: rightX, y: rightY }}
                  />
                  <motion.circle
                    cx="164.4"
                    cy="123.5"
                    r="2.2"
                    fill="#FFFFFF"
                    style={{ x: rightX, y: rightY }}
                  />
                </g>
              </motion.g>
            )}
          </g>

          <path
            ref={mouthRef}
            d={MOUTH_PATHS[mood]}
            fill="none"
            stroke="var(--text-inverse)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <motion.rect
            x="44"
            y="148"
            width="18"
            height="28"
            rx="9"
            fill={`url(#${bodyGradientId})`}
            animate={
              shouldReduce
                ? { y: 0, rotate: 0 }
                : isCelebrating
                  ? { y: -16, rotate: -22 }
                  : isSleepy
                    ? { y: 6, rotate: 0 }
                    : { y: 0, rotate: 0 }
            }
            transition={MOTION_SPRINGS.spring}
            style={{ transformOrigin: '53px 162px' }}
          />
          <motion.rect
            x="218"
            y="148"
            width="18"
            height="28"
            rx="9"
            fill={`url(#${bodyGradientId})`}
            animate={
              shouldReduce
                ? { y: 0, rotate: 0 }
                : isCelebrating
                  ? { y: -16, rotate: 22 }
                  : isSleepy
                    ? { y: 6, rotate: 0 }
                    : { y: 0, rotate: 0 }
            }
            transition={MOTION_SPRINGS.spring}
            style={{ transformOrigin: '227px 162px' }}
          />
        </motion.g>

        <g transform="translate(212, 184)">
          <circle
            cx="12"
            cy="12"
            r="16"
            fill="var(--surface)"
            stroke="var(--brand-ring)"
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
          <path
            ref={propRef}
            d={PROP_PATHS[resolvePropIndex(stage, mood)]}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
};
