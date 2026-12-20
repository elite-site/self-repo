import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { learningApi } from '../api';
import { CourseDetailResponse, LessonDetailResponse, LessonTranscriptResponse } from '../types';

export function useLessonQuery(id: string) {
  return useQuery<LessonDetailResponse>({
    queryKey: ['learning', 'lesson', id],
    queryFn: () => learningApi.getLesson(id),
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useLessonTranscriptQuery(lessonId: string, enabled = true) {
  return useQuery<LessonTranscriptResponse>({
    queryKey: ['learning', 'transcript', lessonId],
    queryFn: () => learningApi.getLessonTranscript(lessonId),
    enabled: Boolean(lessonId) && enabled,
    staleTime: 30 * 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useLessonProgressMutation(courseSlugOrId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      lessonId,
      data,
    }: {
      lessonId: string;
      data: { secondsWatched: number; maxPositionSec: number; completed?: boolean };
    }) => learningApi.saveProgress(lessonId, data),
    onSuccess: (res, variables) => {
      const isNowCompleted = Boolean(variables.data.completed || res?.completed);
      queryClient.setQueryData<LessonDetailResponse>(
        ['learning', 'lesson', variables.lessonId],
        (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            progress: {
              ...prev.progress,
              secondsWatched: variables.data.secondsWatched,
              maxPositionSec: Math.max(prev.progress?.maxPositionSec ?? 0, variables.data.maxPositionSec),
              completed: isNowCompleted || (prev.progress?.completed ?? false),
            },
          };
        }
      );

      // Keep the cached course detail in sync on partial progress updates so the
      // syllabus and overall "% played" bar update immediately without waiting
      // for a full course refetch.
      if (courseSlugOrId) {
        queryClient.setQueryData<CourseDetailResponse>(
          ['learning', 'course', courseSlugOrId],
          (prev) => {
            if (!prev?.course?.lessons?.length) return prev;
            const lessons = prev.course.lessons.map((l) => {
              if (l.id !== variables.lessonId) return l;
              return {
                ...l,
                secondsWatched: Math.max(l.secondsWatched ?? 0, variables.data.secondsWatched),
                completed: isNowCompleted || Boolean(l.completed),
              };
            });
            let totalCredit = 0;
            for (const l of lessons) {
              if (l.completed) {
                totalCredit += 1;
              } else if (l.durationSec && l.durationSec > 0 && (l.secondsWatched ?? 0) > 0) {
                totalCredit += Math.min(0.95, (l.secondsWatched ?? 0) / l.durationSec);
              }
            }
            const progressPercent = Math.min(100, Math.round((totalCredit / lessons.length) * 100));
            return {
              ...prev,
              course: { ...prev.course, lessons },
              enrollment: { ...prev.enrollment, progressPercent },
            };
          },
        );
      }

      if (isNowCompleted) {
        if (courseSlugOrId) {
          queryClient.invalidateQueries({ queryKey: ['learning', 'course', courseSlugOrId] });
        }
        queryClient.invalidateQueries({ queryKey: ['learning', 'courses'] });
        queryClient.invalidateQueries({ queryKey: ['learning', 'home'] });
        queryClient.invalidateQueries({ queryKey: ['learning', 'my-learning'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      }
    },
  });
}
