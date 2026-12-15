import { beforeEach, describe, expect, it, vi } from 'vitest';

const repoMocks = vi.hoisted(() => ({
  findAllAnnouncements: vi.fn(),
  countStudentsByTarget: vi.fn(),
  createAnnouncementRecord: vi.fn(),
  findAnnouncementById: vi.fn(),
  claimAnnouncementForPublish: vi.fn(),
  deleteAnnouncementWithNotifications: vi.fn(),
  findAudienceStudentsBatch: vi.fn(),
  createAnnouncementNotifications: vi.fn(),
  findDueScheduledAnnouncements: vi.fn(),
  claimScheduledAnnouncement: vi.fn(),
  findNextScheduledAnnouncementAt: vi.fn(),
}));

const mutationListeners = vi.hoisted(() => new Set<(model: string, action: string) => void>());

vi.mock('../src/infrastructure/prismaMutationHook', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/infrastructure/prismaMutationHook')>();
  return {
    ...actual,
    onPrismaModelMutation: (models: string[], listener: (model: string, action: string) => void) => {
      if (models.includes('Announcement')) {
        mutationListeners.add(listener);
      }
      return actual.onPrismaModelMutation(models, listener);
    },
  };
});

vi.mock('../src/modules/announcements/announcements.repository', () => repoMocks);

import {
  createAnnouncement,
  processDueScheduledAnnouncements,
  resetScheduledAnnouncementCache,
} from '../src/modules/announcements/announcements.service';

beforeEach(() => {
  vi.clearAllMocks();
  resetScheduledAnnouncementCache();
});

describe('Announcement scheduler skip-when-idle hook', () => {
  it('skips DB queries on subsequent ticks when no announcements are scheduled', async () => {
    repoMocks.findNextScheduledAnnouncementAt.mockResolvedValue(null);

    await processDueScheduledAnnouncements();
    await processDueScheduledAnnouncements();
    await processDueScheduledAnnouncements();

    expect(repoMocks.findNextScheduledAnnouncementAt).toHaveBeenCalledTimes(1);
    expect(repoMocks.findDueScheduledAnnouncements).not.toHaveBeenCalled();
  });

  it('skips DB queries until the earliest scheduledAt arrives, then publishes and refreshes', async () => {
    const futureDate = new Date(Date.now() + 60_000);
    repoMocks.findNextScheduledAnnouncementAt.mockResolvedValue({ scheduledAt: futureDate });

    await processDueScheduledAnnouncements();
    await processDueScheduledAnnouncements();

    expect(repoMocks.findNextScheduledAnnouncementAt).toHaveBeenCalledTimes(1);
    expect(repoMocks.findDueScheduledAnnouncements).not.toHaveBeenCalled();

    // When a Prisma Announcement mutation happens, the cursor resets so the next tick re-checks
    for (const fn of mutationListeners) fn('Announcement', 'update');

    repoMocks.findNextScheduledAnnouncementAt
      .mockResolvedValueOnce({ scheduledAt: new Date(Date.now() - 1_000) })
      .mockResolvedValueOnce(null);
    repoMocks.findDueScheduledAnnouncements.mockResolvedValue([{ id: 'ann-due' }]);
    repoMocks.claimScheduledAnnouncement.mockResolvedValue({ count: 1 });
    repoMocks.findAnnouncementById.mockResolvedValue({
      id: 'ann-due',
      title: 'Due Notice',
      message: 'Hello',
      targetAll: true,
      targetYear: null,
      targetSection: null,
    });
    repoMocks.findAudienceStudentsBatch.mockResolvedValue([]);

    await processDueScheduledAnnouncements();

    expect(repoMocks.findDueScheduledAnnouncements).toHaveBeenCalledTimes(1);
    expect(repoMocks.claimScheduledAnnouncement).toHaveBeenCalledWith('ann-due');

    // Subsequent tick sees `null` and makes 0 DB queries
    await processDueScheduledAnnouncements();
    expect(repoMocks.findDueScheduledAnnouncements).toHaveBeenCalledTimes(1);
  });

  it('tracks newly created future scheduled announcements without polling until due', async () => {
    repoMocks.findNextScheduledAnnouncementAt.mockResolvedValue(null);
    await processDueScheduledAnnouncements();
    expect(repoMocks.findNextScheduledAnnouncementAt).toHaveBeenCalledTimes(1);

    const futureDate = new Date(Date.now() + 120_000);
    repoMocks.createAnnouncementRecord.mockResolvedValue({
      id: 'ann-future',
      title: 'Later',
      message: 'Body',
      targetAll: true,
      targetYear: null,
      targetSection: null,
      scheduledAt: futureDate,
      status: 'SCHEDULED',
    });

    await createAnnouncement({
      title: 'Later',
      message: 'Body',
      scheduledAt: futureDate.toISOString(),
    });

    await processDueScheduledAnnouncements();
    expect(repoMocks.findDueScheduledAnnouncements).not.toHaveBeenCalled();
  });
});
