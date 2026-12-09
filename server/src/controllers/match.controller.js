import mongoose from 'mongoose';
import { Block } from '../models/Block.js';
import { Match } from '../models/Match.js';
import { Message } from '../models/Message.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sanitizeUser } from '../utils/privacy.js';

export const listMyMatches = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { eventId } = req.query;

  const blocks = await Block.find({
    $or: [{ blockerId: userId }, { blockedId: userId }]
  })
    .select('blockerId blockedId')
    .lean();

  const blockedIds = new Set();
  for (const b of blocks) {
    if (String(b.blockerId) !== String(userId)) blockedIds.add(String(b.blockerId));
    if (String(b.blockedId) !== String(userId)) blockedIds.add(String(b.blockedId));
  }

  const query = {
    users: userId,
    status: 'ACTIVE'
  };
  if (eventId && mongoose.Types.ObjectId.isValid(eventId)) {
    query.eventId = eventId;
  }

  const matches = await Match.find(query)
    .populate(
      'users',
      'name username role avatarUrl headline skills roles requiredRoles interests availability experienceLevel college city githubUrl linkedinUrl portfolioUrl email buildingGoal isBanned'
    )
    .populate('eventId', 'name slug startDate endDate minTeamSize maxTeamSize')
    .sort({ lastMessageAt: -1, createdAt: -1 })
    .limit(100)
    .lean();

  const matchIds = matches.map((m) => m._id);

  // Unread counts per match for current user
  const unreadAgg = await Message.aggregate([
    {
      $match: {
        matchId: { $in: matchIds },
        senderId: { $ne: userId },
        'readBy.userId': { $ne: userId }
      }
    },
    {
      $group: {
        _id: '$matchId',
        count: { $sum: 1 }
      }
    }
  ]);

  const unreadMap = new Map(unreadAgg.map((r) => [String(r._id), r.count]));

  const visibleMatches = matches
    .map((m) => {
      const otherUser = (m.users || []).find((u) => String(u._id) !== String(userId));
      if (!otherUser || otherUser.isBanned || blockedIds.has(String(otherUser._id))) {
        return null;
      }
      return {
        _id: m._id,
        event: m.eventId,
        compatibilityScore: m.compatibilityScore,
        compatibilityBreakdown: m.compatibilityBreakdown,
        status: m.status,
        lastMessageAt: m.lastMessageAt,
        lastMessagePreview: m.lastMessagePreview,
        unreadCount: unreadMap.get(String(m._id)) || 0,
        createdAt: m.createdAt,
        otherUser: sanitizeUser(otherUser, { includeContactLinks: true })
      };
    })
    .filter(Boolean);

  return sendSuccess(res, { matches: visibleMatches }, 'Matches fetched');
});

export const getMatchById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid match ID');
  }

  const match = await Match.findById(id)
    .populate(
      'users',
      'name username role avatarUrl headline skills roles requiredRoles interests availability experienceLevel college city githubUrl linkedinUrl portfolioUrl email buildingGoal isBanned'
    )
    .populate('eventId', 'name slug startDate endDate minTeamSize maxTeamSize')
    .lean();

  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
  }

  const isMember = (match.users || []).some((u) => String(u._id) === String(req.user._id));
  if (!isMember) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this match');
  }

  if (match.status !== 'ACTIVE') {
    throw new AppError(403, 'MATCH_INACTIVE', 'This match is no longer active');
  }

  const otherUser = match.users.find((u) => String(u._id) !== String(req.user._id));
  if (!otherUser || otherUser.isBanned) {
    throw new AppError(403, 'MATCH_UNAVAILABLE', 'Matched user is unavailable');
  }

  const blocked = await Block.exists({
    $or: [
      { blockerId: req.user._id, blockedId: otherUser._id },
      { blockerId: otherUser._id, blockedId: req.user._id }
    ]
  });
  if (blocked) {
    throw new AppError(403, 'USER_BLOCKED', 'Chat and match details are closed due to a block');
  }

  return sendSuccess(
    res,
    {
      match: {
        _id: match._id,
        event: match.eventId,
        compatibilityScore: match.compatibilityScore,
        compatibilityBreakdown: match.compatibilityBreakdown,
        status: match.status,
        lastMessageAt: match.lastMessageAt,
        lastMessagePreview: match.lastMessagePreview,
        createdAt: match.createdAt,
        otherUser: sanitizeUser(otherUser, { includeContactLinks: true })
      }
    },
    'Match details fetched'
  );
});
