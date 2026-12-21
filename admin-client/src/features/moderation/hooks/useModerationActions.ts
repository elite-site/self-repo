import { useMutation, useQueryClient } from '@tanstack/react-query';
import { patchCachedStudentIndex } from '@/features/students';
import { moderationApi } from '../api/index';
import { ModerationDecisionData, ModerationType, UnifiedModerationItem } from '../types';

export const MODERATION_QUEUE_QUERY_KEY = ['admin', 'moderation'] as const;
const MODERATION_ITEMS_KEY = [...MODERATION_QUEUE_QUERY_KEY, 'items'] as const;

interface ModerationItemAction {
  type: ModerationType | string;
  id: string;
}

const ACTION_TO_STATUS: Record<NonNullable<ModerationDecisionData['action']>, string> = {
  approve: 'APPROVED',
  reject: 'REJECTED',
  changes: 'CHANGES_REQUESTED',
  hide: 'HIDDEN',
};

function invalidateVisitedStudentDetail(
  queryClient: ReturnType<typeof useQueryClient>,
  studentId: string | undefined,
): void {
  if (!studentId) return;
  const detailKey = ['admin', 'student', studentId] as const;
  if (queryClient.getQueryData(detailKey) !== undefined) {
    void queryClient.invalidateQueries({ queryKey: detailKey });
  }
}

export function useModerationDecisionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, id, data }: ModerationItemAction & { data: ModerationDecisionData }) =>
      moderationApi.moderationDecision(type, id, data),
    onSuccess: (_res, { type, id, data }) => {
      const nextStatus =
        data.decision ??
        (data.action ? ACTION_TO_STATUS[data.action] : undefined) ??
        'PENDING';
      const items = queryClient.getQueryData<UnifiedModerationItem[]>(MODERATION_ITEMS_KEY) ?? [];
      const target = items.find((item) => item.id === id);

      queryClient.setQueryData<UnifiedModerationItem[]>(MODERATION_ITEMS_KEY, (prev) =>
        prev
          ? prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    status: nextStatus,
                    isPublic:
                      nextStatus === 'APPROVED'
                        ? Boolean(data.publish)
                        : nextStatus === 'REJECTED' || nextStatus === 'HIDDEN' || nextStatus === 'CHANGES_REQUESTED'
                        ? false
                        : item.isPublic,
                    reviewNote: data.approvalNote || data.reason || item.reviewNote,
                  }
                : item,
            )
          : prev,
      );

      invalidateVisitedStudentDetail(queryClient, target?.studentId);
      if (type === 'videos' && target) {
        patchCachedStudentIndex(
          queryClient,
          (student) =>
            student.id === target.studentId ||
            (Boolean(target.studentRoll) && student.rollNo === target.studentRoll),
          (student) => ({
            ...student,
            video: {
              status: nextStatus,
              isPublic: data.action === 'approve' ? Boolean(data.publish) : Boolean(student.video?.isPublic),
            },
          }),
        );
      }
    },
  });
}

export function useModerationVisibilityMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, id, isPublic }: ModerationItemAction & { isPublic: boolean }) =>
      moderationApi.setModerationVisibility(type, id, isPublic),
    onSuccess: (_res, { type, id, isPublic }) => {
      const items = queryClient.getQueryData<UnifiedModerationItem[]>(MODERATION_ITEMS_KEY) ?? [];
      const target = items.find((item) => item.id === id);

      queryClient.setQueryData<UnifiedModerationItem[]>(MODERATION_ITEMS_KEY, (prev) =>
        prev ? prev.map((item) => (item.id === id ? { ...item, isPublic } : item)) : prev,
      );

      invalidateVisitedStudentDetail(queryClient, target?.studentId);
      if (type === 'videos' && target) {
        patchCachedStudentIndex(
          queryClient,
          (student) =>
            student.id === target.studentId ||
            (Boolean(target.studentRoll) && student.rollNo === target.studentRoll),
          (student) => ({
            ...student,
            video: student.video ? { ...student.video, isPublic } : { status: target.status, isPublic },
          }),
        );
      }
    },
  });
}

export function useDeleteModerationItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, id }: ModerationItemAction) => moderationApi.deleteModerationItem(type, id),
    onSuccess: (_res, { type, id }) => {
      const items = queryClient.getQueryData<UnifiedModerationItem[]>(MODERATION_ITEMS_KEY) ?? [];
      const target = items.find((item) => item.id === id);

      queryClient.setQueryData<UnifiedModerationItem[]>(MODERATION_ITEMS_KEY, (prev) =>
        prev ? prev.filter((item) => item.id !== id) : prev,
      );

      invalidateVisitedStudentDetail(queryClient, target?.studentId);
      if (type === 'videos' && target) {
        patchCachedStudentIndex(
          queryClient,
          (student) =>
            student.id === target.studentId ||
            (Boolean(target.studentRoll) && student.rollNo === target.studentRoll),
          (student) => ({
            ...student,
            video: null,
            hasUploaded: Boolean(student.submission?.videoDriveId),
          }),
        );
      }
    },
  });
}
