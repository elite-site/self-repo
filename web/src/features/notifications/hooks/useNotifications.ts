import { useState, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { notificationsApi } from '../api';
import { Notification, NotificationFilterType } from '../types';
import { getNotificationDestination, navigateToNotification } from '@/shared/utils/notificationRouting';
import { UNREAD_COUNT_QUERY_KEY } from '@/shared/lib/queryClient';
import { useToast } from '@/shared/ui/Toast';

export const notificationKeys = {
  all: ['notifications'] as const,
  list: () => [...notificationKeys.all, 'list'] as const,
};

interface NotificationsPageData {
  items: Notification[];
  rawCount: number;
  unreadCount: number;
  hasMore: boolean;
}

export function useNotifications() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [extraNotifs, setExtraNotifs] = useState<Notification[]>([]);
  const [extraRawCount, setExtraRawCount] = useState(0);
  const [extraHasMore, setExtraHasMore] = useState<boolean | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [paginationError, setPaginationError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<NotificationFilterType>('ALL');
  const [markingAll, setMarkingAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data, isPending, isFetching, isError, refetch } = useQuery<NotificationsPageData>({
    queryKey: notificationKeys.list(),
    queryFn: async () => {
      const res: any = await notificationsApi.getNotifications({ limit: 20 });
      if (!res || !Array.isArray(res.items)) {
        throw new Error('Could not load notifications.');
      }
      return {
        items: res.items.filter((item: any) => item.type !== 'EVENT'),
        rawCount: res.items.length,
        unreadCount: typeof res.unreadCount === 'number' ? res.unreadCount : 0,
        hasMore: Boolean(res.hasMore),
      };
    },
    staleTime: 30_000,
  });

  const notifs = useMemo(() => {
    const base = data?.items ?? [];
    if (extraNotifs.length === 0) return base;
    const seen = new Set(base.map((n) => n.id));
    return [...base, ...extraNotifs.filter((n) => !seen.has(n.id))];
  }, [data?.items, extraNotifs]);

  const unreadCount = data?.unreadCount ?? 0;
  const hasMore = extraHasMore ?? data?.hasMore ?? false;

  const loadNotifications = useCallback(
    async (_silent = false) => {
      setPaginationError(null);
      setExtraNotifs([]);
      setExtraRawCount(0);
      setExtraHasMore(null);
      await refetch();
    },
    [refetch],
  );

  const handleLoadMore = async () => {
    setLoadingMore(true);
    setPaginationError(null);
    const nextOffset = (data?.rawCount ?? 0) + extraRawCount;
    try {
      const res: any = await notificationsApi.getNotifications({ limit: 20, offset: nextOffset });
      if (res && Array.isArray(res.items)) {
        const activeItems = res.items.filter((item: any) => item.type !== 'EVENT');
        setExtraNotifs((prev) => [...prev, ...activeItems]);
        setExtraRawCount((prev) => prev + res.items.length);
        setExtraHasMore(Boolean(res.hasMore));
      }
    } catch {
      setPaginationError('Could not load more notifications.');
    } finally {
      setLoadingMore(false);
    }
  };

  const syncBadgeAndDashboard = (nextUnreadCount: number) => {
    queryClient.setQueryData<{ unreadCount?: number }>(UNREAD_COUNT_QUERY_KEY, {
      unreadCount: nextUnreadCount,
    });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' });
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationsApi.markAllNotificationsRead();
      queryClient.setQueryData<NotificationsPageData>(notificationKeys.list(), (prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((n) => ({ ...n, isRead: true, status: 'READ' })),
              unreadCount: 0,
            }
          : prev,
      );
      setExtraNotifs((prev) => prev.map((n) => ({ ...n, isRead: true, status: 'READ' })));
      syncBadgeAndDashboard(0);
      showToast('All notifications marked as read.');
    } catch {
      showToast('Failed to mark all as read.', 'error');
    } finally {
      setMarkingAll(false);
    }
  };

  const handleMarkSingleRead = async (id: string) => {
    try {
      await notificationsApi.markNotificationRead(id);
      const nextUnread = Math.max(0, unreadCount - 1);
      queryClient.setQueryData<NotificationsPageData>(notificationKeys.list(), (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          items: prev.items.map((n) => (n.id === id ? { ...n, isRead: true, status: 'READ' } : n)),
          unreadCount: Math.max(0, prev.unreadCount - 1),
        };
      });
      setExtraNotifs((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, status: 'READ' } : n)),
      );
      syncBadgeAndDashboard(nextUnread);
    } catch {
      // Non-fatal: notification state refresh failure
    }
  };

  const handleDeleteNotification = async (id: string) => {
    if (deletingId === id) return;
    setDeletingId(id);
    const target = notifs.find((n) => n.id === id);
    const wasUnread = Boolean(target && !target.isRead && target.status !== 'READ');
    const nextUnread = wasUnread ? Math.max(0, unreadCount - 1) : unreadCount;
    queryClient.setQueryData<NotificationsPageData>(notificationKeys.list(), (prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.filter((n) => n.id !== id),
            rawCount: Math.max(0, prev.rawCount - 1),
            unreadCount: wasUnread ? Math.max(0, prev.unreadCount - 1) : prev.unreadCount,
          }
        : prev,
    );
    setExtraNotifs((prev) => prev.filter((n) => n.id !== id));

    try {
      await notificationsApi.deleteNotification(id);
      syncBadgeAndDashboard(nextUnread);
      showToast('Notification deleted.');
    } catch {
      showToast('Failed to delete notification.', 'error');
      await loadNotifications(true);
    } finally {
      setDeletingId((prev) => (prev === id ? null : prev));
    }
  };

  const handleNotificationClick = (n: Notification) => {
    if (!n.isRead && n.status !== 'READ') {
      void handleMarkSingleRead(n.id);
    }
    const destination = getNotificationDestination(n);
    navigateToNotification(destination, navigate);
  };

  const filteredNotifs = useMemo(() => {
    return notifs.filter((n) => {
      if (n.type === 'EVENT') return false;
      if (activeFilter === 'UNREAD') return !n.isRead;
      if (activeFilter === 'VIDEO') return n.type === 'MODERATION';
      if (activeFilter !== 'ALL') return n.type === activeFilter;
      return true;
    });
  }, [notifs, activeFilter]);

  return {
    notifs,
    unreadCount,
    hasMore,
    loading: isPending && !data,
    isFetching,
    loadingMore,
    deletingId,
    error: paginationError ?? (isError && !data ? 'Could not load notifications.' : null),
    activeFilter,
    setActiveFilter,
    markingAll,
    filteredNotifs,
    loadNotifications,
    handleLoadMore,
    handleMarkAllRead,
    handleDeleteNotification,
    handleNotificationClick,
  };
}
