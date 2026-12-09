import { Router } from 'express';
import { getMatchById, listMyMatches } from '../controllers/match.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, listMyMatches);
router.get('/:id', authenticate, getMatchById);

export default router;
