import { Router } from 'express';
import {
  acknowledgeWarnings,
  getMyProfile,
  getPublicProfile,
  updateMyProfile
} from '../controllers/profile.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/profile.validator.js';

const router = Router();

router.get('/profile/me', authenticate, getMyProfile);
router.put('/profile/me', authenticate, validate({ body: updateProfileSchema }), updateMyProfile);
router.post('/profile/me/warnings/acknowledge', authenticate, acknowledgeWarnings);
router.get('/users/:id', authenticate, getPublicProfile);

export default router;
