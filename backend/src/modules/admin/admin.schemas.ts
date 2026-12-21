import { z } from 'zod';
import { RATINGS, SUBMISSION_STATUSES } from '../../config/constants';
import { ADMIN_ROLES, type AdminRole } from '../../middleware/auth';
import { ValidationError } from '../../utils/appError';

export function isValidRating(rating: unknown): boolean {
  if (typeof rating !== 'string') return false;
  return (RATINGS as readonly string[]).includes(rating.toUpperCase());
}

export function isValidSubmissionStatus(status: unknown): boolean {
  if (typeof status !== 'string') return false;
  return (SUBMISSION_STATUSES as readonly string[]).includes(status);
}

export const createAdminSchema = z.object({
  username: z
    .string()
    .trim()
    .max(64, 'Username must be 64 characters or fewer.')
    .refine(
      (val) => val === '' || (val.length >= 3 && /^[a-zA-Z0-9._-]+$/.test(val)),
      'Username must be at least 3 characters and contain only letters, numbers, dots, underscores, and hyphens.',
    )
    .optional(),
  email: z
    .string({ error: 'Email is required.' })
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.'),
  password: z
    .string()
    .max(128, 'Password must be 128 characters or fewer.')
    .refine(
      (val) => val === '' || val.length >= 8,
      'Password must be at least 8 characters when provided.',
    )
    .optional(),
  role: z.enum(ADMIN_ROLES as unknown as [AdminRole, ...AdminRole[]], {
    error: 'Role must be one of TEACHER, MODERATOR, EVENT_MANAGER, ADMIN, or SUPER_ADMIN.',
  }),
  assignedYear: z.number().int().min(1).max(4).nullable().optional(),
  assignedSection: z
    .string()
    .trim()
    .max(10, 'Section must be 10 characters or fewer.')
    .transform((val) => (val === '' ? null : val.toUpperCase()))
    .nullable()
    .optional(),
});

export const updateAdminSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters.')
      .max(64, 'Username must be 64 characters or fewer.')
      .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens.')
      .optional(),
    email: z.string().trim().toLowerCase().email('Enter a valid email address.').optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password must be 128 characters or fewer.')
      .optional(),
    role: z
      .enum(ADMIN_ROLES as unknown as [AdminRole, ...AdminRole[]], {
        error: 'Role must be one of TEACHER, MODERATOR, EVENT_MANAGER, ADMIN, or SUPER_ADMIN.',
      })
      .optional(),
    assignedYear: z.number().int().min(1).max(4).nullable().optional(),
    assignedSection: z
      .string()
      .trim()
      .max(10, 'Section must be 10 characters or fewer.')
      .transform((val) => (val === '' ? null : val.toUpperCase()))
      .nullable()
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update an admin account.',
  });

export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>;

function assertNoRawPasswordHash(rawBody: unknown): void {
  if (rawBody && typeof rawBody === 'object' && 'passwordHash' in rawBody && (rawBody as any).passwordHash !== undefined) {
    throw new ValidationError('Raw passwordHash is not accepted; provide password instead.', [
      { field: 'passwordHash', message: 'Raw passwordHash is not allowed.' },
    ]);
  }
}

export function parseCreateAdminInput(rawBody: unknown): CreateAdminInput {
  assertNoRawPasswordHash(rawBody);
  const result = createAdminSchema.safeParse(rawBody ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: (issue.path as (string | number)[]).join('.') || 'body',
      message: issue.message,
    }));
    throw new ValidationError('Invalid admin account payload.', details);
  }
  return result.data;
}

export function parseUpdateAdminInput(rawBody: unknown): UpdateAdminInput {
  assertNoRawPasswordHash(rawBody);
  const result = updateAdminSchema.safeParse(rawBody ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: (issue.path as (string | number)[]).join('.') || 'body',
      message: issue.message,
    }));
    throw new ValidationError('Invalid admin update payload.', details);
  }
  return result.data;
}
