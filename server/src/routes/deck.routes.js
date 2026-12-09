import { Router } from 'express';
import { z } from 'zod';
import { fetchDeck } from '../controllers/swipe.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const deckQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10)
});

const router = Router();

router.get('/:id/deck', authenticate, validate({ query: deckQuerySchema }), fetchDeck);

export default router;
