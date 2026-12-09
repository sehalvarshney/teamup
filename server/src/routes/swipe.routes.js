import { Router } from 'express';
import {
  createSwipeSchema,
  swipeOnCandidate,
  swipeStatus,
  undoPass,
  undoSwipeSchema
} from '../controllers/swipe.controller.js';
import { authenticate } from '../middleware/auth.js';
import { swipeLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.post('/events/:id/swipes', authenticate, swipeLimiter, validate({ body: createSwipeSchema }), swipeOnCandidate);
router.post('/swipes/undo', authenticate, validate({ body: undoSwipeSchema }), undoPass);
router.get('/swipes/status', authenticate, swipeStatus);

export default router;
