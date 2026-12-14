import { AppError, ValidationError, ValidationErrorDetail } from '../../../utils/appError';
import {
  ONBOARDING_INVALID_INTENT,
  ONBOARDING_INVALID_STEP,
} from '../students.errors';
import { assertSafeLink } from './profile.schema';

export const FOCUS_INTENTS = [
  'PLACEMENT',
  'HACKATHONS',
  'OPEN_SOURCE',
  'EXPLORE',
] as const;

export type FocusIntent = (typeof FOCUS_INTENTS)[number];

const SOCIAL_LINK_FIELDS = [
  'githubUrl',
  'linkedinUrl',
  'leetcodeUrl',
  'codechefUrl',
  'hackerrankUrl',
  'codeforcesUrl',
  'portfolioUrl',
] as const;

export type SocialLinkField = (typeof SOCIAL_LINK_FIELDS)[number];

export interface OnboardingProgressInput {
  step: number;
  focusIntent?: FocusIntent | null;
}

export interface ApplyOnboardingDraftInput {
  biography?: string;
  links: Partial<Record<SocialLinkField, string>>;
  isPublic?: boolean;
  focusIntent?: FocusIntent | null;
  skillIds?: string[];
  featuredRepoIds?: string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateFocusIntentValue(
  raw: unknown,
  details: ValidationErrorDetail[]
): FocusIntent | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  if (typeof raw !== 'string' || !(FOCUS_INTENTS as readonly string[]).includes(raw)) {
    details.push({
      field: 'focusIntent',
      message: `focusIntent must be one of: ${FOCUS_INTENTS.join(', ')}, or null.`,
    });
    return undefined;
  }
  return raw as FocusIntent;
}

function validateUniqueIdArray(
  raw: unknown,
  field: 'skillIds' | 'featuredRepoIds',
  maxCount: number,
  details: ValidationErrorDetail[]
): string[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) {
    details.push({
      field,
      message: `${field} must be an array of IDs.`,
    });
    return undefined;
  }

  const trimmedIds: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !item.trim()) {
      details.push({
        field,
        message: `Each entry in ${field} must be a non-empty string.`,
      });
      return undefined;
    }
    trimmedIds.push(item.trim());
  }

  const uniqueIds = Array.from(new Set(trimmedIds));
  if (uniqueIds.length > maxCount) {
    details.push({
      field,
      message: `${field} cannot contain more than ${maxCount} items.`,
    });
    return undefined;
  }

  return uniqueIds;
}

export function validateOnboardingProgress(body: unknown): OnboardingProgressInput {
  const payload = isPlainObject(body) ? body : {};
  const details: ValidationErrorDetail[] = [];

  const rawStep = payload.step;
  let stepInvalid = false;
  if (
    typeof rawStep !== 'number' ||
    !Number.isInteger(rawStep) ||
    rawStep < 0 ||
    rawStep > 5
  ) {
    stepInvalid = true;
    details.push({
      field: 'step',
      message: 'step must be an integer between 0 and 5.',
    });
  }

  const focusIntent = validateFocusIntentValue(payload.focusIntent, details);

  if (details.length > 0) {
    if (stepInvalid && details.length === 1) {
      throw new AppError(
        ONBOARDING_INVALID_STEP,
        'Onboarding step must be an integer between 0 and 5.',
        400,
        'onboarding.schema:validateOnboardingProgress',
        details
      );
    }
    if (!stepInvalid && details.length === 1 && details[0].field === 'focusIntent') {
      throw new AppError(
        ONBOARDING_INVALID_INTENT,
        details[0].message,
        400,
        'onboarding.schema:validateOnboardingProgress',
        details
      );
    }
    throw new ValidationError('Invalid onboarding progress payload.', details);
  }

  return {
    step: rawStep as number,
    ...(focusIntent !== undefined ? { focusIntent } : {}),
  };
}

export function validateApplyOnboardingDraft(body: unknown): ApplyOnboardingDraftInput {
  const payload = isPlainObject(body) ? body : {};
  const details: ValidationErrorDetail[] = [];

  let biography: string | undefined;
  if (payload.biography !== undefined) {
    if (typeof payload.biography !== 'string') {
      details.push({
        field: 'biography',
        message: 'biography must be a string.',
      });
    } else {
      const trimmed = payload.biography.trim();
      if (trimmed.length > 300) {
        details.push({
          field: 'biography',
          message: 'Biography must be 300 characters or fewer.',
        });
      } else {
        biography = trimmed;
      }
    }
  }

  const links: Partial<Record<SocialLinkField, string>> = {};
  for (const field of SOCIAL_LINK_FIELDS) {
    const raw = payload[field];
    if (raw === undefined) continue;
    if (raw !== null && typeof raw !== 'string') {
      details.push({
        field,
        message: `${field} must be a string.`,
      });
      continue;
    }
    try {
      links[field] = assertSafeLink(field, raw);
    } catch (err: unknown) {
      const message =
        err instanceof AppError
          ? err.message
          : `${field} must be an absolute http:// or https:// link.`;
      details.push({ field, message });
    }
  }

  let isPublic: boolean | undefined;
  if (payload.isPublic !== undefined) {
    if (typeof payload.isPublic !== 'boolean') {
      details.push({
        field: 'isPublic',
        message: 'isPublic must be a boolean.',
      });
    } else {
      isPublic = payload.isPublic;
    }
  }

  const focusIntent = validateFocusIntentValue(payload.focusIntent, details);
  const skillIds = validateUniqueIdArray(payload.skillIds, 'skillIds', 50, details);
  const featuredRepoIds = validateUniqueIdArray(
    payload.featuredRepoIds,
    'featuredRepoIds',
    5,
    details
  );

  if (details.length > 0) {
    throw new ValidationError('Invalid onboarding draft payload.', details);
  }

  return {
    ...(biography !== undefined ? { biography } : {}),
    links,
    ...(isPublic !== undefined ? { isPublic } : {}),
    ...(focusIntent !== undefined ? { focusIntent } : {}),
    ...(skillIds !== undefined ? { skillIds } : {}),
    ...(featuredRepoIds !== undefined ? { featuredRepoIds } : {}),
  };
}
