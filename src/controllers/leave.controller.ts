import { Request, Response, NextFunction } from 'express';
import { leaveService } from '../services/leave.service';

export const leaveController = {

  // ─── Employee endpoints ───────────────────────────────────────────────────

  applyLeave: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const leave = await leaveService.applyLeave(userId, req.body);
      res.status(201).json({ success: true, data: leave, message: 'Leave request submitted — pending approval' });
    } catch (e: any) {
      res.status(400).json({ success: false, message: e.message });
    }
  },

  getMyLeaves: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const year = req.query.year ? parseInt(req.query.year as string) : undefined;
      const leaves = await leaveService.getMyLeaves(userId, year);
      res.json({ success: true, data: leaves });
    } catch (e: any) {
      res.status(500).json({ success: false, message: e.message });
    }
  },

  getMyLeaveSummary: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const year = req.query.year ? parseInt(req.query.year as string) : undefined;
      const summary = await leaveService.getLeaveSummary(userId, year);
      res.json({ success: true, data: summary });
    } catch (e: any) {
      res.status(500).json({ success: false, message: e.message });
    }
  },

  cancelLeave: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const leave = await leaveService.cancelLeave(req.params.id, req.user!.id);
      res.json({ success: true, data: leave, message: 'Leave cancelled' });
    } catch (e: any) {
      res.status(400).json({ success: false, message: e.message });
    }
  },

  // ─── Admin endpoints ──────────────────────────────────────────────────────

  getAllLeaves: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status, userId, startDate, endDate } = req.query as Record<string, string>;
      const leaves = await leaveService.getAllLeaves({ status, userId, startDate, endDate });
      res.json({ success: true, data: leaves });
    } catch (e: any) {
      res.status(500).json({ success: false, message: e.message });
    }
  },

  reviewLeave: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { action, reviewNote } = req.body;
      if (!['approved', 'rejected'].includes(action)) {
        return res.status(400).json({ success: false, message: 'Action must be approved or rejected' });
      }
      const leave = await leaveService.reviewLeave(req.params.id, req.user!.id, action, reviewNote);
      res.json({ success: true, data: leave, message: `Leave ${action}` });
    } catch (e: any) {
      res.status(400).json({ success: false, message: e.message });
    }
  },

  // ─── Public Holidays ─────────────────────────────────────────────────────

  getHolidays: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : undefined;
      const holidays = await leaveService.getHolidays(year);
      res.json({ success: true, data: holidays });
    } catch (e: any) {
      res.status(500).json({ success: false, message: e.message });
    }
  },

  createHoliday: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const holiday = await leaveService.createHoliday(req.user!.id, req.body);
      res.status(201).json({ success: true, data: holiday });
    } catch (e: any) {
      res.status(400).json({ success: false, message: e.message });
    }
  },

  updateHoliday: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const holiday = await leaveService.updateHoliday(req.params.id, req.body);
      res.json({ success: true, data: holiday });
    } catch (e: any) {
      res.status(400).json({ success: false, message: e.message });
    }
  },

  deleteHoliday: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await leaveService.deleteHoliday(req.params.id);
      res.json({ success: true, message: 'Holiday deleted' });
    } catch (e: any) {
      res.status(400).json({ success: false, message: e.message });
    }
  },
};
