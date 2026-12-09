import { Router } from 'express';
import { getMyProfile, getPublicProfile, updateMyProfile } from '../controllers/profile.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/profile.validator.js';

const router = Router();

router.get('/profile/me', authenticate, getMyProfile);
router.put('/profile/me', authenticate, validate({ body: updateProfileSchema }), updateMyProfile);
router.get('/users/:id', authenticate, getPublicProfile);

export default router;
