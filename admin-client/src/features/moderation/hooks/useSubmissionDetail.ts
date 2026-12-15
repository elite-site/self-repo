import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { patchCachedStudentIndex } from '@/features/students';
import { moderationApi } from '../api/index';
import { Submission, SubmissionRating } from '@/types';

export const SUBMISSIONS_QUERY_KEY = ['admin', 'submissions'] as const;

export function useSubmissionQuery(id: string | undefined) {
  const query = useQuery<Submission>({
    queryKey: [...SUBMISSIONS_QUERY_KEY, 'detail', id],
    queryFn: () => moderationApi.getSubmission(id as string),
    enabled: Boolean(id),
    retry: false,
  });

  return query.data ?? null;
}

export function useRequestNewVideoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      moderationApi.requestNewVideo(id, reason),
    onSuccess: (_res, { id }) => {
      const detail = queryClient.getQueryData<Submission>([...SUBMISSIONS_QUERY_KEY, 'detail', id]);
      if (detail) {
        patchCachedStudentIndex(
          queryClient,
          (student) => student.submission?.id === id || student.rollNo === detail.rollNo,
          (student) => ({
            ...student,
            video: student.video ? { ...student.video, status: 'CHANGES_REQUESTED' } : student.video,
          }),
        );
      }
      queryClient.invalidateQueries({
        queryKey: [...SUBMISSIONS_QUERY_KEY, 'detail', id],
        refetchType: 'active',
      });
    },
  });
}

export function useSetVideoPublicMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isPublic }: { id: string; isPublic: boolean }) =>
      moderationApi.setVideoPublic(id, isPublic),
    onSuccess: (_res, { id, isPublic }) => {
      let matchedRollNo: string | undefined;
      queryClient.setQueriesData<Submission>(
        { queryKey: [...SUBMISSIONS_QUERY_KEY, 'detail'] },
        (prev) => {
          if (prev?.introVideo?.id !== id) return prev;
          matchedRollNo = prev.rollNo;
          return { ...prev, introVideo: { ...prev.introVideo, isPublic } };
        },
      );
      if (matchedRollNo) {
        patchCachedStudentIndex(
          queryClient,
          (student) => student.rollNo === matchedRollNo,
          (student) => ({
            ...student,
            video: student.video ? { ...student.video, isPublic } : student.video,
          }),
        );
      }
    },
  });
}

export function useUpdateRatingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, rating }: { id: string; rating: SubmissionRating | null }) =>
      moderationApi.updateRating(id, rating),
    onSuccess: (res, { id }) => {
      if (res?.submission) {
        queryClient.setQueryData<Submission>([...SUBMISSIONS_QUERY_KEY, 'detail', id], (prev) =>
          prev ? { ...prev, ...res.submission } : res.submission,
        );
      }
    },
  });
}

export function useDeleteVideoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => moderationApi.deleteVideo(id),
    onSuccess: (res, id) => {
      if (res?.submission) {
        queryClient.setQueryData<Submission>([...SUBMISSIONS_QUERY_KEY, 'detail', id], (prev) =>
          prev ? { ...prev, ...res.submission } : res.submission,
        );
      }
      patchCachedStudentIndex(
        queryClient,
        (student) =>
          student.submission?.id === id ||
          (Boolean(res?.submission?.rollNo) && student.rollNo === res.submission.rollNo),
        (student) => ({
          ...student,
          video: student.video
            ? { ...student.video, status: 'CHANGES_REQUESTED', isPublic: false }
            : null,
          hasUploaded: false,
          submission: student.submission
            ? { ...student.submission, status: res?.submission?.status ?? student.submission.status }
            : null,
        }),
      );
    },
  });
}

export function useDeleteSubmissionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => moderationApi.deleteSubmission(id),
    onSuccess: (_res, id) => {
      const detail = queryClient.getQueryData<Submission>([...SUBMISSIONS_QUERY_KEY, 'detail', id]);
      queryClient.removeQueries({ queryKey: [...SUBMISSIONS_QUERY_KEY, 'detail', id] });
      patchCachedStudentIndex(
        queryClient,
        (student) =>
          student.submission?.id === id ||
          (Boolean(detail?.rollNo) && student.rollNo === detail?.rollNo),
        (student) => ({
          ...student,
          hasUploaded: Boolean(student.video),
          submission: null,
        }),
      );
    },
  });
}

export function useUpdateReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      review,
    }: {
      id: string;
      review: { reviewText: string; pros: string[]; cons: string[] };
    }) => moderationApi.updateReview(id, review),
    onSuccess: (res, { id }) => {
      if (res?.submission) {
        queryClient.setQueryData<Submission>([...SUBMISSIONS_QUERY_KEY, 'detail', id], (prev) =>
          prev ? { ...prev, ...res.submission } : res.submission,
        );
        patchCachedStudentIndex(
          queryClient,
          (student) => student.submission?.id === id || student.rollNo === res.submission.rollNo,
          (student) => ({
            ...student,
            submission: student.submission
              ? { ...student.submission, status: res.submission.status }
              : {
                  id: res.submission.id,
                  status: res.submission.status,
                  submittedAt: res.submission.submittedAt,
                },
          }),
        );
      }
    },
  });
}
