import { Request, Response, NextFunction } from 'express';
import { prisma } from '../infrastructure/prisma';
import { onPrismaModelMutation } from '../infrastructure/prismaMutationHook';
import { ForbiddenError, UnauthorizedError } from '../utils/appError';
import { TtlCache } from '../utils/ttlCache';
import type { AdminRole } from './auth';

export type { AdminRole };

export const FULL_ADMIN_ROLES: readonly AdminRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'EVENT_MANAGER',
  'MODERATOR',
];

export const CORE_ADMIN_ROLES: readonly AdminRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
];

export const EVENT_ACCESS_ROLES: readonly AdminRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'EVENT_MANAGER',
];

export const MODERATOR_ACCESS_ROLES: readonly AdminRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'MODERATOR',
  'TEACHER',
];

export const REVIEWER_ROLES: readonly AdminRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'EVENT_MANAGER',
  'MODERATOR',
  'TEACHER',
];

/**
 * Brief fallback cache for legacy pre-migration admin JWTs that omit `role`.
 * Cleared automatically whenever any `AdminUser` row mutates.
 */
const adminRoleCache = new TtlCache<AdminRole>(60_000, 200);

export function clearAdminRoleGuardCache(): void {
  adminRoleCache.clear();
}

if (typeof onPrismaModelMutation === 'function') {
  onPrismaModelMutation(['AdminUser'], clearAdminRoleGuardCache);
}

async function resolveAdminRole(userId: string, claimRole?: AdminRole): Promise<AdminRole | undefined> {
  const cached = adminRoleCache.get(userId);
  if (cached) {
    return cached;
  }

  // Always check the database when available so demotions/deletions take effect immediately
  // instead of waiting up to 12h for the JWT to expire. Cache clears on any AdminUser mutation.
  if (typeof prisma.adminUser?.findUnique === 'function') {
    const record = await prisma.adminUser.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    if (record?.role) {
      const resolved = record.role as AdminRole;
      adminRoleCache.set(userId, resolved);
      return resolved;
    }

    // Account was deleted or has no role — revoke immediately.
    if (record === null) {
      return undefined;
    }
  }

  return claimRole;
}

/**
 * Enforces that the authenticated admin holds one of `allowedRoles`.
 * Falls back to a short-cached `prisma.adminUser` lookup for legacy tokens
 * issued before `role` was embedded in the JWT payload.
 */
export function requireAdminRole(...allowedRoles: AdminRole[]) {
  const allowed = new Set<AdminRole>(allowedRoles);

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const adminUser = req.adminUser;
      if (!adminUser?.userId) {
        next(new UnauthorizedError('Admin authentication required. Please log in.'));
        return;
      }

      const role = await resolveAdminRole(adminUser.userId, adminUser.role);
      if (role && !adminUser.role) {
        adminUser.role = role;
      }

      if (!role || !allowed.has(role)) {
        next(new ForbiddenError('You do not have permission to perform this action.'));
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Restricts access strictly to `SUPER_ADMIN` accounts. */
export const requireSuperAdmin = requireAdminRole('SUPER_ADMIN');

/** Restricts access to core platform administrators (`SUPER_ADMIN`, `ADMIN`). */
export const requireCoreAdmin = requireAdminRole(...CORE_ADMIN_ROLES);

/** Restricts access to event & communication tiers (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`). */
export const requireEventAccess = requireAdminRole(...EVENT_ACCESS_ROLES);

/** Restricts access to moderation reviewers (`SUPER_ADMIN`, `ADMIN`, `MODERATOR`, `TEACHER`). */
export const requireModeratorAccess = requireAdminRole(...MODERATOR_ACCESS_ROLES);

/** Allows full administrative tiers while blocking scoped `TEACHER` reviewers. */
export const requireFullAdmin = requireAdminRole(...FULL_ADMIN_ROLES);

/** Alias for `requireFullAdmin` — blocks `TEACHER` from non-reviewer admin endpoints. */
export const blockTeacherRole = requireFullAdmin;
