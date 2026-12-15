import { useEffect, useState } from 'react';

/**
 * Minimum height reduction (in CSS px) between layout viewport and visualViewport
 * that reliably indicates an open virtual keyboard on iOS Safari / Android Chrome
 * rather than browser chrome collapsing.
 */
const KEYBOARD_HEIGHT_DELTA_PX = 140;

function isTextInputElement(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  const inputType = (el as HTMLInputElement).type?.toLowerCase() ?? 'text';
  return !['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'].includes(
    inputType,
  );
}

/**
 * Detects whether a mobile virtual keyboard is currently open via `visualViewport`
 * (with focus fallback for coarse-pointer devices). Used by iPhone bottom docks
 * and floating Spark companions so inputs and submit actions are never occluded.
 */
export function useKeyboardOpen(): boolean {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const vv = window.visualViewport;
    let baselineHeight = window.innerHeight;

    const evaluate = () => {
      const currentHeight = vv ? vv.height : window.innerHeight;
      if (window.innerHeight > baselineHeight) {
        baselineHeight = window.innerHeight;
      }
      const heightDiff = Math.max(window.innerHeight, baselineHeight) - currentHeight;
      const focusedInput = isTextInputElement(document.activeElement);

      if (vv) {
        setKeyboardOpen(heightDiff > KEYBOARD_HEIGHT_DELTA_PX && (focusedInput || heightDiff > 180));
        return;
      }

      const isCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setKeyboardOpen(isCoarse && focusedInput);
    };

    const handleFocusChange = () => {
      window.setTimeout(evaluate, 80);
    };

    evaluate();

    vv?.addEventListener('resize', evaluate);
    vv?.addEventListener('scroll', evaluate);
    window.addEventListener('resize', evaluate);
    document.addEventListener('focusin', handleFocusChange);
    document.addEventListener('focusout', handleFocusChange);

    return () => {
      vv?.removeEventListener('resize', evaluate);
      vv?.removeEventListener('scroll', evaluate);
      window.removeEventListener('resize', evaluate);
      document.removeEventListener('focusin', handleFocusChange);
      document.removeEventListener('focusout', handleFocusChange);
    };
  }, []);

  return keyboardOpen;
}
