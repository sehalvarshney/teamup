import { Router } from 'express';
import {
  createEvent,
  getEventById,
  joinEvent,
  leaveEvent,
  listEvents,
  updateEvent,
  updateEventRequirements
} from '../controllers/event.controller.js';
import { authenticate, optionalAuth, requireApprovedOrganiser } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createEventSchema, joinEventSchema, updateEventSchema } from '../validators/event.validator.js';

const router = Router();

router.get('/', optionalAuth, listEvents);
router.post('/', authenticate, requireApprovedOrganiser, validate({ body: createEventSchema }), createEvent);
router.get('/:id', optionalAuth, getEventById);
router.put('/:id', authenticate, requireApprovedOrganiser, validate({ body: updateEventSchema }), updateEvent);
router.post('/:id/join', authenticate, validate({ body: joinEventSchema }), joinEvent);
router.post('/:id/leave', authenticate, leaveEvent);
router.put('/:id/requirements', authenticate, validate({ body: joinEventSchema }), updateEventRequirements);

export default router;
