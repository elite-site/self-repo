import { useEffect, type RefObject } from 'react';
import { useMotionValue, useSpring, type MotionValue } from 'framer-motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

export interface EyeTrackingResult {
  leftX: MotionValue<number>;
  leftY: MotionValue<number>;
  rightX: MotionValue<number>;
  rightY: MotionValue<number>;
}

export const PUPIL_SPRING = { stiffness: 180, damping: 18, mass: 0.4 } as const;

export function useMascotEyeTracking(
  svgRef: RefObject<SVGSVGElement | null>,
  leftSocketId = 'left-eye-socket',
  rightSocketId = 'right-eye-socket',
  enabled = true,
): EyeTrackingResult {
  const shouldReduce = useReducedMotion();
  const rawLeftX = useMotionValue(0);
  const rawLeftY = useMotionValue(0);
  const rawRightX = useMotionValue(0);
  const rawRightY = useMotionValue(0);

  const leftX = useSpring(rawLeftX, PUPIL_SPRING);
  const leftY = useSpring(rawLeftY, PUPIL_SPRING);
  const rightX = useSpring(rawRightX, PUPIL_SPRING);
  const rightY = useSpring(rawRightY, PUPIL_SPRING);

  useEffect(() => {
    const recenter = () => {
      rawLeftX.set(0);
      rawLeftY.set(0);
      rawRightX.set(0);
      rawRightY.set(0);
    };

    if (!enabled || shouldReduce || typeof window === 'undefined') {
      recenter();
      return;
    }

    const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches;
    if (isCoarsePointer) {
      recenter();
      return;
    }

    let rafId = 0;

    const computeOffset = (el: Element | null, clientX: number, clientY: number) => {
      if (!el) return { x: 0, y: 0 };
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const angle = Math.atan2(dy, dx);
      const distance = Math.hypot(dx, dy);
      const maxTravel = Math.max(4, rect.width * 0.24);
      const clamped = Math.min(distance * 0.04, maxTravel);
      return {
        x: Math.cos(angle) * clamped,
        y: Math.sin(angle) * clamped,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const svg = svgRef.current;
        if (!svg) return;
        const leftEl = svg.querySelector(`#${leftSocketId}`);
        const rightEl = svg.querySelector(`#${rightSocketId}`);
        const left = computeOffset(leftEl, e.clientX, e.clientY);
        const right = computeOffset(rightEl, e.clientX, e.clientY);
        rawLeftX.set(left.x);
        rawLeftY.set(left.y);
        rawRightX.set(right.x);
        rawRightY.set(right.y);
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    enabled,
    shouldReduce,
    svgRef,
    leftSocketId,
    rightSocketId,
    rawLeftX,
    rawLeftY,
    rawRightX,
    rawRightY,
  ]);

  return { leftX, leftY, rightX, rightY };
}
