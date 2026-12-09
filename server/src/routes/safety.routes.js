import { Router } from 'express';
import {
  blockUser,
  createBlockSchema,
  createReportSchema,
  listBlocks,
  submitReport,
  unblockUser
} from '../controllers/safety.controller.js';
import { authenticate } from '../middleware/auth.js';
import { reportLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.post('/reports', authenticate, reportLimiter, validate({ body: createReportSchema }), submitReport);
router.post('/blocks', authenticate, validate({ body: createBlockSchema }), blockUser);
router.get('/blocks', authenticate, listBlocks);
router.delete('/blocks/:blockedId', authenticate, unblockUser);

export default router;
