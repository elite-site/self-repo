import { z } from 'zod';
import { ValidationError } from '../../utils/appError';

function formatZodError(error: z.ZodError, message: string): ValidationError {
  return new ValidationError(
    message,
    error.issues.map((issue) => ({
      field: (issue.path as (string | number)[]).join('.') || 'body',
      message: issue.message,
    })),
  );
}

export const teacherDecisionSchema = z
  .object({
    action: z.enum(['approve', 'reject', 'hide', 'request-changes']),
    note: z.string().trim().max(2000).optional(),
    publish: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if ((data.action === 'reject' || data.action === 'request-changes') && !data.note?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['note'],
        message: 'A reason is required when rejecting or requesting changes.',
      });
    }
  });

export const teacherRatingSchema = z.object({
  rating: z.enum(['GOOD', 'AVERAGE', 'POOR']),
});

export const teacherRemarkSchema = z.object({
  note: z.string().trim().min(1, 'Remark cannot be empty.').max(2000),
});

export const teacherCreateVoteSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(160),
  description: z.string().trim().max(2000).nullable().optional(),
  rule: z.enum(['ONE_TOTAL', 'ONE_PER_CANDIDATE', 'FIXED_COUNT']).default('ONE_TOTAL'),
  fixedCount: z.number().int().min(1).max(20).nullable().optional(),
  eligibleYear: z.number().int().min(1).max(4).nullable().optional(),
  eligibleSection: z
    .string()
    .trim()
    .max(10)
    .transform((v) => (v === '' ? null : v.toUpperCase()))
    .nullable()
    .optional(),
  resultsVisibility: z.enum(['LIVE', 'AFTER_END']).default('AFTER_END'),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  candidateStudentIds: z.array(z.string().min(1)).max(100).optional(),
});

export const teacherUpdateVoteSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    rule: z.enum(['ONE_TOTAL', 'ONE_PER_CANDIDATE', 'FIXED_COUNT']).optional(),
    fixedCount: z.number().int().min(1).max(20).nullable().optional(),
    eligibleYear: z.number().int().min(1).max(4).nullable().optional(),
    eligibleSection: z
      .string()
      .trim()
      .max(10)
      .transform((v) => (v === '' ? null : v.toUpperCase()))
      .nullable()
      .optional(),
    resultsVisibility: z.enum(['LIVE', 'AFTER_END']).optional(),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    candidateStudentIds: z.array(z.string().min(1)).max(100).optional(),
    confirmRiskyEdit: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const teacherCreateAnnouncementSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(160),
  message: z.string().trim().min(3, 'Message must be at least 3 characters.').max(5000),
  priority: z.enum(['low', 'normal', 'high']).default('normal'),
  targetAll: z.boolean().default(true),
  targetYear: z.number().int().min(1).max(4).nullable().optional(),
  targetSection: z
    .string()
    .trim()
    .max(10)
    .transform((v) => (v === '' ? null : v.toUpperCase()))
    .nullable()
    .optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
});

export const teacherUpdateAnnouncementSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    message: z.string().trim().min(3).max(5000).optional(),
    priority: z.enum(['low', 'normal', 'high']).optional(),
    targetAll: z.boolean().optional(),
    targetYear: z.number().int().min(1).max(4).nullable().optional(),
    targetSection: z
      .string()
      .trim()
      .max(10)
      .transform((v) => (v === '' ? null : v.toUpperCase()))
      .nullable()
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export function parseOrThrow<T>(schema: z.ZodType<T>, body: unknown, message: string): T {
  const result = schema.safeParse(body ?? {});
  if (!result.success) throw formatZodError(result.error, message);
  return result.data;
}

export function csvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
