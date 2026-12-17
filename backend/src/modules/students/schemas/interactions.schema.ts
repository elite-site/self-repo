import { AppError } from '../../../utils/appError';
import { INTERNAL_EVENT_ID, INTERNAL_EVENT_SLUG } from '../../../config/constants';

export function validateRequiredId(id: any, fieldName: string = 'id'): string {
  if (!id || typeof id !== 'string' || !id.trim()) {
    throw new AppError('VALIDATION_ERROR', `${fieldName} is required`, 400);
  }
  return id.trim();
}

export function validateVotePayload(paramsId: any, body: any): { campaignId: string; candidateId?: string } {
  const campaignId = (paramsId || body?.campaignId)?.toString()?.trim();
  if (!campaignId) {
    throw new AppError('INVALID_CAMPAIGN', 'Campaign ID is required', 400);
  }
  const candidateId =
    body?.candidateId !== undefined && body?.candidateId !== null
      ? String(body.candidateId).trim()
      : undefined;
  return { campaignId, candidateId };
}

export function validateNotificationPagination(query: any): { limit: number; offset: number } {
  const rawLimit = parseInt(String(query?.limit), 10);
  const rawOffset = parseInt(String(query?.offset), 10);
  const limit = Number.isNaN(rawLimit) || rawLimit <= 0 ? 20 : Math.min(rawLimit, 50);
  const offset = Number.isNaN(rawOffset) || rawOffset < 0 ? 0 : rawOffset;
  return { limit, offset };
}

export function validateTeamCreatePayload(
  body: any,
  query: any
): {
  name: string;
  eventId?: string;
  description?: string | null;
  minMembers?: number;
  maxMembers?: number;
} {
  const { name, description, minMembers, maxMembers } = body || {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    throw new AppError('VALIDATION_ERROR', 'Team name is required', 400);
  }
  const trimmedName = name.trim();
  if (trimmedName.length > 100) {
    throw new AppError('VALIDATION_ERROR', 'Team name must be 100 characters or fewer', 400);
  }

  const rawEventId = (body?.eventId || query?.eventId)?.toString()?.trim();
  if (rawEventId === INTERNAL_EVENT_ID || rawEventId === INTERNAL_EVENT_SLUG) {
    throw new AppError('NOT_FOUND', 'Event not found', 404);
  }

  let parsedDesc: string | null | undefined = undefined;
  if (description !== undefined) {
    parsedDesc = typeof description === 'string' ? description.trim().slice(0, 500) || null : null;
  }

  let parsedMin: number | undefined = undefined;
  if (minMembers !== undefined && minMembers !== null && minMembers !== '') {
    const n = parseInt(String(minMembers), 10);
    if (!Number.isFinite(n) || n < 2 || n > 6) {
      throw new AppError('VALIDATION_ERROR', 'Minimum team members must be between 2 and 6', 400);
    }
    parsedMin = n;
  }

  let parsedMax: number | undefined = undefined;
  if (maxMembers !== undefined && maxMembers !== null && maxMembers !== '') {
    const n = parseInt(String(maxMembers), 10);
    if (!Number.isFinite(n) || n < 2 || n > 6) {
      throw new AppError('VALIDATION_ERROR', 'Maximum team members must be between 2 and 6', 400);
    }
    parsedMax = n;
  }

  if (parsedMin !== undefined && parsedMax !== undefined && parsedMin > parsedMax) {
    throw new AppError('VALIDATION_ERROR', 'Maximum team members cannot be lower than minimum', 400);
  }

  return {
    name: trimmedName,
    eventId: rawEventId || undefined,
    description: parsedDesc,
    minMembers: parsedMin,
    maxMembers: parsedMax,
  };
}

export function validateTeamUpdatePayload(body: any): {
  name?: string;
  description?: string | null;
  eventId?: string | null;
  minMembers?: number;
  maxMembers?: number;
} {
  if (!body || typeof body !== 'object') {
    throw new AppError('VALIDATION_ERROR', 'Request body is required', 400);
  }
  const result: {
    name?: string;
    description?: string | null;
    eventId?: string | null;
    minMembers?: number;
    maxMembers?: number;
  } = {};

  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) {
      throw new AppError('VALIDATION_ERROR', 'Team name cannot be empty', 400);
    }
    const trimmed = body.name.trim();
    if (trimmed.length > 100) {
      throw new AppError('VALIDATION_ERROR', 'Team name must be 100 characters or fewer', 400);
    }
    result.name = trimmed;
  }

  if (body.description !== undefined) {
    result.description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 500) || null : null;
  }

  if (body.eventId !== undefined) {
    if (body.eventId === null || body.eventId === '') {
      result.eventId = null;
    } else {
      const eid = String(body.eventId).trim();
      if (eid === INTERNAL_EVENT_ID || eid === INTERNAL_EVENT_SLUG) {
        throw new AppError('NOT_FOUND', 'Event not found', 404);
      }
      result.eventId = eid || null;
    }
  }

  if (body.minMembers !== undefined) {
    const n = parseInt(String(body.minMembers), 10);
    if (!Number.isFinite(n) || n < 2 || n > 6) {
      throw new AppError('VALIDATION_ERROR', 'Minimum team members must be between 2 and 6', 400);
    }
    result.minMembers = n;
  }

  if (body.maxMembers !== undefined) {
    const n = parseInt(String(body.maxMembers), 10);
    if (!Number.isFinite(n) || n < 2 || n > 6) {
      throw new AppError('VALIDATION_ERROR', 'Maximum team members must be between 2 and 6', 400);
    }
    result.maxMembers = n;
  }

  if (result.minMembers !== undefined && result.maxMembers !== undefined && result.minMembers > result.maxMembers) {
    throw new AppError('VALIDATION_ERROR', 'Maximum team members cannot be lower than minimum', 400);
  }

  return result;
}

export function validateAttachTeamPayload(body: any): { teamId: string | null } {
  const raw = body?.teamId;
  if (raw === null || raw === undefined || raw === '') {
    return { teamId: null };
  }
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new AppError('VALIDATION_ERROR', 'Invalid teamId', 400);
  }
  return { teamId: raw.trim() };
}

export function validateTeamInvitePayload(body: any): { rollNo: string } {
  const { rollNo } = body || {};
  if (typeof rollNo !== 'string' || !rollNo.trim()) {
    throw new AppError('VALIDATION_ERROR', 'Roll number is required', 400);
  }
  return { rollNo: rollNo.trim() };
}
