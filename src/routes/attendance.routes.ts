import { Router } from 'express';
import { attendanceController } from '../controllers/attendance.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { uploadSelfie } from '../middlewares/upload.middleware';

const router = Router();

router.post('/check-in',       authMiddleware, uploadSelfie.single('selfie'), attendanceController.checkIn);
router.post('/check-out',      authMiddleware, attendanceController.checkOut);
router.post('/hourly-selfie',  authMiddleware, uploadSelfie.single('selfie'), attendanceController.submitHourlySelfie);
router.post('/location',       authMiddleware, attendanceController.logLocation);
router.get('/my',              authMiddleware, attendanceController.myAttendance);

export default router;