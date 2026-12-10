import mongoose from 'mongoose';
import { Block } from '../models/Block.js';
import { Match } from '../models/Match.js';
import { Skill } from '../models/Skill.js';
import { User } from '../models/User.js';
import { invalidateUserDecks } from '../services/deckCache.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sanitizeUser } from '../utils/privacy.js';

export const getMyProfile = asyncHandler(async (req, res) => {
  return sendSuccess(
    res,
    {
      user: sanitizeUser(req.user, { includeContactLinks: true, includeAuthMeta: true })
    },
    'Profile fetched'
  );
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const allowedFields = [
    'name',
    'username',
    'avatarUrl',
    'headline',
    'skills',
    'roles',
    'requiredRoles',
    'interests',
    'availability',
    'experienceLevel',
    'college',
    'city',
    'githubUrl',
    'linkedinUrl',
    'portfolioUrl',
    'buildingGoal',
    'onboardingCompleted'
  ];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  if (updates.username && updates.username !== req.user.username) {
    const taken = await User.exists({ username: updates.username, _id: { $ne: req.user._id } });
    if (taken) {
      throw new AppError(409, 'USERNAME_TAKEN', 'This username is already taken');
    }
  }

  if (Array.isArray(updates.skills)) {
    const activeSkills = await Skill.find({ isActive: true }).lean();
    const skillMap = new Map(activeSkills.map((s) => [s.name.toLowerCase(), s]));
    updates.skills = updates.skills.map((item) => {
      const matched = skillMap.get(item.name.trim().toLowerCase());
      return {
        skill: matched?._id || (mongoose.Types.ObjectId.isValid(item.skill) ? item.skill : undefined),
        name: matched ? matched.name : item.name.trim(),
        level: Number(item.level) || 3
      };
    });
  }

  if (updates.onboardingCompleted === undefined && (updates.roles?.length || updates.skills?.length)) {
    updates.onboardingCompleted = true;
  }

  const updated = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  invalidateUserDecks(req.user._id);

  return sendSuccess(
    res,
    {
      user: sanitizeUser(updated, { includeContactLinks: true, includeAuthMeta: true })
    },
    'Profile updated successfully'
  );
});

export const getPublicProfile = asyncHandler(async (req, res) => {
  const targetId = req.params.id;
  if (!mongoose.Types.ObjectId.isValid(targetId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid user ID');
  }

  const target = await User.findById(targetId).lean();
  if (!target || target.isBanned) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const viewerId = req.user._id;
  const isSelf = String(viewerId) === String(targetId);
  const isAdmin = req.user.role === 'ADMIN';

  if (!isSelf && !isAdmin) {
    const blocked = await Block.exists({
      $or: [
        { blockerId: viewerId, blockedId: targetId },
        { blockerId: targetId, blockedId: viewerId }
      ]
    });
    if (blocked) {
      throw new AppError(403, 'USER_BLOCKED', 'This profile is unavailable');
    }
  }

  let isMatched = false;
  if (!isSelf && !isAdmin) {
    const activeMatch = await Match.exists({
      users: { $all: [viewerId, target._id] },
      status: 'ACTIVE'
    });
    isMatched = Boolean(activeMatch);
  }

  const includeContactLinks = isSelf || isAdmin || isMatched;

  return sendSuccess(
    res,
    {
      user: sanitizeUser(target, { includeContactLinks }),
      isMatched,
      isSelf
    },
    'User profile fetched'
  );
});

export const acknowledgeWarnings = asyncHandler(async (req, res) => {
  const updated = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { 'warnings.$[].acknowledged': true } },
    { new: true }
  );

  return sendSuccess(
    res,
    {
      user: sanitizeUser(updated, { includeContactLinks: true, includeAuthMeta: true })
    },
    'Warnings acknowledged'
  );
});
