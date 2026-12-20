import { z } from 'zod';

export const AUTOMATION_TRIGGERS = [
  'STUDENT_REGISTERED',
  'PROFILE_COMPLETED',
  'CONTENT_APPROVED',
  'CONTENT_REJECTED',
  'EVENT_REGISTERED',
  'VOTING_OPENED',
  'VOTING_CLOSING',
  'SCHEDULED',
  'ADMIN_MANUAL',
] as const;

export const createEmailAutomationSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  trigger: z.enum(AUTOMATION_TRIGGERS),
  description: z.string().trim().max(500).nullable().optional(),
  templateId: z.string().trim().min(1, 'Template is required'),
  targetYear: z
    .union([z.number().int().min(1).max(6), z.string().regex(/^[1-6]$/), z.null()])
    .optional(),
  targetSection: z.string().trim().max(20).nullable().optional(),
  targetAll: z.boolean().optional(),
});

export type ValidatedCreateEmailAutomationInput = z.infer<typeof createEmailAutomationSchema>;
