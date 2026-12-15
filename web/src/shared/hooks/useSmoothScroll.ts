import { useEffect } from 'react';
import { useReducedMotion } from './useReducedMotion';

/**
 * Checks whether an element (or any ancestor before `documentElement`) is an
 * active vertical scroll container or overlay so inner scrolling is never hijacked.
 */
function hasScrollableAncestor(target: EventTarget | null): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.documentElement && node !== document.body) {
    if (
      node.getAttribute('role') === 'dialog' ||
      node.hasAttribute('data-radix-popper-content-wrapper') ||
      node.hasAttribute('data-smooth-scroll-ignore')
    ) {
      return true;
    }
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      node.scrollHeight > node.clientHeight + 1
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Provides smooth inertial desktop mouse-wheel scrolling across pages while
 * preserving native trackpad/touch, keyboard, scrollbar, and modal scrolling.
 * Disabled automatically under `prefers-reduced-motion: reduce`.
 */
export function useSmoothScroll(): void {
  const shouldReduce = useReducedMotion();

  useEffect(() => {
    if (shouldReduce || typeof window === 'undefined') return;
    if (!window.matchMedia?.('(pointer: fine)').matches) return;

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId: number | null = null;
    let lastTime = 0;

    const maxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const setScrollBlur = (px: number) => {
      const targets = document.querySelectorAll<HTMLElement>('[data-scroll-blur]');
      const value = px > 0.08 ? `blur(${px.toFixed(2)}px)` : '';
      targets.forEach((el) => {
        if (el.style.filter !== value) {
          el.style.filter = value;
        }
      });
    };

    const stop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
      setScrollBlur(0);
    };

    const tick = (now: number) => {
      const dt = lastTime ? Math.min((now - lastTime) / 16.667, 3) : 1;
      lastTime = now;

      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.5) {
        currentY = targetY;
        window.scrollTo({ top: currentY, behavior: 'instant' as ScrollBehavior });
        stop();
        return;
      }

      // Subtle velocity-proportional motion blur (max 0.7px) while scrolling
      const blurPx = Math.min(Math.abs(diff) * 0.003, 0.7);
      setScrollBlur(blurPx);

      // Frame-rate-independent smooth damping
      const factor = 1 - Math.pow(1 - 0.14, dt);
      currentY += diff * factor;
      window.scrollTo({ top: currentY, behavior: 'instant' as ScrollBehavior });
      rafId = requestAnimationFrame(tick);
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if (Math.abs(event.deltaY) < 0.01) return;
      if (hasScrollableAncestor(event.target)) return;

      const max = maxScroll();
      if (max <= 0) return;

      let delta = event.deltaY;
      if (event.deltaMode === 1) delta *= 32;
      else if (event.deltaMode === 2) delta *= window.innerHeight * 0.85;

      // Sync with actual scroll position when starting from rest
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = currentY;
      }

      targetY = Math.min(max, Math.max(0, targetY + delta));
      event.preventDefault();

      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onNativeScroll = () => {
      // Keep internal state synced when user drags scrollbar, uses keys, or navigates
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = currentY;
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'PageDown' ||
        event.key === 'PageUp' ||
        event.key === 'Home' ||
        event.key === 'End' ||
        event.key === ' '
      ) {
        stop();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onNativeScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });

    return () => {
      stop();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [shouldReduce]);
}
