import mongoose from 'mongoose';
import { Block } from '../models/Block.js';
import { Event } from '../models/Event.js';
import { Invite } from '../models/Invite.js';
import { JoinRequest } from '../models/JoinRequest.js';
import { Match } from '../models/Match.js';
import { Team } from '../models/Team.js';
import { emitToUser } from '../realtime/ioRegistry.js';
import { AppError } from '../utils/AppError.js';
import { invalidateEventDecks } from './deckCache.js';

function removeOneRole(rolesList = [], roleToRemove) {
  const idx = rolesList.indexOf(roleToRemove);
  if (idx === -1) return rolesList;
  const copy = [...rolesList];
  copy.splice(idx, 1);
  return copy;
}

function notifyTeamMembers(team, eventName, payload) {
  for (const member of team.members || []) {
    emitToUser(member.userId?._id || member.userId, eventName, payload);
  }
}

export async function addMemberAtomically({ teamId, eventId, userId, role }) {
  // Pre-check if user is already in an active team for this event
  const alreadyInTeam = await Team.findOne({
    eventId,
    'members.userId': userId,
    status: { $in: ['FORMING', 'FULL', 'LOCKED'] }
  }).lean();

  if (alreadyInTeam) {
    throw new AppError(409, 'ALREADY_IN_TEAM', 'You are already part of a team for this event');
  }

  let updatedTeam;
  try {
    updatedTeam = await Team.findOneAndUpdate(
      {
        _id: teamId,
        eventId,
        status: 'FORMING',
        'members.userId': { $ne: userId },
        $expr: { $lt: [{ $size: '$members' }, '$maxSize'] }
      },
      {
        $push: {
          members: {
            userId,
            role,
            joinedAt: new Date()
          }
        }
      },
      { new: true }
    );
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(409, 'ALREADY_IN_TEAM', 'You are already part of a team for this event');
    }
    throw err;
  }

  if (!updatedTeam) {
    const currentTeam = await Team.findById(teamId).lean();
    if (!currentTeam) {
      throw new AppError(404, 'TEAM_NOT_FOUND', 'Team not found');
    }
    if (currentTeam.members.some((m) => String(m.userId) === String(userId))) {
      throw new AppError(409, 'ALREADY_IN_TEAM', 'User is already a member of this team');
    }
    if (
      currentTeam.status === 'FULL' ||
      currentTeam.status === 'LOCKED' ||
      currentTeam.members.length >= currentTeam.maxSize
    ) {
      throw new AppError(409, 'TEAM_FULL', 'This team has already reached its maximum capacity');
    }
    throw new AppError(409, 'TEAM_UNAVAILABLE', 'Team is no longer accepting new members');
  }

  // Update openRoles and FULL status if capacity reached
  const nextOpenRoles = removeOneRole(updatedTeam.openRoles || [], role);
  const nextStatus = updatedTeam.members.length >= updatedTeam.maxSize ? 'FULL' : 'FORMING';

  updatedTeam.openRoles = nextOpenRoles;
  updatedTeam.status = nextStatus;
  await updatedTeam.save();

  if (nextStatus === 'FULL') {
    invalidateEventDecks(eventId);
  }

  return updatedTeam;
}

