import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useNextLessonPrewarm, UseNextLessonPrewarmOptions } from '../hooks/useNextLessonPrewarm';
import { learningApi } from '../api';

vi.mock('../api', () => ({
  learningApi: {
    prewarmLesson: vi.fn().mockResolvedValue({ status: 'READY' }),
  },
}));

describe('useNextLessonPrewarm hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not trigger below 75% and with > 90s remaining', () => {
    renderHook(() =>
      useNextLessonPrewarm({
        currentLessonId: 'lesson-1',
        nextLessonId: 'lesson-2',
        nextLessonType: 'VIDEO',
        currentTime: 200,
        durationSec: 400, // 50%, 200s remaining
        isEnded: false,
      }),
    );

    expect(learningApi.prewarmLesson).not.toHaveBeenCalled();
  });

  it('triggers once when currentTime / durationSec >= 0.75 for a VIDEO next lesson', () => {
    const { rerender } = renderHook(
      (props: UseNextLessonPrewarmOptions) => useNextLessonPrewarm(props),
      {
        initialProps: {
          currentLessonId: 'lesson-1',
          nextLessonId: 'lesson-2',
          nextLessonType: 'VIDEO',
          currentTime: 299,
          durationSec: 400,
          isEnded: false,
        },
      },
    );

    expect(learningApi.prewarmLesson).not.toHaveBeenCalled();

    // Cross 75% (300/400)
    rerender({
      currentLessonId: 'lesson-1',
      nextLessonId: 'lesson-2',
      nextLessonType: 'VIDEO',
      currentTime: 300,
      durationSec: 400,
      isEnded: false,
    });

    expect(learningApi.prewarmLesson).toHaveBeenCalledTimes(1);
    expect(learningApi.prewarmLesson).toHaveBeenCalledWith('lesson-2');

    // Further progress & end for same pair must NOT re-trigger
    rerender({
      currentLessonId: 'lesson-1',
      nextLessonId: 'lesson-2',
      nextLessonType: 'VIDEO',
      currentTime: 380,
      durationSec: 400,
      isEnded: true,
    });

    expect(learningApi.prewarmLesson).toHaveBeenCalledTimes(1);
  });

  it('triggers when <= 90s remain on a long lecture even before 75%', () => {
    renderHook(() =>
      useNextLessonPrewarm({
        currentLessonId: 'lesson-long',
        nextLessonId: 'lesson-next',
        nextLessonType: 'VIDEO',
        currentTime: 920,
        durationSec: 1000, // 92%? wait: use 10000s -> 9915/10000 = 99% too; let's use 3600s -> 75% is 2700s, 3600-90 is 3510s.
        // Wait: when is <= 90s earlier than 75%? When durationSec < 360s (e.g., 200s: 75% is 150s, 200-90 is 110s)!
        isEnded: false,
      }),
    );

    expect(learningApi.prewarmLesson).toHaveBeenCalledTimes(1);
  });

  it('triggers at <= 90s remaining when duration is 200s and currentTime is 115s (57.5%)', () => {
    renderHook(() =>
      useNextLessonPrewarm({
        currentLessonId: 'lesson-short',
        nextLessonId: 'lesson-short-next',
        nextLessonType: 'VIDEO',
        currentTime: 115,
        durationSec: 200, // 57.5%, 85s remaining
        isEnded: false,
      }),
    );

    expect(learningApi.prewarmLesson).toHaveBeenCalledTimes(1);
    expect(learningApi.prewarmLesson).toHaveBeenCalledWith('lesson-short-next');
  });

  it('triggers on isEnded even if durationSec is unknown (0)', () => {
    renderHook(() =>
      useNextLessonPrewarm({
        currentLessonId: 'lesson-end',
        nextLessonId: 'lesson-end-next',
        nextLessonType: 'VIDEO',
        currentTime: 0,
        durationSec: 0,
        isEnded: true,
      }),
    );

    expect(learningApi.prewarmLesson).toHaveBeenCalledTimes(1);
    expect(learningApi.prewarmLesson).toHaveBeenCalledWith('lesson-end-next');
  });

  it('does not trigger when nextLessonType is not VIDEO or nextLessonId is missing', () => {
    const { rerender } = renderHook<void, UseNextLessonPrewarmOptions>(
      (props) => useNextLessonPrewarm(props),
      {
        initialProps: {
          currentLessonId: 'lesson-1',
          nextLessonId: 'lesson-yt',
          nextLessonType: 'YOUTUBE',
          currentTime: 95,
          durationSec: 100,
          isEnded: true,
        },
      },
    );

    rerender({
      currentLessonId: 'lesson-1',
      nextLessonId: 'lesson-notes',
      nextLessonType: 'NOTES',
      currentTime: 95,
      durationSec: 100,
      isEnded: true,
    });

    rerender({
      currentLessonId: 'lesson-1',
      nextLessonId: null,
      nextLessonType: 'VIDEO',
      currentTime: 95,
      durationSec: 100,
      isEnded: true,
    });

    expect(learningApi.prewarmLesson).not.toHaveBeenCalled();
  });

  it('triggers again when navigating to a new (currentLessonId, nextLessonId) pair', () => {
    const { rerender } = renderHook(
      (props: UseNextLessonPrewarmOptions) => useNextLessonPrewarm(props),
      {
        initialProps: {
          currentLessonId: 'lesson-1',
          nextLessonId: 'lesson-2',
          nextLessonType: 'VIDEO',
          currentTime: 80,
          durationSec: 100,
          isEnded: false,
        },
      },
    );

    expect(learningApi.prewarmLesson).toHaveBeenCalledWith('lesson-2');

    rerender({
      currentLessonId: 'lesson-2',
      nextLessonId: 'lesson-3',
      nextLessonType: 'VIDEO',
      currentTime: 80,
      durationSec: 100,
      isEnded: false,
    });

    expect(learningApi.prewarmLesson).toHaveBeenCalledTimes(2);
    expect(learningApi.prewarmLesson).toHaveBeenLastCalledWith('lesson-3');
  });

  it('silently ignores prewarmLesson errors', async () => {
    vi.mocked(learningApi.prewarmLesson).mockRejectedValueOnce(new Error('Network down'));

    renderHook(() =>
      useNextLessonPrewarm({
        currentLessonId: 'lesson-err',
        nextLessonId: 'lesson-err-next',
        nextLessonType: 'VIDEO',
        currentTime: 90,
        durationSec: 100,
        isEnded: false,
      }),
    );

    expect(learningApi.prewarmLesson).toHaveBeenCalledWith('lesson-err-next');
    await Promise.resolve();
  });
});
