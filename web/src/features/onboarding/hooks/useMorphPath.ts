import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

gsap.registerPlugin(MorphSVGPlugin);

export function useMorphPath(
  pathRef: RefObject<SVGPathElement | null>,
  targetPathD: string,
  durationSec = 0.55,
): void {
  const shouldReduce = useReducedMotion();

  useEffect(() => {
    const el = pathRef.current;
    if (!el) return;

    // Under reduced motion or in jsdom where SVG geometry APIs are absent,
    // swap the `d` attribute immediately without tweening.
    if (shouldReduce || typeof el.getTotalLength !== 'function') {
      el.setAttribute('d', targetPathD);
      return;
    }

    const tween = gsap.to(el, {
      duration: durationSec,
      morphSVG: { shape: targetPathD, shapeIndex: 'auto' },
      ease: 'power3.inOut',
      overwrite: 'auto',
    });

    return () => {
      tween.kill();
    };
  }, [pathRef, targetPathD, durationSec, shouldReduce]);
}