export async function createTeam({ eventId, captainId, name, description, maxSize, captainRole, openRoles }) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event ID');
  }

  const event = await Event.findById(eventId).lean();
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Hackathon event not found');
  }

  const isParticipant = (event.participants || []).some((p) => String(p.user) === String(captainId));
  if (!isParticipant) {
    throw new AppError(403, 'NOT_PARTICIPATING', 'Join this hackathon before creating a team');
  }

  const effectiveMaxSize = maxSize ?? event.maxTeamSize;
  if (effectiveMaxSize < Math.max(2, event.minTeamSize) || effectiveMaxSize > event.maxTeamSize) {
    throw new AppError(
      400,
      'INVALID_TEAM_SIZE',
      `Team size must be between ${Math.max(2, event.minTeamSize)} and ${event.maxTeamSize} for this event`
    );
  }

  const existingTeam = await Team.findOne({
    eventId,
    'members.userId': captainId,
    status: { $in: ['FORMING', 'FULL', 'LOCKED'] }
  }).lean();

  if (existingTeam) {
    throw new AppError(409, 'ALREADY_IN_TEAM', 'You are already in a team for this event');
  }

  try {
    const team = await Team.create({
      eventId,
      name,
      description: description || '',
      captainId,
      members: [{ userId: captainId, role: captainRole, joinedAt: new Date() }],
      maxSize: effectiveMaxSize,
      openRoles: openRoles || [],
      status: 'FORMING'
    });
    return team;
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(409, 'ALREADY_IN_TEAM', 'You are already in a team for this event');
    }
    throw err;
  }
}

