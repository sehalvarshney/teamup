import { Router } from 'express';
import {
  createSkill,
  deleteSkill,
  listSkills,
  skillBodySchema,
  updateSkill
} from '../controllers/skill.controller.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.get('/', optionalAuth, listSkills);
router.post('/', authenticate, requireRole('ADMIN'), validate({ body: skillBodySchema }), createSkill);
router.put('/:id', authenticate, requireRole('ADMIN'), validate({ body: skillBodySchema.partial() }), updateSkill);
router.delete('/:id', authenticate, requireRole('ADMIN'), deleteSkill);

export default router;
