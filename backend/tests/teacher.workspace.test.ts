import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  adminUserFindUnique: vi.fn(),
  studentCount: vi.fn(),
  studentFindMany: vi.fn(),
  votingCampaignFindUnique: vi.fn(),
  votingCampaignUpdate: vi.fn(),
  votingCampaignDelete: vi.fn(),
  votingCandidateDeleteMany: vi.fn(),
  announcementFindUnique: vi.fn(),
  announcementUpdate: vi.fn(),
  announcementUpdateMany: vi.fn(),
  announcementDelete: vi.fn(),
  notificationDeleteMany: vi.fn(),
  introVideoFindUnique: vi.fn(),
  submissionFindUnique: vi.fn(),
  reviewRemarkCreate: vi.fn(),
  sendEmail: vi.fn(),
  deliverAnnouncementNotifications: vi.fn(),
  activityLog: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    adminUser: { findUnique: mocks.adminUserFindUnique },
    student: { count: mocks.studentCount, findMany: mocks.studentFindMany },
    votingCampaign: {
      findUnique: mocks.votingCampaignFindUnique,
      update: mocks.votingCampaignUpdate,
      delete: mocks.votingCampaignDelete,
    },
    votingCandidate: {
      deleteMany: mocks.votingCandidateDeleteMany,
      createMany: vi.fn(),
    },
    announcement: {
      findUnique: mocks.announcementFindUnique,
      update: mocks.announcementUpdate,
      updateMany: mocks.announcementUpdateMany,
      delete: mocks.announcementDelete,
    },
    notification: {
      deleteMany: mocks.notificationDeleteMany,
    },
    introVideo: { findUnique: mocks.introVideoFindUnique },
    submission: { findUnique: mocks.submissionFindUnique },
    reviewRemark: { create: mocks.reviewRemarkCreate },
    $transaction: mocks.transaction,
  },
}));

vi.mock('../src/modules/email', () => ({
  sendEmail: mocks.sendEmail,
  escapeHtml: (v: string) => v,
}));

vi.mock('../src/modules/announcements', () => ({
  deliverAnnouncementNotifications: mocks.deliverAnnouncementNotifications,
}));

vi.mock('../src/modules/admin', () => ({
  ActivityService: { log: mocks.activityLog },
}));

vi.mock('../src/modules/moderation', () => ({
  getUnifiedModerationItems: vi.fn().mockResolvedValue({ items: [] }),
  applyModerationDecision: vi.fn().mockResolvedValue({ ok: true }),
}));

import {
  addTeacherRemark,
  decideModerationAsTeacher,
  deleteTeacherAnnouncement,
  deleteTeacherVote,
  exportTeacherStudentsCsv,
  listTeacherStudents,
  publishTeacherAnnouncement,
  rateSubmissionAsTeacher,
  setTeacherVoteStatus,
  updateTeacherVote,
} from '../src/modules/teacher/teacher.service';

const teacherA = { userId: 'teacher-a', username: 'prof.a', email: 'a@sasi.ac.in', role: 'TEACHER' as const };
const teacherB = { userId: 'teacher-b', username: 'prof.b', email: 'b@sasi.ac.in', role: 'TEACHER' as const };
const admin = { userId: 'admin-1', username: 'admin', email: 'admin@sasi.ac.in', role: 'ADMIN' as const };