export async function inviteMatchedUser({ teamId, inviterId, inviteeId, role, message }) {
  if (!mongoose.Types.ObjectId.isValid(teamId) || !mongoose.Types.ObjectId.isValid(inviteeId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid team or user ID');
  }

  if (String(inviterId) === String(inviteeId)) {
    throw new AppError(400, 'SELF_INVITE', 'You cannot invite yourself');
  }

  const team = await Team.findById(teamId);
  if (!team) {
    throw new AppError(404, 'TEAM_NOT_FOUND', 'Team not found');
  }

  if (String(team.captainId) !== String(inviterId)) {
    throw new AppError(403, 'CAPTAIN_ONLY', 'Only the team captain can send invitations');
  }

  if (team.status !== 'FORMING' || team.members.length >= team.maxSize) {
    throw new AppError(409, 'TEAM_FULL', 'Team is already full or locked');
  }

  const [event, matchExists, blockExists, inviteeInTeam] = await Promise.all([
    Event.findById(team.eventId).lean(),
    Match.exists({
      eventId: team.eventId,
      users: { $all: [inviterId, inviteeId] },
      status: 'ACTIVE'
    }),
    Block.exists({
      $or: [
        { blockerId: inviterId, blockedId: inviteeId },
        { blockerId: inviteeId, blockedId: inviterId }
      ]
    }),
    Team.exists({
      eventId: team.eventId,
      'members.userId': inviteeId,
      status: { $in: ['FORMING', 'FULL', 'LOCKED'] }
    })
  ]);

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Hackathon event not found');
  }
  const inviteeInEvent = (event.participants || []).some((p) => String(p.user) === String(inviteeId));
  if (!inviteeInEvent) {
    throw new AppError(400, 'NOT_PARTICIPATING', 'Invitee is not participating in this event');
  }
  if (blockExists) {
    throw new AppError(403, 'USER_BLOCKED', 'Cannot invite a blocked user');
  }
  if (!matchExists) {
    throw new AppError(403, 'NOT_MATCHED', 'You can only invite users you have matched with in this event');
  }
  if (inviteeInTeam) {
    throw new AppError(409, 'INVITEE_IN_TEAM', 'This builder is already on a team for this event');
  }

  let invite;
  try {
    invite = await Invite.create({
      teamId: team._id,
      eventId: team.eventId,
      inviterId,
      inviteeId,
      role,
      message: message || '',
      status: 'PENDING'
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(409, 'INVITE_ALREADY_PENDING', 'An invitation is already pending for this builder');
    }
    throw err;
  }

  emitToUser(inviteeId, 'team:invite', {
    inviteId: invite._id,
    teamId: team._id,
    teamName: team.name,
    eventId: team.eventId,
    role
  });
  emitToUser(inviteeId, 'notify', {
    type: 'TEAM_INVITE',
    title: 'New Team Invitation',
    body: `You were invited to join "${team.name}" as ${role}`,
    teamId: team._id
  });

  return invite;
}

export async function respondToInvite({ inviteId, userId, action }) {
  if (!mongoose.Types.ObjectId.isValid(inviteId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid invite ID');
  }

  const invite = await Invite.findById(inviteId);
  if (!invite) {
    throw new AppError(404, 'INVITE_NOT_FOUND', 'Invitation not found');
  }

  if (String(invite.inviteeId) !== String(userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the invited user can respond to this invitation');
  }

  if (invite.status !== 'PENDING') {
    throw new AppError(409, 'INVITE_ALREADY_HANDLED', `This invitation is already ${invite.status.toLowerCase()}`);
  }

  if (action === 'DECLINE') {
    invite.status = 'DECLINED';
    invite.respondedAt = new Date();
    await invite.save();

    emitToUser(invite.inviterId, 'team:updated', {
      teamId: invite.teamId,
      action: 'INVITE_DECLINED',
      userId
    });

    return { invite, team: null };
  }

  // ACCEPT flow using atomic capacity enforcement
  try {
    const updatedTeam = await addMemberAtomically({
      teamId: invite.teamId,
      eventId: invite.eventId,
      userId,
      role: invite.role
    });

    invite.status = 'ACCEPTED';
    invite.respondedAt = new Date();
    await invite.save();

    // Cancel any other pending invites for this user in the same event
    await Invite.updateMany(
      {
        _id: { $ne: invite._id },
        eventId: invite.eventId,
        inviteeId: userId,
        status: 'PENDING'
      },
      { $set: { status: 'CANCELLED', respondedAt: new Date() } }
    );

    notifyTeamMembers(updatedTeam, 'team:updated', {
      teamId: updatedTeam._id,
      action: 'MEMBER_JOINED',
      userId
    });

    return { invite, team: updatedTeam };
  } catch (err) {
    if (err.code === 'TEAM_FULL') {
      invite.status = 'EXPIRED';
      invite.respondedAt = new Date();
      await invite.save();
    }
    throw err;
  }
}

export async function createJoinRequest({ teamId, requesterId, role, message }) {
  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid team ID');
  }

  const team = await Team.findById(teamId).lean();
  if (!team) {
    throw new AppError(404, 'TEAM_NOT_FOUND', 'Team not found');
  }
  if (team.status !== 'FORMING' || team.members.length >= team.maxSize) {
    throw new AppError(409, 'TEAM_FULL', 'Team is not accepting join requests');
  }

  const memberIds = (team.members || []).map((m) => m.userId);
  const [event, blockExists, alreadyInTeam] = await Promise.all([
    Event.findById(team.eventId).select('participants.user').lean(),
    Block.exists({
      $or: [
        { blockerId: requesterId, blockedId: { $in: memberIds } },
        { blockerId: { $in: memberIds }, blockedId: requesterId }
      ]
    }),
    Team.exists({
      eventId: team.eventId,
      'members.userId': requesterId,
      status: { $in: ['FORMING', 'FULL', 'LOCKED'] }
    })
  ]);

  const inEvent = (event?.participants || []).some((p) => String(p.user) === String(requesterId));
  if (!inEvent) {
    throw new AppError(403, 'NOT_PARTICIPATING', 'Join this hackathon before requesting to join a team');
  }
  if (blockExists) {
    throw new AppError(403, 'USER_BLOCKED', 'Cannot request to join this team');
  }
  if (alreadyInTeam) {
    throw new AppError(409, 'ALREADY_IN_TEAM', 'You are already in a team for this event');
  }

  try {
    const reqDoc = await JoinRequest.create({
      teamId,
      eventId: team.eventId,
      requesterId,
      role,
      message: message || '',
      status: 'PENDING'
    });
    emitToUser(team.captainId, 'notify', {
      type: 'JOIN_REQUEST',
      title: 'New Team Join Request',
      body: `Someone requested to join "${team.name}" as ${role}`,
      teamId
    });
    return reqDoc;
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(409, 'REQUEST_EXISTS', 'You already have a pending join request for this team');
    }
    throw err;
  }
}

export async function respondToJoinRequest({ requestId, captainId, action }) {
  if (!mongoose.Types.ObjectId.isValid(requestId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid join request ID');
  }

  const joinReq = await JoinRequest.findById(requestId);
  if (!joinReq) {
    throw new AppError(404, 'REQUEST_NOT_FOUND', 'Join request not found');
  }

  const team = await Team.findById(joinReq.teamId);
  if (!team) {
    throw new AppError(404, 'TEAM_NOT_FOUND', 'Team not found');
  }
  if (String(team.captainId) !== String(captainId)) {
    throw new AppError(403, 'CAPTAIN_ONLY', 'Only the team captain can handle join requests');
  }
  if (joinReq.status !== 'PENDING') {
    throw new AppError(409, 'REQUEST_ALREADY_HANDLED', 'This request has already been handled');
  }

  if (action === 'REJECT') {
    joinReq.status = 'REJECTED';
    joinReq.respondedAt = new Date();
    await joinReq.save();
    return { joinRequest: joinReq, team };
  }

  const updatedTeam = await addMemberAtomically({
    teamId: team._id,
    eventId: team.eventId,
    userId: joinReq.requesterId,
    role: joinReq.role
  });

  joinReq.status = 'APPROVED';
  joinReq.respondedAt = new Date();
  await joinReq.save();

  notifyTeamMembers(updatedTeam, 'team:updated', {
    teamId: updatedTeam._id,
    action: 'MEMBER_JOINED',
    userId: joinReq.requesterId
  });

  return { joinRequest: joinReq, team: updatedTeam };
}

export async function leaveTeam({ teamId, userId }) {
  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid team ID');
  }

  const team = await Team.findById(teamId);
  if (!team) {
    throw new AppError(404, 'TEAM_NOT_FOUND', 'Team not found');
  }

  const memberIndex = team.members.findIndex((m) => String(m.userId) === String(userId));
  if (memberIndex === -1) {
    throw new AppError(403, 'NOT_A_MEMBER', 'You are not a member of this team');
  }

  const removedMember = team.members[memberIndex];
  team.members.splice(memberIndex, 1);

  if (team.members.length === 0) {
    team.status = 'DISBANDED';
    await team.save();
    await Invite.updateMany(
      { teamId: team._id, status: 'PENDING' },
      { $set: { status: 'CANCELLED', respondedAt: new Date() } }
    );
    invalidateEventDecks(team.eventId);
    return team;
  }

  // Auto-transfer captaincy if captain leaves
  if (String(team.captainId) === String(userId)) {
    const sorted = [...team.members].sort(
      (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
    );
    team.captainId = sorted[0].userId;
  }

  if (team.status === 'FULL' && team.members.length < team.maxSize) {
    team.status = 'FORMING';
  }
  if (!team.openRoles.includes(removedMember.role)) {
    team.openRoles.push(removedMember.role);
  }

  await team.save();
  invalidateEventDecks(team.eventId);

  notifyTeamMembers(team, 'team:updated', {
    teamId: team._id,
    action: 'MEMBER_LEFT',
    userId
  });

  return team;
}

export async function transferCaptaincy({ teamId, currentCaptainId, newCaptainId }) {
  if (!mongoose.Types.ObjectId.isValid(teamId) || !mongoose.Types.ObjectId.isValid(newCaptainId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid team or user ID');
  }

  const team = await Team.findById(teamId);
  if (!team) {
    throw new AppError(404, 'TEAM_NOT_FOUND', 'Team not found');
  }

  if (String(team.captainId) !== String(currentCaptainId)) {
    throw new AppError(403, 'CAPTAIN_ONLY', 'Only the current captain can transfer leadership');
  }

  const isMember = team.members.some((m) => String(m.userId) === String(newCaptainId));
  if (!isMember) {
    throw new AppError(400, 'NOT_A_MEMBER', 'New captain must be a current team member');
  }

  team.captainId = newCaptainId;
  await team.save();

  notifyTeamMembers(team, 'team:updated', {
    teamId: team._id,
    action: 'CAPTAIN_TRANSFERRED',
    newCaptainId
  });

  return team;
}
