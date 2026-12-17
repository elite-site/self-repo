import { useEffect, useRef } from 'react';
import { learningApi } from '../api';

export interface UseNextLessonPrewarmOptions {
  currentLessonId: string;
  nextLessonId?: string | null;
  nextLessonType?: string | null;
  currentTime: number;
  durationSec: number;
  isEnded: boolean;
}

/**
 * Triggers a single idempotent backend R2 pre-warm for the next VIDEO lesson
 * once the student crosses 75% progress, enters the final 90s, or finishes
 * the current lesson. Never creates a VideoLease or downloads video bytes.
 */
export function useNextLessonPrewarm({
  currentLessonId,
  nextLessonId,
  nextLessonType,
  currentTime,
  durationSec,
  isEnded,
}: UseNextLessonPrewarmOptions): void {
  const triggeredRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!currentLessonId || !nextLessonId || currentLessonId === nextLessonId) {
      return;
    }
    if (nextLessonType !== 'VIDEO') {
      return;
    }

    const pairKey = `${currentLessonId}::${nextLessonId}`;
    if (triggeredRef.current.has(pairKey)) {
      return;
    }

    const reachedThreshold =
      durationSec > 0 &&
      (currentTime / durationSec >= 0.75 || durationSec - currentTime <= 90);

    if (!reachedThreshold && !isEnded) {
      return;
    }

    triggeredRef.current.add(pairKey);
    void learningApi.prewarmLesson(nextLessonId).catch(() => {
      // Pre-warming is strictly best-effort and must never disrupt playback.
    });
  }, [currentLessonId, nextLessonId, nextLessonType, currentTime, durationSec, isEnded]);
}
