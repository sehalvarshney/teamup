import { Router } from 'express';
import {
  createJoinRequestHandler,
  createTeamHandler,
  createTeamSchema,
  getTeamDetails,
  inviteSchema,
  inviteToTeam,
  joinRequestSchema,
  leaveTeamHandler,
  listMyTeamsAndInvites,
  respondInviteSchema,
  respondJoinRequestSchema,
  respondToInviteHandler,
  respondToJoinRequestHandler,
  transferCaptainHandler,
  transferCaptainSchema
} from '../controllers/team.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.get('/teams', authenticate, listMyTeamsAndInvites);
router.post('/teams', authenticate, validate({ body: createTeamSchema }), createTeamHandler);
router.get('/teams/:id', authenticate, getTeamDetails);
router.post('/teams/:id/invites', authenticate, validate({ body: inviteSchema }), inviteToTeam);
router.post('/invites/:id/respond', authenticate, validate({ body: respondInviteSchema }), respondToInviteHandler);
router.post('/teams/:id/join-requests', authenticate, validate({ body: joinRequestSchema }), createJoinRequestHandler);
router.post(
  '/join-requests/:id/respond',
  authenticate,
  validate({ body: respondJoinRequestSchema }),
  respondToJoinRequestHandler
);
router.post('/teams/:id/leave', authenticate, leaveTeamHandler);
router.post('/teams/:id/transfer-captain', authenticate, validate({ body: transferCaptainSchema }), transferCaptainHandler);

export default router;
