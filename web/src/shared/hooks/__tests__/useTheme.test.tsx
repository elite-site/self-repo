import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTheme } from '../useTheme';

describe('useTheme', () => {
  const originalStartViewTransition = (document as { startViewTransition?: unknown }).startViewTransition;

  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-theme-transitioning');
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    if (originalStartViewTransition === undefined) {
      delete (document as { startViewTransition?: unknown }).startViewTransition;
    } else {
      (document as { startViewTransition?: unknown }).startViewTransition = originalStartViewTransition;
    }
    document.documentElement.removeAttribute('data-theme-transitioning');
  });

  it('uses startViewTransition with data-theme-transitioning and cleans up after finish', async () => {
    let resolveFinished!: () => void;
    const finished = new Promise<void>((resolve) => {
      resolveFinished = resolve;
    });

    const startViewTransition = vi.fn((callback: () => void) => {
      expect(document.documentElement.getAttribute('data-theme-transitioning')).toBe('true');
      callback();
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      return { finished };
    });

    (document as { startViewTransition?: unknown }).startViewTransition = startViewTransition;

    const { result } = renderHook(() => useTheme());
    expect(result.current.resolvedTheme).toBe('light');

    act(() => {
      result.current.toggleTheme();
    });

    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(result.current.resolvedTheme).toBe('dark');

    await act(async () => {
      resolveFinished();
      await finished;
    });

    expect(document.documentElement.hasAttribute('data-theme-transitioning')).toBe(false);
  });

  it('falls back to a single synchronized frame when startViewTransition is unavailable', () => {
    delete (document as { startViewTransition?: unknown }).startViewTransition;
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });

    const { result } = renderHook(() => useTheme());
    act(() => {
      result.current.toggleTheme();
    });

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme-transitioning')).toBe('true');

    // Double rAF clears the transition suppression flag after paint
    act(() => {
      rafCallbacks.shift()?.(16);
      rafCallbacks.shift()?.(32);
    });

    expect(document.documentElement.hasAttribute('data-theme-transitioning')).toBe(false);
  });

  it('skips startViewTransition when prefers-reduced-motion is reduce', () => {
    const startViewTransition = vi.fn();
    (document as { startViewTransition?: unknown }).startViewTransition = startViewTransition;

    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    const { result } = renderHook(() => useTheme());
    act(() => {
      result.current.toggleTheme();
    });

    expect(startViewTransition).not.toHaveBeenCalled();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.hasAttribute('data-theme-transitioning')).toBe(false);
  });
});
