import { Router } from 'express';
import { adminController } from '../controllers/admin.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';

const router = Router();
const adminOnly = [authMiddleware, requireRole('admin', 'owner')];

// ─── Employee CRUD ────────────────────────────────────────────────────────────
router.get('/employees', ...adminOnly, adminController.listEmployees);
router.get('/employees/:id', ...adminOnly, adminController.getEmployee);
router.post('/employees', ...adminOnly, adminController.createEmployee);
router.put('/employees/:id', ...adminOnly, adminController.updateEmployee);
router.delete('/employees/:id', ...adminOnly, adminController.deleteEmployee);
router.post('/employees/:id/reset-password', ...adminOnly, adminController.resetPassword);
router.post('/employees/:id/assign-shift', ...adminOnly, adminController.assignShiftToEmployee);

// ─── Attendance & Reports ─────────────────────────────────────────────────────
router.get('/attendance-summary', ...adminOnly, adminController.attendanceSummary);
router.get('/daily-report', ...adminOnly, adminController.dailyReport);
router.get('/export-csv', ...adminOnly, adminController.exportCsv);

// ─── Live Tracking & Selfie Feed ──────────────────────────────────────────────
router.get('/location-map', ...adminOnly, adminController.locationMap);
router.get('/selfie-feed', ...adminOnly, adminController.selfieFeed);

// ─── Alerts ───────────────────────────────────────────────────────────────────
router.get('/alerts', ...adminOnly, adminController.listAlerts);
router.put('/alerts/read-all', ...adminOnly, adminController.markAllAlertsRead);
router.put('/alerts/:alertId/read', ...adminOnly, adminController.markAlertRead);

// ─── Settings ─────────────────────────────────────────────────────────────────
router.get('/settings', ...adminOnly, adminController.getSettings);
router.put('/settings', ...adminOnly, adminController.updateSettings);

// ─── Shifts ───────────────────────────────────────────────────────────────────
router.get('/shifts', ...adminOnly, adminController.listShifts);
router.post('/shifts', ...adminOnly, adminController.createShift);
router.put('/shifts/:id', ...adminOnly, adminController.updateShift);
router.delete('/shifts/:id', ...adminOnly, adminController.deleteShift);

export default router;
