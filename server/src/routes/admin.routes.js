import { Router } from 'express';
import {
  approveOrganiser,
  approveOrganiserSchema,
  banOrUnbanUser,
  banUserSchema,
  getAdminStats,
  listAdminReports,
  listAdminUsers,
  reviewReport,
  reviewReportSchema
} from '../controllers/admin.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/stats', getAdminStats);
router.get('/users', listAdminUsers);
router.patch('/users/:id/ban', validate({ body: banUserSchema }), banOrUnbanUser);
router.patch('/organisers/:id/approve', validate({ body: approveOrganiserSchema }), approveOrganiser);
router.get('/reports', listAdminReports);
router.patch('/reports/:id', validate({ body: reviewReportSchema }), reviewReport);

export default router;