describe('TEACHER workspace permissions, ownership, ballots & emails', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        votingCandidate: { deleteMany: mocks.votingCandidateDeleteMany, createMany: vi.fn() },
        votingCampaign: { update: mocks.votingCampaignUpdate, delete: mocks.votingCampaignDelete },
        notification: { deleteMany: mocks.notificationDeleteMany },
        announcement: { delete: mocks.announcementDelete },
      }),
    );
  });

  it('defaults student list to assigned class and strips phone numbers from API and CSV', async () => {
    mocks.adminUserFindUnique.mockResolvedValue({
      id: 'teacher-a',
      assignedYear: 3,
      assignedSection: 'A',
    });
    mocks.studentCount.mockResolvedValue(1);
    mocks.studentFindMany.mockResolvedValue([
      {
        id: 'stu-1',
        rollNo: '23K61A1201',
        name: 'Test Student',
        email: 'student@sasi.ac.in',
        phoneNo: '9999999999',
        year: 3,
        section: 'A',
        branch: 'IT',
        status: 'ACTIVE',
        profile: null,
        introVideos: [],
        resumes: [],
        _count: { projects: 2, achievements: 1, certificates: 0 },
      },
    ]);

    const res = await listTeacherStudents(teacherA, { page: 1, limit: 25 });
    expect(res.scope).toBe('class');
    expect(res.data[0]).not.toHaveProperty('phoneNo');
    expect(res.data[0].email).toBe('student@sasi.ac.in');

    const { csv } = await exportTeacherStudentsCsv(teacherA, {});
    expect(csv).toContain('student@sasi.ac.in');
    expect(csv).not.toContain('9999999999');
    expect(csv.toLowerCase()).not.toContain('phone');
  });

  it('requires reason for reject and request-changes', async () => {
    await expect(
      decideModerationAsTeacher(teacherA, 'videos', 'vid-1', 'reject', ''),
    ).rejects.toThrow(/reason is required/i);

    await expect(
      decideModerationAsTeacher(teacherA, 'videos', 'vid-1', 'request-changes', '   '),
    ).rejects.toThrow(/reason is required/i);
  });

  it('locks decided items and ratings for TEACHER while allowing staff-only remarks', async () => {
    mocks.introVideoFindUnique.mockResolvedValue({ id: 'vid-1', status: 'APPROVED' });
    mocks.submissionFindUnique.mockResolvedValue({ id: 'sub-1', status: 'REVIEWED', rating: 'GOOD' });
    mocks.reviewRemarkCreate.mockResolvedValue({ id: 'rem-1', note: 'Follow up with mentor' });

    await expect(
      decideModerationAsTeacher(teacherA, 'videos', 'vid-1', 'reject', 'Changed mind'),
    ).rejects.toThrow(/only admin or super_admin/i);

    await expect(
      rateSubmissionAsTeacher(teacherA, 'sub-1', 'POOR'),
    ).rejects.toThrow(/only admin or super_admin/i);

    const remark = await addTeacherRemark(teacherB, 'videos', 'vid-1', 'Follow up with mentor');
    expect(remark.note).toBe('Follow up with mentor');
  });

  it('enforces creator ownership on votes: own allowed, other teacher 403, null creator 403, admin allowed', async () => {
    mocks.votingCampaignFindUnique.mockResolvedValue({
      id: 'vote-1',
      title: 'CR Election',
      description: null,
      rule: 'ONE_TOTAL',
      fixedCount: null,
      status: 'DRAFT',
      startsAt: null,
      endsAt: null,
      eligibleYear: 3,
      eligibleSection: 'A',
      resultsVisibility: 'AFTER_END',
      showResultsPublicly: false,
      createdByAdminId: 'teacher-a',
      candidates: [],
      _count: { votes: 0 },
    });
    mocks.votingCampaignDelete.mockResolvedValue({ id: 'vote-1' });

    await expect(deleteTeacherVote(teacherB, 'vote-1')).rejects.toThrow(/only the creator/i);
    await expect(deleteTeacherVote(teacherA, 'vote-1')).resolves.toEqual({ success: true, id: 'vote-1' });
    await expect(deleteTeacherVote(admin, 'vote-1')).resolves.toEqual({ success: true, id: 'vote-1' });

    mocks.votingCampaignFindUnique.mockResolvedValueOnce({
      id: 'vote-legacy',
      createdByAdminId: null,
      candidates: [],
      _count: { votes: 0 },
    });
    await expect(deleteTeacherVote(teacherA, 'vote-legacy')).rejects.toThrow(/only the creator/i);
  });

  it('blocks deleting a vote or removing a candidate with ballots, and logs risky edits', async () => {
    mocks.votingCampaignFindUnique.mockResolvedValue({
      id: 'vote-active',
      title: 'Best Project',
      description: null,
      rule: 'ONE_TOTAL',
      fixedCount: null,
      status: 'ACTIVE',
      startsAt: new Date(),
      endsAt: null,
      eligibleYear: 3,
      eligibleSection: 'A',
      resultsVisibility: 'AFTER_END',
      showResultsPublicly: false,
      createdByAdminId: 'teacher-a',
      candidates: [{ id: 'cand-1', studentId: 'stu-1', displayOrder: 0, _count: { votes: 5 } }],
      _count: { votes: 5 },
    });

    await expect(deleteTeacherVote(teacherA, 'vote-active')).rejects.toThrow(/cannot be deleted/i);
    await expect(
      updateTeacherVote(teacherA, 'vote-active', { candidateStudentIds: [] }),
    ).rejects.toThrow(/cannot remove a candidate/i);
    await expect(
      updateTeacherVote(teacherA, 'vote-active', { resultsVisibility: 'LIVE' }),
    ).rejects.toThrow(/confirm risky edit/i);

    mocks.votingCampaignUpdate.mockResolvedValue({
      id: 'vote-active',
      title: 'Best Project',
      description: null,
      rule: 'ONE_TOTAL',
      fixedCount: null,
      status: 'ACTIVE',
      startsAt: new Date(),
      endsAt: null,
      eligibleYear: 3,
      eligibleSection: 'A',
      resultsVisibility: 'LIVE',
      showResultsPublicly: true,
      createdByAdminId: 'teacher-a',
      candidates: [{ id: 'cand-1', studentId: 'stu-1', displayOrder: 0, _count: { votes: 5 } }],
      _count: { votes: 5 },
    });
    mocks.studentFindMany.mockResolvedValue([]);

    await updateTeacherVote(teacherA, 'vote-active', { resultsVisibility: 'LIVE', confirmRiskyEdit: true });
    expect(mocks.activityLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'TEACHER_VOTE_EDITED' }),
    );
  });

  it('emails the creating teacher when their vote opens, closes, or announcement is published', async () => {
    mocks.adminUserFindUnique.mockResolvedValue({
      id: 'teacher-a',
      email: 'a@sasi.ac.in',
      username: 'prof.a',
    });
    mocks.votingCampaignFindUnique.mockResolvedValue({
      id: 'vote-1',
      title: 'CR Poll',
      createdByAdminId: 'teacher-a',
      startsAt: null,
      candidates: [],
      _count: { votes: 3 },
    });
    mocks.votingCampaignUpdate.mockResolvedValue({
      id: 'vote-1',
      title: 'CR Poll',
      description: null,
      rule: 'ONE_TOTAL',
      fixedCount: null,
      status: 'ACTIVE',
      startsAt: new Date(),
      endsAt: null,
      eligibleYear: 3,
      eligibleSection: 'A',
      resultsVisibility: 'AFTER_END',
      showResultsPublicly: false,
      createdByAdminId: 'teacher-a',
      candidates: [],
      _count: { votes: 3 },
    });

    await setTeacherVoteStatus(teacherA, 'vote-1', 'ACTIVE');
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'a@sasi.ac.in', subject: expect.stringContaining('Voting opened') }),
    );

    await setTeacherVoteStatus(teacherA, 'vote-1', 'CLOSED');
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'a@sasi.ac.in', subject: expect.stringContaining('Voting closed') }),
    );

    mocks.announcementFindUnique.mockResolvedValue({
      id: 'ann-1',
      title: 'Lab Update',
      message: 'Bring laptops tomorrow.',
      status: 'DRAFT',
      createdByAdminId: 'teacher-a',
      targetAll: true,
      targetYear: null,
      targetSection: null,
    });
    mocks.announcementUpdateMany.mockResolvedValue({ count: 1 });
    mocks.announcementUpdate.mockResolvedValue({
      id: 'ann-1',
      title: 'Lab Update',
      message: 'Bring laptops tomorrow.',
      status: 'PUBLISHED',
      createdByAdminId: 'teacher-a',
      targetAll: true,
      targetYear: null,
      targetSection: null,
    });

    await publishTeacherAnnouncement(teacherA, 'ann-1');
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'a@sasi.ac.in', subject: expect.stringContaining('Announcement published') }),
    );

    await expect(deleteTeacherAnnouncement(teacherB, 'ann-1')).rejects.toThrow(/only the creator/i);
    await expect(deleteTeacherAnnouncement(teacherA, 'ann-1')).resolves.toEqual({ success: true, id: 'ann-1' });
  });
});
