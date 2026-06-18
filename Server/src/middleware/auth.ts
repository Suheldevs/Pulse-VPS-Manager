import type { NextFunction, Request, Response } from 'express';
import { HttpError } from './errorHandler';
import { verifyToken, type TokenPayload } from '../modules/auth/service';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

/** Require a valid Bearer token; attaches the decoded user to req.user. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Authentication required');
  req.user = verifyToken(token);
  next();
}

/** Require the OWNER role (used for member-management style routes). */
export function requireOwner(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'OWNER') throw new HttpError(403, 'Owner role required');
  next();
}
