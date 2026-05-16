import { Router } from 'express';
import { leaveController } from '../controllers/leave.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';

const router = Router();

router.use(authMiddleware);

router.post('/apply',           leaveController.applyLeave);
router.get('/my',               leaveController.getMyLeaves);
router.get('/my/summary',       leaveController.getMyLeaveSummary);
router.patch('/:id/cancel',     leaveController.cancelLeave);
router.get('/holidays',         leaveController.getHolidays);

router.get('/',                 requireRole('admin', 'owner'), leaveController.getAllLeaves);
router.patch('/:id/review',     requireRole('admin', 'owner'), leaveController.reviewLeave);
router.post('/holidays',        requireRole('admin', 'owner'), leaveController.createHoliday);
router.put('/holidays/:id',     requireRole('admin', 'owner'), leaveController.updateHoliday);
router.delete('/holidays/:id',  requireRole('admin', 'owner'), leaveController.deleteHoliday);

export default router;