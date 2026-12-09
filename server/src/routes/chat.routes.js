import { Router } from 'express';
import {
  listMessages,
  markMessagesRead,
  postMessage,
  sendMessageSchema
} from '../controllers/chat.controller.js';
import { authenticate } from '../middleware/auth.js';
import { messageLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.get('/:id/messages', authenticate, listMessages);
router.post('/:id/messages', authenticate, messageLimiter, validate({ body: sendMessageSchema }), postMessage);
router.post('/:id/read', authenticate, markMessagesRead);

export default router;
