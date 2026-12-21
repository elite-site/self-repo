import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';

const mocks = vi.hoisted(() => ({
  adminFindUnique: vi.fn(),
  roleFindUnique: vi.fn(),
  countSuperAdmins: vi.fn(),
  updateAdminUser: vi.fn(),
  createRoleAssignment: vi.fn(),
  activityLog: vi.fn(),
}));

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    adminUser: {
      findUnique: mocks.adminFindUnique,
      update: mocks.updateAdminUser,
      count: mocks.countSuperAdmins,
    },
    role: { findUnique: mocks.roleFindUnique },
    roleAssignment: { create: mocks.createRoleAssignment },
  },
}));

vi.mock('../src/infrastructure/prismaMutationHook', () => ({
  onPrismaModelMutation: vi.fn(),
}));

vi.mock('../src/modules/admin/services/activity.service', () => ({
  ActivityService: { log: mocks.activityLog },
}));

import {
  requireAdminRole,
  requireCoreAdmin,
  requireEventAccess,
  requireModeratorAccess,
  requireSuperAdmin,
  clearAdminRoleGuardCache,
} from '../src/middleware/adminRoleGuard';
import { assignRole, updateAdmin } from '../src/modules/admin/services/roles.service';
import { ADMIN_ROLES } from '../src/middleware/auth';

function runGuard(
  guard: (req: Request, res: Response, next: NextFunction) => Promise<void>,
  role: string,
  userId = 'u-1',
): Promise<Error | undefined> {
  return new Promise((resolve) => {
    const req = { adminUser: { userId, username: role.toLowerCase(), role } } as unknown as Request;
    const res = {} as Response;
    guard(req, res, (err?: unknown) => resolve(err as Error | undefined));
  });
}

describe('Role hierarchy enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAdminRoleGuardCache();
  });

  it('keeps AdminRole enum free of any sub-admin DB role', () => {
    expect(ADMIN_ROLES).not.toContain('SUB_ADMIN');
    expect(ADMIN_ROLES).toEqual(['SUPER_ADMIN', 'ADMIN', 'EVENT_MANAGER', 'MODERATOR', 'TEACHER']);
  });

  it('blocks every role from changing or raising their own role', async () => {
    mocks.adminFindUnique.mockResolvedValue({
      id: 'admin-self',
      username: 'self',
      email: 'self@sasi.ac.in',
      role: 'ADMIN',
    });
    mocks.roleFindUnique.mockResolvedValue({ id: 'role-sa', name: 'SUPER_ADMIN' });

    await expect(
      updateAdmin('admin-self', { role: 'SUPER_ADMIN' }, { userId: 'admin-self', role: 'ADMIN' }),
    ).rejects.toThrow(/cannot change your own role/i);

    await expect(
      assignRole('admin-self', 'role-sa', { userId: 'admin-self', role: 'ADMIN' }),
    ).rejects.toThrow(/cannot change your own role/i);
  });

  it('enforces exact access boundaries for SUPER_ADMIN, ADMIN, EVENT_MANAGER, and TEACHER', async () => {
    const check = async (role: string, guard: typeof requireSuperAdmin, allowed: boolean) => {
      mocks.adminFindUnique.mockResolvedValue({ role });
      clearAdminRoleGuardCache();
      const err = await runGuard(guard, role, `user-${role}`);
      if (allowed) {
        expect(err, `${role} should be allowed`).toBeUndefined();
      } else {
        expect(err, `${role} should get 403`).toBeTruthy();
        expect((err as { status?: number }).status).toBe(403);
      }
    };

    // SUPER_ADMIN: everything
    await check('SUPER_ADMIN', requireSuperAdmin, true);
    await check('SUPER_ADMIN', requireCoreAdmin, true);
    await check('SUPER_ADMIN', requireEventAccess, true);
    await check('SUPER_ADMIN', requireModeratorAccess, true);

    // ADMIN: portal ops, no SUPER_ADMIN routes
    await check('ADMIN', requireSuperAdmin, false);
    await check('ADMIN', requireCoreAdmin, true);
    await check('ADMIN', requireEventAccess, true);
    await check('ADMIN', requireModeratorAccess, true);

    // EVENT_MANAGER: events/voting/announcements/analytics/exports, NO moderation, NO roles/settings
    await check('EVENT_MANAGER', requireSuperAdmin, false);
    await check('EVENT_MANAGER', requireCoreAdmin, false);
    await check('EVENT_MANAGER', requireEventAccess, true);
    await check('EVENT_MANAGER', requireModeratorAccess, false);

    // TEACHER: moderation review only on shared guards (isolated workspace on /admin/api/teacher)
    await check('TEACHER', requireSuperAdmin, false);
    await check('TEACHER', requireCoreAdmin, false);
    await check('TEACHER', requireEventAccess, false);
    await check('TEACHER', requireModeratorAccess, true);

    // Read-only student guard blocks EVENT_MANAGER and TEACHER
    const requireStudentEditor = requireAdminRole('SUPER_ADMIN', 'ADMIN', 'MODERATOR');
    await check('SUPER_ADMIN', requireStudentEditor, true);
    await check('ADMIN', requireStudentEditor, true);
    await check('MODERATOR', requireStudentEditor, true);
    await check('EVENT_MANAGER', requireStudentEditor, false);
    await check('TEACHER', requireStudentEditor, false);
  });
});
