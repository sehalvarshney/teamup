import mongoose from 'mongoose';
import { z } from 'zod';
import { Block } from '../models/Block.js';
import { Invite } from '../models/Invite.js';
import { Match } from '../models/Match.js';
import { Report } from '../models/Report.js';
import { User } from '../models/User.js';
import { emitToUser } from '../realtime/ioRegistry.js';
import { invalidateUserDecks } from '../services/deckCache.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { REPORT_REASONS } from '../utils/constants.js';

export const createReportSchema = z.object({
  reportedUserId: z.string().min(1),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000).optional().default('')
});

export const createBlockSchema = z.object({
  blockedId: z.string().min(1),
  reason: z.string().trim().max(300).optional().default('')
});

export const submitReport = asyncHandler(async (req, res) => {
  const { reportedUserId, reason, details } = req.body;
  if (!mongoose.Types.ObjectId.isValid(reportedUserId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid user ID');
  }
  if (String(reportedUserId) === String(req.user._id)) {
    throw new AppError(400, 'SELF_REPORT', 'You cannot report yourself');
  }

  const target = await User.findById(reportedUserId).select('_id').lean();
  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Reported user not found');
  }

  const report = await Report.create({
    reporterId: req.user._id,
    reportedUserId,
    reason,
    details,
    status: 'OPEN'
  });

  return sendSuccess(res, { report }, 'Report submitted for moderation review', 201);
});

export const blockUser = asyncHandler(async (req, res) => {
  const { blockedId, reason } = req.body;
  if (!mongoose.Types.ObjectId.isValid(blockedId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid user ID');
  }
  if (String(blockedId) === String(req.user._id)) {
    throw new AppError(400, 'SELF_BLOCK', 'You cannot block yourself');
  }

  const target = await User.findById(blockedId).select('_id').lean();
  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  let block;
  try {
    block = await Block.create({
      blockerId: req.user._id,
      blockedId,
      reason
    });
  } catch (err) {
    if (err?.code === 11000) {
      block = await Block.findOne({ blockerId: req.user._id, blockedId });
    } else {
      throw err;
    }
  }

  // Hide any active matches between the two users and cancel pending invites
  const affectedMatches = await Match.find({
    users: { $all: [req.user._id, blockedId] },
    status: 'ACTIVE'
  })
    .select('_id')
    .lean();

  await Promise.all([
    Match.updateMany(
      { users: { $all: [req.user._id, blockedId] }, status: 'ACTIVE' },
      { $set: { status: 'HIDDEN_BY_BLOCK' } }
    ),
    Invite.updateMany(
      {
        $or: [
          { inviterId: req.user._id, inviteeId: blockedId },
          { inviterId: blockedId, inviteeId: req.user._id }
        ],
        status: 'PENDING'
      },
      { $set: { status: 'CANCELLED', respondedAt: new Date() } }
    )
  ]);

  invalidateUserDecks(req.user._id);
  invalidateUserDecks(blockedId);

  for (const m of affectedMatches) {
    emitToUser(blockedId, 'match:closed', { matchId: m._id });
  }

  return sendSuccess(res, { block }, 'User blocked successfully', 201);
});

export const listBlocks = asyncHandler(async (req, res) => {
  const blocks = await Block.find({ blockerId: req.user._id })
    .populate('blockedId', 'name username avatarUrl headline')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return sendSuccess(res, { blocks }, 'Blocked users fetched');
});

export const unblockUser = asyncHandler(async (req, res) => {
  const { blockedId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(blockedId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid user ID');
  }
  await Block.deleteOne({ blockerId: req.user._id, blockedId });
  invalidateUserDecks(req.user._id);
  invalidateUserDecks(blockedId);
  return sendSuccess(res, {}, 'User unblocked');
});
