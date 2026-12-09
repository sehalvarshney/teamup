import mongoose from 'mongoose';
import { Block } from '../models/Block.js';
import { Event } from '../models/Event.js';
import { Match } from '../models/Match.js';
import { Swipe } from '../models/Swipe.js';
import { User } from '../models/User.js';
import { emitToUser } from '../realtime/ioRegistry.js';
import { AppError } from '../utils/AppError.js';
import { DAILY_SWIPE_LIMIT } from '../utils/constants.js';
import { sanitizeUser } from '../utils/privacy.js';
import { invalidateDeckForPair } from './deckCache.js';
import { calculateCompatibility } from './score.js';

function getUtcDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function buildPairKey(eventId, userAId, userBId) {
  const sorted = [String(userAId), String(userBId)].sort();
  return {
    sortedIds: sorted,
    pairKey: `${String(eventId)}:${sorted[0]}:${sorted[1]}`
  };
}

export async function createOrGetMatch(eventId, userAId, userBId, eventDoc = null) {
  const { sortedIds, pairKey } = buildPairKey(eventId, userAId, userBId);

  const [user1, user2] = await Promise.all([
    User.findById(sortedIds[0]).lean(),
    User.findById(sortedIds[1]).lean()
  ]);

  let profile1 = user1;
  let profile2 = user2;
  if (eventDoc) {
    const p1 = (eventDoc.participants || []).find((p) => String(p.user) === sortedIds[0]);
    const p2 = (eventDoc.participants || []).find((p) => String(p.user) === sortedIds[1]);
    if (p1?.requiredRoles?.length) profile1 = { ...user1, requiredRoles: p1.requiredRoles };
    if (p2?.requiredRoles?.length) profile2 = { ...user2, requiredRoles: p2.requiredRoles };
  }

  const compatibility =
    profile1 && profile2
      ? calculateCompatibility(profile1, profile2)
      : {
          totalScore: 50,
          breakdown: { complementarity: 0.5, interests: 0, availability: 0, experience: 0.5, proximity: 0.3 }
        };

  let match;
  let isNewMatch = false;

  try {
    match = await Match.create({
      eventId,
      users: sortedIds,
      pairKey,
      compatibilityScore: compatibility.totalScore,
      compatibilityBreakdown: compatibility.breakdown,
      status: 'ACTIVE'
    });
    isNewMatch = true;
  } catch (err) {
    if (err?.code === 11000) {
      match = await Match.findOne({ pairKey });
      isNewMatch = false;
    } else {
      throw err;
    }
  }

  if (isNewMatch && match) {
    const populated = await Match.findById(match._id)
      .populate('users', 'name username role avatarUrl headline roles skills college city githubUrl linkedinUrl portfolioUrl email')
      .populate('eventId', 'name slug')
      .lean();

    const usersArr = populated?.users || [];
    const u0 = usersArr.find((u) => String(u._id) === sortedIds[0]);
    const u1 = usersArr.find((u) => String(u._id) === sortedIds[1]);

    if (u0 && u1) {
      emitToUser(sortedIds[0], 'match:new', {
        matchId: match._id,
        eventId,
        event: populated.eventId,
        otherUser: sanitizeUser(u1, { includeContactLinks: true }),
        compatibilityScore: match.compatibilityScore
      });
      emitToUser(sortedIds[1], 'match:new', {
        matchId: match._id,
        eventId,
        event: populated.eventId,
        otherUser: sanitizeUser(u0, { includeContactLinks: true }),
        compatibilityScore: match.compatibilityScore
      });
      emitToUser(sortedIds[0], 'notify', {
        type: 'MATCH',
        title: 'New Mutual Match!',
        body: `You matched with ${u1.name}`,
        matchId: match._id
      });
      emitToUser(sortedIds[1], 'notify', {
        type: 'MATCH',
        title: 'New Mutual Match!',
        body: `You matched with ${u0.name}`,
        matchId: match._id
      });
    }
  }

  return { match, isNewMatch };
}

async function consumeDailySwipeQuota(userId) {
  const today = getUtcDateKey();

  // Reset counter if date changed, then increment atomically only if < DAILY_SWIPE_LIMIT
  await User.updateOne(
    { _id: userId, dailySwipeDate: { $ne: today } },
    { $set: { dailySwipeDate: today, dailySwipeCount: 0 } }
  );

  const updated = await User.findOneAndUpdate(
    {
      _id: userId,
      dailySwipeDate: today,
      dailySwipeCount: { $lt: DAILY_SWIPE_LIMIT }
    },
    { $inc: { dailySwipeCount: 1 } },
    { new: true }
  ).select('dailySwipeCount dailySwipeDate');

  if (!updated) {
    throw new AppError(
      429,
      'DAILY_SWIPE_LIMIT',
      `Daily limit of ${DAILY_SWIPE_LIMIT} swipes reached. Come back tomorrow!`
    );
  }

  return updated.dailySwipeCount;
}

