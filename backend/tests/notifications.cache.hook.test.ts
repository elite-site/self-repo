import { beforeEach, describe, expect, it, vi } from 'vitest';

const repoMocks = vi.hoisted(() => ({
  findNotificationsPaginated: vi.fn(),
  markAllNotificationsAsRead: vi.fn(),
  markNotificationAsRead: vi.fn(),
  deleteNotification: vi.fn(),
  deleteNotificationsByQuery: vi.fn(),
}));

const notificationListeners = vi.hoisted(() => new Set<(model: string, action: string) => void>());

vi.mock('../src/infrastructure/prismaMutationHook', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/infrastructure/prismaMutationHook')>();
  return {
    ...actual,
    onPrismaModelMutation: (models: string[], listener: (model: string, action: string) => void) => {
      if (models.includes('Notification')) {
        notificationListeners.add(listener);
      }
      return actual.onPrismaModelMutation(models, listener);
    },
  };
});

vi.mock('../src/modules/students/students.repository', () => repoMocks);

import {
  clearStudentNotificationsCache,
  getNotifications,
  markNotificationRead,
} from '../src/modules/students/services/notifications.service';

beforeEach(() => {
  vi.clearAllMocks();
  clearStudentNotificationsCache();
  repoMocks.findNotificationsPaginated.mockResolvedValue({
    items: [{ id: 'n1', status: 'UNREAD', title: 'Hi', message: 'Test' }],
    total: 1,
    unreadCount: 1,
  });
});

describe('Student notifications cache & Prisma mutation hook', () => {
  it('serves repeated reads from bounded cache and busts on markNotificationRead', async () => {
    const first = await getNotifications('stu-1', { limit: 10, offset: 0 });
    const second = await getNotifications('stu-1', { limit: 10, offset: 0 });

    expect(first).toEqual(second);
    expect(repoMocks.findNotificationsPaginated).toHaveBeenCalledTimes(1);

    repoMocks.markNotificationAsRead.mockResolvedValue({ count: 1 });
    await markNotificationRead('n1', 'stu-1');

    await getNotifications('stu-1', { limit: 10, offset: 0 });
    expect(repoMocks.findNotificationsPaginated).toHaveBeenCalledTimes(2);
  });

  it('invalidates cached notifications when Notification mutates anywhere via Prisma hook', async () => {
    await getNotifications('stu-1', { limit: 10, offset: 0 });
    expect(repoMocks.findNotificationsPaginated).toHaveBeenCalledTimes(1);

    for (const fn of notificationListeners) fn('Notification', 'createMany');

    await getNotifications('stu-1', { limit: 10, offset: 0 });
    expect(repoMocks.findNotificationsPaginated).toHaveBeenCalledTimes(2);
  });
});
