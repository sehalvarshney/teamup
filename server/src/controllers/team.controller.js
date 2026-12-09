import mongoose from 'mongoose';
import { z } from 'zod';
import { Block } from '../models/Block.js';
import { Event } from '../models/Event.js';
import { Invite } from '../models/Invite.js';
import { JoinRequest } from '../models/JoinRequest.js';
import { Team } from '../models/Team.js';
import {
  createJoinRequest,
  createTeam,
  inviteMatchedUser,
  leaveTeam,
  respondToInvite,
  respondToJoinRequest,
  transferCaptaincy
} from '../services/team.service.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { BUILDER_ROLES } from '../utils/constants.js';

export const createTeamSchema = z.object({
  eventId: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().default(''),
  maxSize: z.coerce.number().int().min(2).max(10).optional(),
  captainRole: z.enum(BUILDER_ROLES),
  openRoles: z.array(z.enum(BUILDER_ROLES)).max(8).optional().default([])
});

export const inviteSchema = z.object({
  inviteeId: z.string().min(1),
  role: z.enum(BUILDER_ROLES),
  message: z.string().trim().max(300).optional().default('')
});

export const respondInviteSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE'])
});

export const joinRequestSchema = z.object({
  role: z.enum(BUILDER_ROLES),
  message: z.string().trim().max(300).optional().default('')
});

export const respondJoinRequestSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT'])
});

export const transferCaptainSchema = z.object({
  newCaptainId: z.string().min(1)
});

async function populateTeam(teamId) {
  return Team.findById(teamId)
    .populate('eventId', 'name slug minTeamSize maxTeamSize startDate endDate')
    .populate('captainId', 'name username avatarUrl roles')
    .populate('members.userId', 'name username avatarUrl headline roles college city')
    .lean();
}

export const listMyTeamsAndInvites = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { eventId } = req.query;

  const teamFilter = {
    'members.userId': userId,
    status: { $in: ['FORMING', 'FULL', 'LOCKED'] }
  };
  if (eventId && mongoose.Types.ObjectId.isValid(eventId)) {
    teamFilter.eventId = eventId;
  }

  const [myTeams, incomingInvites, eventTeams] = await Promise.all([
    Team.find(teamFilter)
      .populate('eventId', 'name slug minTeamSize maxTeamSize')
      .populate('captainId', 'name username avatarUrl')
      .populate('members.userId', 'name username avatarUrl headline roles')
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean(),
    Invite.find({ inviteeId: userId, status: 'PENDING' })
      .populate('teamId', 'name maxSize members openRoles status')
      .populate('eventId', 'name slug')
      .populate('inviterId', 'name username avatarUrl')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    eventId && mongoose.Types.ObjectId.isValid(eventId)
      ? Team.find({ eventId, status: 'FORMING' })
          .populate('captainId', 'name username avatarUrl')
          .populate('members.userId', 'name username avatarUrl roles')
          .sort({ createdAt: -1 })
          .limit(50)
          .lean()
      : Promise.resolve([])
  ]);

  return sendSuccess(res, { myTeams, incomingInvites, eventTeams }, 'Teams and invites fetched');
});

export const createTeamHandler = asyncHandler(async (req, res) => {
  const team = await createTeam({
    ...req.body,
    captainId: req.user._id
  });
  const populated = await populateTeam(team._id);
  return sendSuccess(res, { team: populated }, 'Team created successfully', 201);
});

export const getTeamDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid team ID');
  }

  const team = await populateTeam(id);
  if (!team) {
    throw new AppError(404, 'TEAM_NOT_FOUND', 'Team not found');
  }

  const viewerId = String(req.user._id);
  const memberIds = (team.members || []).map((m) => String(m.userId?._id || m.userId));
  const isMember = memberIds.includes(viewerId);
  const isAdmin = req.user.role === 'ADMIN';

  if (!isMember && !isAdmin) {
    const eventId = team.eventId?._id || team.eventId;
    const [isParticipant, blocked] = await Promise.all([
      Event.exists({ _id: eventId, 'participants.user': req.user._id }),
      Block.exists({
        $or: [
          { blockerId: req.user._id, blockedId: { $in: memberIds } },
          { blockerId: { $in: memberIds }, blockedId: req.user._id }
        ]
      })
    ]);

    if (!isParticipant || blocked) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view this team');
    }
  }

  const isCaptain = String(team.captainId?._id || team.captainId) === viewerId;
  let pendingInvites = [];
  let pendingJoinRequests = [];

  if (isCaptain) {
    [pendingInvites, pendingJoinRequests] = await Promise.all([
      Invite.find({ teamId: team._id, status: 'PENDING' })
        .populate('inviteeId', 'name username avatarUrl roles')
        .lean(),
      JoinRequest.find({ teamId: team._id, status: 'PENDING' })
        .populate('requesterId', 'name username avatarUrl roles')
        .lean()
    ]);
  }

  return sendSuccess(
    res,
    { team, pendingInvites, pendingJoinRequests },
    'Team details fetched'
  );
});

export const inviteToTeam = asyncHandler(async (req, res) => {
  const invite = await inviteMatchedUser({
    teamId: req.params.id,
    inviterId: req.user._id,
    inviteeId: req.body.inviteeId,
    role: req.body.role,
    message: req.body.message
  });
  return sendSuccess(res, { invite }, 'Invitation sent', 201);
});

export const respondToInviteHandler = asyncHandler(async (req, res) => {
  const { invite, team } = await respondToInvite({
    inviteId: req.params.id,
    userId: req.user._id,
    action: req.body.action
  });
  const populated = team ? await populateTeam(team._id) : null;
  return sendSuccess(
    res,
    { invite, team: populated },
    req.body.action === 'ACCEPT' ? 'Joined team successfully' : 'Invitation declined'
  );
});

export const createJoinRequestHandler = asyncHandler(async (req, res) => {
  const joinRequest = await createJoinRequest({
    teamId: req.params.id,
    requesterId: req.user._id,
    role: req.body.role,
    message: req.body.message
  });
  return sendSuccess(res, { joinRequest }, 'Join request submitted', 201);
});

export const respondToJoinRequestHandler = asyncHandler(async (req, res) => {
  const { joinRequest, team } = await respondToJoinRequest({
    requestId: req.params.id,
    captainId: req.user._id,
    action: req.body.action
  });
  const populated = team ? await populateTeam(team._id) : null;
  return sendSuccess(res, { joinRequest, team: populated }, 'Join request updated');
});

export const leaveTeamHandler = asyncHandler(async (req, res) => {
  const team = await leaveTeam({
    teamId: req.params.id,
    userId: req.user._id
  });
  return sendSuccess(res, { team }, 'Left team successfully');
});

export const transferCaptainHandler = asyncHandler(async (req, res) => {
  const team = await transferCaptaincy({
    teamId: req.params.id,
    currentCaptainId: req.user._id,
    newCaptainId: req.body.newCaptainId
  });
  const populated = await populateTeam(team._id);
  return sendSuccess(res, { team: populated }, 'Captaincy transferred successfully');
});
