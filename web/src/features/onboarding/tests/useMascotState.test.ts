import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deriveMascotState,
  getIntentReaction,
  getMascotGreeting,
  INACTIVITY_SLEEP_MS,
  useMascotState,
} from '../hooks/useMascotState';
import type { FocusIntent, MascotMood } from '../types';

describe('getMascotGreeting', () => {
  it('returns personalized Year 1 through Year 4 greetings at 0% completion', () => {
    expect(getMascotGreeting('Aarav', 'IT', 1, 0)).toContain('Welcome to ELITE, Aarav!');
    expect(getMascotGreeting('Aarav', 'IT', 2, 0)).toContain('sharp IT showcase');
    expect(getMascotGreeting('Aarav', 'CSE', 3, 0)).toContain('Placement prep starts');
    expect(getMascotGreeting('Aarav', 'ECE', 4, 0)).toContain('100% showcase-ready');
  });

  it('extracts given name cleanly from roster-formatted full names', () => {
    expect(getMascotGreeting('K. BHAVITHA', 'IT', 1, 0)).toContain('Welcome to ELITE, Bhavitha!');
    expect(getMascotGreeting('', 'IT', 1, 0)).toContain('Welcome to ELITE, there!');
  });

  it('returns returning progress copy for 1-99% and 100% completion', () => {
    const partial = getMascotGreeting('Aarav', 'IT', 3, 65, 'Intro Video');
    expect(partial).toContain('Welcome back, Aarav!');
    expect(partial).toContain('65% ready');
    expect(partial).toContain('Intro Video');

    const complete = getMascotGreeting('Aarav', 'IT', 3, 100);
    expect(complete).toContain('Looking sharp, Aarav!');
    expect(complete).toContain('All 6 showcase pillars are live');
  });
});

describe('getIntentReaction', () => {
  it.each<[FocusIntent, string]>([
    ['PLACEMENT', 'Placement mode activated!'],
    ['HACKATHONS', 'Love the builder energy!'],
    ['OPEN_SOURCE', 'pull your top GitHub repos'],
    ['EXPLORE', 'No pressure at all'],
  ])('returns tailored reaction and emphasis for %s', (intent, expectedFragment) => {
    const copy = getIntentReaction(intent);
    expect(copy.reaction).toContain(expectedFragment);
    expect(copy.act34Emphasis.length).toBeGreaterThan(10);
  });
});

describe('deriveMascotState', () => {
  it('covers all 12 mascot moods deterministically', () => {
    const scenarios: Array<{ mood: MascotMood; state: ReturnType<typeof deriveMascotState> }> = [
      {
        mood: 'greeting',
        state: deriveMascotState({ step: 0, firstName: 'Aarav', branch: 'IT', year: 3 }),
      },
      {
        mood: 'curious',
        state: deriveMascotState({ step: 0, firstName: 'Aarav', isHoveringIntent: true }),
      },
      {
        mood: 'listening',
        state: deriveMascotState({ step: 3, firstName: 'Aarav', isTyping: true }),
      },
      {
        mood: 'syncing',
        state: deriveMascotState({ step: 1, firstName: 'Aarav', isSyncingGithub: true }),
      },
      {
        mood: 'impressed',
        state: deriveMascotState({
          step: 1,
          firstName: 'Aarav',
          transientReaction: { type: 'impressed', skillsCount: 7, reposCount: 4 },
        }),
      },
      {
        mood: 'reading',
        state: deriveMascotState({ step: 2, firstName: 'Aarav', isReadingResume: true }),
      },
      {
        mood: 'nodding',
        state: deriveMascotState({
          step: 3,
          firstName: 'Aarav',
          transientReaction: { type: 'nodding', skillName: 'TypeScript' },
        }),
      },
      {
        mood: 'supportive',
        state: deriveMascotState({ step: 4, firstName: 'Aarav', skippedStep: true }),
      },
      {
        mood: 'error_gentle',
        state: deriveMascotState({ step: 2, firstName: 'Aarav', hasValidationError: true }),
      },
      {
        mood: 'sleepy',
        state: deriveMascotState({ step: 1, firstName: 'Aarav', isIdleSleepy: true }),
      },
      {
        mood: 'celebrating',
        state: deriveMascotState({ step: 5, firstName: 'Aarav' }),
      },
      {
        mood: 'launching',
        state: deriveMascotState({ step: 5, firstName: 'Aarav', isLaunching: true }),
      },
    ];

    const seenMoods = new Set(scenarios.map((s) => s.state.mood));
    expect(seenMoods.size).toBe(12);
    for (const item of scenarios) {
      expect(item.state.mood).toBe(item.mood);
      expect(item.state.message.length).toBeGreaterThan(0);
    }
  });

  it('gives error_gentle priority over sleepy, typing, and transient reactions', () => {
    const result = deriveMascotState({
      step: 2,
      firstName: 'Aarav',
      hasValidationError: true,
      errorMessage: 'Please upload a valid PDF resume.',
      isIdleSleepy: true,
      isTyping: true,
      transientReaction: { type: 'nodding', skillName: 'React' },
    });

    expect(result.mood).toBe('error_gentle');
    expect(result.message).toBe('Please upload a valid PDF resume.');
  });

  it('gives launching highest priority on Act 5', () => {
    const result = deriveMascotState({
      step: 5,
      firstName: 'Aarav',
      isLaunching: true,
      hasValidationError: true,
      isIdleSleepy: true,
    });

    expect(result.mood).toBe('launching');
    expect(result.message).toContain('welcome to ELITE');
  });
});

describe('useMascotState hook', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('transitions to sleepy after 20s of inactivity and wakes on user interaction', () => {
    const { result } = renderHook(() =>
      useMascotState({
        step: 0,
        firstName: 'Aarav',
        branch: 'IT',
        year: 3,
      }),
    );

    expect(result.current.mood).toBe('greeting');
    expect(result.current.isIdleSleepy).toBe(false);

    act(() => {
      vi.advanceTimersByTime(INACTIVITY_SLEEP_MS - 100);
    });
    expect(result.current.isIdleSleepy).toBe(false);

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current.isIdleSleepy).toBe(true);
    expect(result.current.mood).toBe('sleepy');

    act(() => {
      result.current.recordInteraction();
    });
    expect(result.current.isIdleSleepy).toBe(false);
    expect(result.current.mood).toBe('greeting');
  });

  it('handles transient nod, impressed, and error_gentle reactions cleanly', () => {
    const { result } = renderHook(() =>
      useMascotState({
        step: 3,
        firstName: 'Aarav',
        focusIntent: 'PLACEMENT',
      }),
    );

    act(() => {
      result.current.triggerNod('React');
    });
    expect(result.current.mood).toBe('nodding');
    expect(result.current.message).toContain('Added React!');

    act(() => {
      result.current.triggerImpressed(8, 5);
    });
    expect(result.current.mood).toBe('impressed');
    expect(result.current.message).toContain('Pulled 8 skills and 5 repos');

    act(() => {
      result.current.triggerError('Invalid LinkedIn URL');
    });
    expect(result.current.mood).toBe('error_gentle');
    expect(result.current.message).toBe('Invalid LinkedIn URL');

    act(() => {
      result.current.clearError();
    });
    expect(result.current.mood).toBe('impressed');

    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(result.current.mood).toBe('curious');
  });
});
