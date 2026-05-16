import { Request, Response, NextFunction } from 'express';
import { attendanceService } from '../services/attendance.service';
import { success } from '../utils/response';
import path from 'path';
import { env } from '../config/env';

export const attendanceController = {
  checkIn: async (req: Request, res: Response, next: NextFunction) => {
    try {
      let selfieUrl = req.body.selfieUrl;
      if (req.file) {
        selfieUrl = `${env.storageBaseUrl}/${path.basename(req.file.path)}`;
      }
      if (!selfieUrl) {
        return success(res, null, 'Selfie is required', 400);
      }
      const payload = {
        selfieUrl,
        latitude: parseFloat(req.body.latitude),
        longitude: parseFloat(req.body.longitude),
        accuracy: parseFloat(req.body.accuracy),
        capturedAt: req.body.capturedAt || new Date().toISOString(),
        gpsEnabled: req.body.gpsEnabled === 'true' || req.body.gpsEnabled === true,
        deviceId: req.body.deviceId,
      };
      const data = await attendanceService.checkIn(req.user!.id, payload);
      success(res, data, 'Check-in successful', 201);
    } catch (e) {
      next(e);
    }
  },

  checkOut: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payload = {
        latitude: parseFloat(req.body.latitude),
        longitude: parseFloat(req.body.longitude),
        accuracy: parseFloat(req.body.accuracy),
        gpsEnabled: req.body.gpsEnabled === 'true' || req.body.gpsEnabled === true,
      };
      const data = await attendanceService.checkOut(req.user!.id, payload);
      success(res, data, 'Check-out successful', 201);
    } catch (e) {
      next(e);
    }
  },

  // ─── Hourly selfie submission (while checked in) ──────────────────────────
  submitHourlySelfie: async (req: Request, res: Response, next: NextFunction) => {
    try {
      let selfieUrl = req.body.selfieUrl;
      if (req.file) {
        selfieUrl = `${env.storageBaseUrl}/${path.basename(req.file.path)}`;
      }
      if (!selfieUrl) {
        return success(res, null, 'Selfie is required', 400);
      }
      const payload = {
        selfieUrl,
        latitude: req.body.latitude ? parseFloat(req.body.latitude) : undefined,
        longitude: req.body.longitude ? parseFloat(req.body.longitude) : undefined,
        accuracy: req.body.accuracy ? parseFloat(req.body.accuracy) : undefined,
        gpsEnabled: req.body.gpsEnabled === 'true' || req.body.gpsEnabled === true,
        capturedAt: req.body.capturedAt || new Date().toISOString(),
      };
      const data = await attendanceService.submitHourlySelfie(req.user!.id, payload);
      success(res, data, 'Hourly selfie submitted');
    } catch (e) {
      next(e);
    }
  },

  logLocation: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await attendanceService.logLocation(req.user!.id, {
        latitude: parseFloat(req.body.latitude),
        longitude: parseFloat(req.body.longitude),
        accuracy: req.body.accuracy ? parseFloat(req.body.accuracy) : undefined,
        gpsEnabled: req.body.gpsEnabled === 'true' || req.body.gpsEnabled === true,
      });
      success(res, data, 'Location logged');
    } catch (e) {
      next(e);
    }
  },

  myAttendance: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = req.query.date as string | undefined;
      const data = await attendanceService.getMyAttendance(req.user!.id, date);
      success(res, data);
    } catch (e) {
      next(e);
    }
  },
};