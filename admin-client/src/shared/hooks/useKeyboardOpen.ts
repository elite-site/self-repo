import { useEffect, useState } from 'react';

const KEYBOARD_HEIGHT_THRESHOLD_PX = 150;

function isTextInputElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  const type = (target as HTMLInputElement).type.toLowerCase();
  return !['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'range', 'color'].includes(type);
}

/**
 * Detects whether an iOS/mobile virtual keyboard is currently open using
 * `window.visualViewport` height deltas, falling back to focus tracking on
 * coarse-pointer devices so floating iPhone tab bars and companions auto-hide.
 */
export function useKeyboardOpen(): boolean {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const vv = window.visualViewport;
    const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

    const updateFromViewport = () => {
      if (!vv) return;
      const heightDelta = window.innerHeight - vv.height;
      setKeyboardOpen(heightDelta > KEYBOARD_HEIGHT_THRESHOLD_PX);
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (vv) {
        updateFromViewport();
        return;
      }
      if (isCoarsePointer && isTextInputElement(event.target)) {
        setKeyboardOpen(true);
      }
    };

    const handleFocusOut = () => {
      if (vv) {
        window.setTimeout(updateFromViewport, 50);
        return;
      }
      if (isCoarsePointer) {
        setKeyboardOpen(false);
      }
    };

    if (vv) {
      updateFromViewport();
      vv.addEventListener('resize', updateFromViewport);
      vv.addEventListener('scroll', updateFromViewport);
    }

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    return () => {
      if (vv) {
        vv.removeEventListener('resize', updateFromViewport);
        vv.removeEventListener('scroll', updateFromViewport);
      }
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  return keyboardOpen;
}