export async function recordSwipe({ eventId, swiperId, targetId, action }) {
  if (!mongoose.Types.ObjectId.isValid(eventId) || !mongoose.Types.ObjectId.isValid(targetId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event or target user ID');
  }

  if (String(swiperId) === String(targetId)) {
    throw new AppError(400, 'SELF_SWIPE', 'You cannot swipe on yourself');
  }

  const [event, targetUser, blockExists] = await Promise.all([
    Event.findById(eventId).lean(),
    User.findById(targetId).select('isBanned role').lean(),
    Block.exists({
      $or: [
        { blockerId: swiperId, blockedId: targetId },
        { blockerId: targetId, blockedId: swiperId }
      ]
    })
  ]);

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Hackathon event not found');
  }
  if (!targetUser || targetUser.isBanned) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Target user not found');
  }
  if (blockExists) {
    throw new AppError(403, 'USER_BLOCKED', 'Cannot interact with a blocked user');
  }

  const swiperInEvent = (event.participants || []).some((p) => String(p.user) === String(swiperId));
  const targetInEvent = (event.participants || []).some((p) => String(p.user) === String(targetId));
  if (!swiperInEvent || !targetInEvent) {
    throw new AppError(403, 'NOT_PARTICIPATING', 'Both builders must be joined in this hackathon');
  }

  const existingSwipe = await Swipe.findOne({ eventId, swiperId, targetId }).lean();
  if (existingSwipe) {
    throw new AppError(409, 'ALREADY_SWIPED', 'You have already swiped on this builder for this event');
  }

  const dailySwipeCount = await consumeDailySwipeQuota(swiperId);

  let swipe;
  try {
    swipe = await Swipe.create({ eventId, swiperId, targetId, action });
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(409, 'ALREADY_SWIPED', 'You have already swiped on this builder for this event');
    }
    throw err;
  }

  invalidateDeckForPair(eventId, swiperId);

  let matched = false;
  let matchData = null;

  if (action === 'LIKE') {
    const reciprocalLike = await Swipe.findOne({
      eventId,
      swiperId: targetId,
      targetId: swiperId,
      action: 'LIKE'
    }).lean();

    if (reciprocalLike) {
      const { match, isNewMatch } = await createOrGetMatch(eventId, swiperId, targetId, event);
      if (match && match.status === 'ACTIVE') {
        matched = true;
        const other = await User.findById(targetId).lean();
        matchData = {
          _id: match._id,
          eventId: match.eventId,
          compatibilityScore: match.compatibilityScore,
          isNewMatch,
          otherUser: sanitizeUser(other, { includeContactLinks: true })
        };
      }
    }
  }

  return {
    swipe,
    matched,
    match: matchData,
    dailyUsed: dailySwipeCount,
    dailyLimit: DAILY_SWIPE_LIMIT
  };
}

export async function undoLastPass({ userId, eventId }) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const today = getUtcDateKey();
  if (user.lastUndoAt && getUtcDateKey(new Date(user.lastUndoAt)) === today) {
    throw new AppError(429, 'UNDO_LIMIT_REACHED', 'You can only undo one PASS per day');
  }

  const query = { swiperId: userId, action: 'PASS' };
  if (eventId) {
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid event ID');
    }
    query.eventId = eventId;
  }

  const lastPass = await Swipe.findOne(query).sort({ createdAt: -1 });
  if (!lastPass) {
    throw new AppError(404, 'NO_PASS_TO_UNDO', 'No recent PASS swipe available to undo');
  }

  await Swipe.deleteOne({ _id: lastPass._id });
  user.lastUndoAt = new Date();
  await user.save();

  invalidateDeckForPair(lastPass.eventId, userId);

  return {
    undoneSwipeId: lastPass._id,
    eventId: lastPass.eventId,
    targetId: lastPass.targetId
  };
}

export async function getSwipeStatus(userId) {
  const user = await User.findById(userId).select('dailySwipeCount dailySwipeDate lastUndoAt').lean();
  const today = getUtcDateKey();
  const dailyUsed = user?.dailySwipeDate === today ? user.dailySwipeCount || 0 : 0;
  const canUndoToday = !(user?.lastUndoAt && getUtcDateKey(new Date(user.lastUndoAt)) === today);

  return {
    dailyUsed,
    dailyLimit: DAILY_SWIPE_LIMIT,
    remaining: Math.max(0, DAILY_SWIPE_LIMIT - dailyUsed),
    canUndoToday
  };
}
