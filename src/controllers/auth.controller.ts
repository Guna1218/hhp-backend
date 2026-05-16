import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { success } from '../utils/response';

export const authController = {
  login: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await authService.login(req.body);
      success(res, data, 'Login successful');
    } catch (e) {
      next(e);
    }
  },

  refreshToken: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = req.body;
      const data = await authService.refreshToken(refreshToken);
      success(res, data, 'Token refreshed');
    } catch (e) {
      next(e);
    }
  },

  me: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await authService.me(req.user!.id);
      success(res, data, 'Profile loaded');
    } catch (e) {
      next(e);
    }
  },

  changePassword: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { oldPassword, newPassword } = req.body;
      const data = await authService.changePassword(req.user!.id, oldPassword, newPassword);
      success(res, data, 'Password changed');
    } catch (e) {
      next(e);
    }
  },
};
