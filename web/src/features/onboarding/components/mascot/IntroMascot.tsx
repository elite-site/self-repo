import React, { useEffect, useId, useRef, useState } from 'react';
import { motion, type TargetAndTransition, type Transition } from 'framer-motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS } from '@/shared/lib/motion';
import type { MascotMood, OnboardingStepIndex } from '../../types';
import { useMascotEyeTracking } from '../../hooks/useMascotEyeTracking';
import { useMorphPath } from '../../hooks/useMorphPath';
import { AURA_PATHS, MASCOT_BODY_PATH, MOUTH_PATHS, PROP_PATHS } from './mascotPaths';

export interface IntroMascotProps {
  mood: MascotMood;
  step: OnboardingStepIndex;
  compact?: boolean;
  className?: string;
}

const BLINK_MIN_MS = 2800;
const BLINK_MAX_MS = 5200;
const BLINK_DURATION_MS = 140;

function resolvePropIndex(step: OnboardingStepIndex, mood: MascotMood): OnboardingStepIndex {
  if (mood === 'syncing') return 1;
  if (mood === 'reading') return 2;
  if (mood === 'celebrating' || mood === 'launching') return 5;
  return step;
}

function getBodyAnimation(
  mood: MascotMood,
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
      // A held droop, not a loop: the mascot should not animate forever.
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

export const IntroMascot: React.FC<IntroMascotProps> = ({
  mood,
  step,
  compact = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const bodyGradientId = `mascot-body-grad-${uid}`;
  const highlightGradientId = `mascot-specular-grad-${uid}`;
  const haloGradientId = `mascot-halo-grad-${uid}`;

  const shouldReduce = useReducedMotion();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const auraRef = useRef<SVGPathElement | null>(null);
  const mouthRef = useRef<SVGPathElement | null>(null);
  const propRef = useRef<SVGPathElement | null>(null);

  const [isBlinking, setIsBlinking] = useState(false);

  const eyeTrackingEnabled = mood !== 'celebrating' && mood !== 'sleepy';
  const { leftX, leftY, rightX, rightY } = useMascotEyeTracking(
    svgRef,
    'left-eye-socket',
    'right-eye-socket',
    eyeTrackingEnabled,
  );

  useMorphPath(auraRef, AURA_PATHS[step], 0.55);
  useMorphPath(mouthRef, MOUTH_PATHS[mood], 0.35);
  useMorphPath(propRef, PROP_PATHS[resolvePropIndex(step, mood)], 0.45);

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

  const sizeClass = compact ? 'h-14 w-14' : 'h-48 w-48 sm:h-56 sm:w-56';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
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
        className={`${sizeClass} overflow-visible`}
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

        {/* Layer 1: Morphing Backdrop Aura */}
        <circle cx="140" cy="140" r="126" fill={`url(#${haloGradientId})`} />
        <motion.path
          ref={auraRef}
          id="mascot-aura"
          d={AURA_PATHS[step]}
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

        {/* Layer 2: Floating Orbit Accents */}
        <motion.g
          id="mascot-orbit-accents"
          animate={{ y: 0, opacity: isSleepy ? 0.35 : 0.8 }}
          transition={{ duration: 0.2 }}
        >
          <text
            x="40"
            y="62"
            fill="var(--brand)"
            fontSize="13"
            fontWeight="700"
            fontFamily="var(--font-mono, monospace)"
            opacity="0.75"
          >
            &lt;/&gt;
          </text>
          <path
            d="M 232 52 L 234.5 58.5 L 241 61 L 234.5 63.5 L 232 70 L 229.5 63.5 L 223 61 L 229.5 58.5 Z"
            fill={isCelebrating ? 'var(--status-approved)' : 'var(--brand)'}
            opacity="0.85"
          />
          <circle cx="48" cy="212" r="3.5" fill="var(--brand-ring)" opacity="0.7" />
        </motion.g>

        {/* Layer 3: Body & Head Silhouette */}
        <motion.g
          id="mascot-body-rig"
          animate={bodyAnim.animate}
          transition={bodyAnim.transition}
          style={{ transformOrigin: '140px 206px' }}
        >
          {/* Antenna */}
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

          {/* Side Ear Pods */}
          <rect
            x="63"
            y="122"
            width="12"
            height="32"
            rx="6"
            fill="var(--brand-hover)"
          />
          <rect
            x="205"
            y="122"
            width="12"
            height="32"
            rx="6"
            fill="var(--brand-hover)"
          />

          {/* 3D Shaded Squircle Body */}
          <path id="mascot-silhouette" d={MASCOT_BODY_PATH} fill={`url(#${bodyGradientId})`} />
          <path d={MASCOT_BODY_PATH} fill={`url(#${highlightGradientId})`} />

          {/* High-Contrast Visor Screen */}
          <rect
            id="mascot-visor"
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

          {/* Subtle Chest Spark Emblem */}
          <path
            d="M 140 179 L 142.2 184.8 L 148 187 L 142.2 189.2 L 140 195 L 137.8 189.2 L 132 187 L 137.8 184.8 Z"
            fill="#FFFFFF"
            fillOpacity="0.9"
          />

          {/* Layer 4: Eyes */}
          <g id="mascot-eyes">
            {isCelebrating ? (
              <>
                <path
                  id="left-eye-socket"
                  d="M 107 128 Q 118 115 129 128"
                  fill="none"
                  stroke="var(--text-inverse)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  id="right-eye-socket"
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
                <g id="left-eye-socket">
                  <ellipse
                    cx="118"
                    cy="126"
                    rx="12.5"
                    ry="14.5"
                    fill="#FFFFFF"
                    stroke="var(--text-inverse)"
                    strokeWidth="2"
                  />
                  <motion.g
                    animate={
                      !shouldReduce && mood === 'syncing'
                        ? { x: [-3, 3, -3] }
                        : { x: 0 }
                    }
                    transition={
                      !shouldReduce && mood === 'syncing'
                        ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
                        : { duration: 0.15 }
                    }
                  >
                    <motion.circle
                      id="left-pupil"
                      cx="118"
                      cy="126"
                      r="6.2"
                      fill="var(--slate-900, #0F172A)"
                      style={{ x: leftX, y: leftY }}
                    />
                    <motion.circle
                      id="left-catchlight"
                      cx="120.4"
                      cy="123.5"
                      r="2.2"
                      fill="#FFFFFF"
                      style={{ x: leftX, y: leftY }}
                    />
                    <motion.circle
                      cx="115.6"
                      cy="128.4"
                      r="1"
                      fill="#FFFFFF"
                      style={{ x: leftX, y: leftY }}
                    />
                  </motion.g>
                </g>

                <g id="right-eye-socket">
                  <ellipse
                    cx="162"
                    cy="126"
                    rx="12.5"
                    ry="14.5"
                    fill="#FFFFFF"
                    stroke="var(--text-inverse)"
                    strokeWidth="2"
                  />
                  <motion.g
                    animate={
                      !shouldReduce && mood === 'syncing'
                        ? { x: [-3, 3, -3] }
                        : { x: 0 }
                    }
                    transition={
                      !shouldReduce && mood === 'syncing'
                        ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
                        : { duration: 0.15 }
                    }
                  >
                    <motion.circle
                      id="right-pupil"
                      cx="162"
                      cy="126"
                      r="6.2"
                      fill="var(--slate-900, #0F172A)"
                      style={{ x: rightX, y: rightY }}
                    />
                    <motion.circle
                      id="right-catchlight"
                      cx="164.4"
                      cy="123.5"
                      r="2.2"
                      fill="#FFFFFF"
                      style={{ x: rightX, y: rightY }}
                    />
                    <motion.circle
                      cx="159.6"
                      cy="128.4"
                      r="1"
                      fill="#FFFFFF"
                      style={{ x: rightX, y: rightY }}
                    />
                  </motion.g>
                </g>
              </motion.g>
            )}
          </g>

          {/* Layer 5: Morphing Mouth */}
          <path
            ref={mouthRef}
            id="mascot-mouth"
            d={MOUTH_PATHS[mood]}
            fill="none"
            stroke="var(--text-inverse)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Layer 6: Waving / Pointing Hands */}
          <g id="mascot-hands">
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
                  : mood === 'greeting'
                    ? { y: -10, rotate: [0, 20, -10, 20, 0] }
                    : isCelebrating
                      ? { y: -16, rotate: 22 }
                      : mood === 'nodding'
                        ? { y: -6, rotate: 10 }
                        : isSleepy
                          ? { y: 6, rotate: 0 }
                          : { y: 0, rotate: 0 }
              }
              transition={
                mood === 'greeting' && !shouldReduce
                  ? { duration: 1.1, ease: 'easeInOut' }
                  : MOTION_SPRINGS.spring
              }
              style={{ transformOrigin: '227px 162px' }}
            />
          </g>
        </motion.g>

        {/* Layer 7: Contextual Morphing Prop Badge */}
        <g id="mascot-prop-slot" transform="translate(190, 174)">
          <circle
            cx="24"
            cy="24"
            r="22"
            fill="var(--surface)"
            stroke={
              mood === 'error_gentle'
                ? 'var(--warning)'
                : isCelebrating
                  ? 'var(--status-approved)'
                  : 'var(--brand-ring)'
            }
            strokeWidth="2.5"
          />
          <g transform="translate(12, 12)">
            <path
              ref={propRef}
              id="mascot-prop-shape"
              d={PROP_PATHS[resolvePropIndex(step, mood)]}
              fill={
                mood === 'error_gentle'
                  ? 'var(--warning)'
                  : isCelebrating
                    ? 'var(--status-approved)'
                    : 'var(--brand)'
              }
            />
          </g>
        </g>
      </svg>
    </div>
  );
};
