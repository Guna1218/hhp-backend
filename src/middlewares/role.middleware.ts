import { Request, Response, NextFunction } from 'express';
import { error } from '../utils/response';

export const requireRole = (...roles: string[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      error(res, 'Unauthorized', 401, 'UNAUTHORIZED');
      return;
    }
    if (!roles.includes(req.user.role)) {
      error(res, 'You do not have permission to perform this action', 403, 'FORBIDDEN');
      return;
    }
    next();
  };
