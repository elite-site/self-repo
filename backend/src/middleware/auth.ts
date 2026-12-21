import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError, UnauthorizedError } from '../utils/appError';

const ADMIN_MEDIA_TICKET_SCOPE = 'moderation:media:read';
const ADMIN_MEDIA_TICKET_TTL_MS = 15 * 60_000;

interface AdminMediaTicketPayload {
  type: string;
  id: string;
  scope: typeof ADMIN_MEDIA_TICKET_SCOPE;
  exp: number;
}

function signAdminMediaTicket(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function createAdminMediaTicket(type: string, id: string): string {
  const payload: AdminMediaTicketPayload = {
    type,
    id,
    scope: ADMIN_MEDIA_TICKET_SCOPE,
    exp: Date.now() + ADMIN_MEDIA_TICKET_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${encoded}.${signAdminMediaTicket(encoded)}`;
}

export function verifyAdminMediaTicket(ticket: string, type: string, id: string): boolean {
  const parts = ticket.split('.');
  if (parts.length !== 2) return false;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return false;

  const expectedSig = signAdminMediaTicket(encoded);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<AdminMediaTicketPayload>;
    return (
      parsed.scope === ADMIN_MEDIA_TICKET_SCOPE &&
      parsed.type === type &&
      parsed.id === id &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function buildAdminModerationMediaUrl(
  type: 'videos' | 'resumes' | 'certificates' | 'achievements',
  id: string,
): string {
  const ticket = createAdminMediaTicket(type, id);
  const streamSuffix = type === 'videos' ? '&stream=true' : '';
  return `/admin/api/moderation/${encodeURIComponent(type)}/${encodeURIComponent(id)}/media?ticket=${encodeURIComponent(ticket)}${streamSuffix}`;
}

export const ADMIN_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'EVENT_MANAGER',
  'MODERATOR',
  'TEACHER',
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface AdminJwtPayload {
  userId: string;
  email?: string;
  username?: string;
  role?: AdminRole;
}

declare global {
  namespace Express {
    interface Request {
      adminUser?: AdminJwtPayload;
    }
  }
}

export const requireAdminAuth = (req: Request, _res: Response, next: NextFunction): void => {
  let token = req.cookies?.[env.ADMIN_SESSION_COOKIE_NAME];

  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1].trim();
  }

  if (!token) {
    next(new UnauthorizedError('Admin authentication required. Please log in.'));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as Partial<AdminJwtPayload>;
    if (!decoded || typeof decoded.userId !== 'string' || !decoded.userId.trim()) {
      next(new AppError('INVALID_TOKEN', 'Your session has expired or is invalid. Please log in again.', 401));
      return;
    }
    req.adminUser = decoded as AdminJwtPayload;
    next();
  } catch {
    next(new AppError('INVALID_TOKEN', 'Your session has expired or is invalid. Please log in again.', 401));
  }
};

/**
 * Media-only admin auth middleware accepting a short-lived resource-scoped HMAC
 * ticket (`?ticket=...`) in addition to cookie/Bearer auth so `<iframe>`, `<video>`,
 * and download links work without putting a long-lived admin JWT in query params.
 */
export const requireAdminMediaAccess = (req: Request, res: Response, next: NextFunction): void => {
  const ticket = typeof req.query?.ticket === 'string' ? req.query.ticket.trim() : '';
  if (ticket) {
    const type = String(req.params?.type || '');
    const id = String(req.params?.id || '');
    if (!verifyAdminMediaTicket(ticket, type, id)) {
      next(new AppError('INVALID_TOKEN', 'Your media preview ticket has expired or is invalid.', 401));
      return;
    }
    next();
    return;
  }

  requireAdminAuth(req, res, next);
};
