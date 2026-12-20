import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError, UnauthorizedError } from '../utils/appError';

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
