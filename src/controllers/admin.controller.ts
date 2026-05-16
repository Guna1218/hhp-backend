import { Request, Response, NextFunction } from 'express';
import { adminService } from '../services/admin.service';
import { success } from '../utils/response';

export const adminController = {
  // ─── Employees ────────────────────────────────────────────────────────────
  listEmployees: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status, department, search } = req.query as Record<string, string>;
      const data = await adminService.getEmployees({ status, department, search });
      success(res, data, 'Employees loaded');
    } catch (e) {
      next(e);
    }
  },

  getEmployee: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminService.getEmployeeById(req.params.id);
      if (!data) return success(res, null, 'Employee not found', 404);
      success(res, data, 'Employee loaded');
    } catch (e) {
      next(e);
    }
  },

  createEmployee: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminService.createEmployee(req.body);
      success(res, data, 'Employee created', 201);
    } catch (e) {
      next(e);
    }
  },

  updateEmployee: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminService.updateEmployee(req.params.id, req.body);
      success(res, data, 'Employee updated');
    } catch (e) {
      next(e);
    }
  },

  deleteEmployee: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await adminService.deleteEmployee(req.params.id);
      success(res, null, 'Employee deactivated');
    } catch (e) {
      next(e);
    }
  },

  resetPassword: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { newPassword } = req.body;
      const data = await adminService.resetEmployeePassword(req.params.id, newPassword);
      success(res, data, 'Password reset');
    } catch (e) {
      next(e);
    }
  },

  assignShiftToEmployee: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { shiftId } = req.body;
      const data = await adminService.assignShift(req.params.id, shiftId);
      success(res, data, 'Shift assigned');
    } catch (e) {
      next(e);
    }
  },

  // ─── Attendance ───────────────────────────────────────────────────────────
  attendanceSummary: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = String(req.query.date || new Date().toISOString().slice(0, 10));
      const data = await adminService.getAttendanceSummary(date);
      success(res, data, 'Summary loaded');
    } catch (e) {
      next(e);
    }
  },

  dailyReport: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = String(req.query.date || new Date().toISOString().slice(0, 10));
      const data = await adminService.getDailyReport(date);
      success(res, data, 'Daily report loaded');
    } catch (e) {
      next(e);
    }
  },

  exportCsv: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const startDate = String(req.query.startDate || new Date().toISOString().slice(0, 10));
      const endDate = String(req.query.endDate || new Date().toISOString().slice(0, 10));
      const csv = await adminService.exportCsv(startDate, endDate);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=attendance-${startDate}-to-${endDate}.csv`);
      res.send(csv);
    } catch (e) {
      next(e);
    }
  },

  // ─── Live Location Map ────────────────────────────────────────────────────
  locationMap: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = req.query.date ? String(req.query.date) : undefined;
      const data = await adminService.getLiveLocationMap(date);
      success(res, data, 'Location map loaded');
    } catch (e) {
      next(e);
    }
  },

  // ─── Selfie Feed ──────────────────────────────────────────────────────────
  selfieFeed: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { date, userId, withinGeofence, page, limit } = req.query as Record<string, string>;
      const data = await adminService.getSelfieFeed({
        date,
        userId,
        withinGeofence: withinGeofence !== undefined ? withinGeofence === 'true' : undefined,
        page: page ? parseInt(page) : 1,
        limit: limit ? parseInt(limit) : 20,
      });
      success(res, data, 'Selfie feed loaded');
    } catch (e) {
      next(e);
    }
  },

  // ─── Alerts ───────────────────────────────────────────────────────────────
  listAlerts: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const unreadOnly = req.query.unreadOnly === 'true';
      const data = await adminService.getAlerts(req.user!.id, unreadOnly);
      success(res, data, 'Alerts loaded');
    } catch (e) {
      next(e);
    }
  },

  markAlertRead: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await adminService.markAlertRead(req.params.alertId, req.user!.id);
      success(res, null, 'Alert marked as read');
    } catch (e) {
      next(e);
    }
  },

  markAllAlertsRead: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await adminService.markAllAlertsRead(req.user!.id);
      success(res, null, 'All alerts marked as read');
    } catch (e) {
      next(e);
    }
  },

  // ─── Settings ─────────────────────────────────────────────────────────────
  getSettings: async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminService.getSettings();
      success(res, data, 'Settings loaded');
    } catch (e) {
      next(e);
    }
  },

  updateSettings: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminService.updateSettings(req.user!.id, req.body);
      success(res, data, 'Settings updated');
    } catch (e) {
      next(e);
    }
  },

  // ─── Shifts ───────────────────────────────────────────────────────────────
  listShifts: async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminService.getShifts();
      success(res, data, 'Shifts loaded');
    } catch (e) {
      next(e);
    }
  },

  createShift: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminService.createShift(req.body);
      success(res, data, 'Shift created', 201);
    } catch (e) {
      next(e);
    }
  },

  updateShift: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminService.updateShift(req.params.id, req.body);
      success(res, data, 'Shift updated');
    } catch (e) {
      next(e);
    }
  },

  deleteShift: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await adminService.deleteShift(req.params.id);
      success(res, null, 'Shift deleted');
    } catch (e) {
      next(e);
    }
  },
};
