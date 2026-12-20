import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError, UnauthorizedError } from '../utils/appError';

export interface StudentJwtPayload {
  studentId: string;
  rollNo: string;
  name: string;
  email?: string;
}

export const STUDENT_SESSION_COOKIE_NAME = 'pc_student_session';
const VIDEO_TICKET_SCOPE = 'submission:video:read';
const VIDEO_TICKET_TTL_MS = 60_000;

interface VideoPlaybackTicketPayload {
  studentId: string;
  rollNo: string;
  name: string;
  scope: typeof VIDEO_TICKET_SCOPE;
  exp: number;
}

function signTicketPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', env.STUDENT_JWT_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function createVideoPlaybackTicket(student: StudentJwtPayload): string {
  const payload: VideoPlaybackTicketPayload = {
    studentId: student.studentId,
    rollNo: student.rollNo,
    name: student.name,
    scope: VIDEO_TICKET_SCOPE,
    exp: Date.now() + VIDEO_TICKET_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${encoded}.${signTicketPayload(encoded)}`;
}

export function verifyVideoPlaybackTicket(ticket: string): StudentJwtPayload | null {
  const parts = ticket.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signTicketPayload(encoded);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<VideoPlaybackTicketPayload>;
    if (
      parsed.scope !== VIDEO_TICKET_SCOPE ||
      typeof parsed.studentId !== 'string' ||
      typeof parsed.rollNo !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return {
      studentId: parsed.studentId,
      rollNo: parsed.rollNo,
      name: typeof parsed.name === 'string' ? parsed.name : '',
    };
  } catch {
    return null;
  }
}

declare global {
  namespace Express {
    interface Request {
      student?: StudentJwtPayload;
      /**
       * Legacy flat copy of `student.studentId`, set by `requireStudentAuth`.
       * Present on every route that runs that middleware and absent elsewhere —
       * which is why handlers behind it may read it as a string.
       */
      studentId: string;
    }
  }
}

export const requireStudentAuth = (req: Request, _res: Response, next: NextFunction): void => {
  let token = req.cookies?.[STUDENT_SESSION_COOKIE_NAME] || null;

  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1].trim();
  }

  if (!token) {
    next(new UnauthorizedError('Student authentication required. Please log in.'));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.STUDENT_JWT_SECRET) as Partial<StudentJwtPayload>;
    if (!decoded || typeof decoded.studentId !== 'string' || !decoded.studentId.trim()) {
      next(new AppError('INVALID_TOKEN', 'Your session has expired or is invalid. Please log in again.', 401));
      return;
    }
    req.student = decoded as StudentJwtPayload;
    req.studentId = decoded.studentId;
    next();
  } catch {
    next(new AppError('INVALID_TOKEN', 'Your session has expired or is invalid. Please log in again.', 401));
  }
};

/**
 * Video-only auth middleware accepting a short-lived playback ticket (`?ticket=...`)
 * in addition to standard cookie/Bearer auth so `<video src>` never needs a long-lived
 * JWT in query parameters. Tickets are rejected on all other student routes.
 */
export const requireStudentVideoAccess = (req: Request, res: Response, next: NextFunction): void => {
  const ticket = typeof req.query?.ticket === 'string' ? req.query.ticket.trim() : '';
  if (ticket) {
    const student = verifyVideoPlaybackTicket(ticket);
    if (!student) {
      next(new AppError('INVALID_TOKEN', 'Your video playback ticket has expired or is invalid.', 401));
      return;
    }
    req.student = student;
    req.studentId = student.studentId;
    next();
    return;
  }

  requireStudentAuth(req, res, next);
};
