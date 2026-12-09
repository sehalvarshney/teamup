import mongoose from 'mongoose';
import { Block } from '../models/Block.js';
import { Match } from '../models/Match.js';
import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { emitToMatch, emitToUser } from '../realtime/ioRegistry.js';
import { AppError } from '../utils/AppError.js';

export async function assertMatchChatAccess(matchId, userId) {
  if (!mongoose.Types.ObjectId.isValid(matchId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid match ID');
  }

  const match = await Match.findById(matchId).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
  }

  const isParticipant = (match.users || []).some((u) => String(u) === String(userId));
  if (!isParticipant) {
    throw new AppError(403, 'FORBIDDEN', 'Only matched users can access this chat');
  }

  if (match.status !== 'ACTIVE') {
    throw new AppError(403, 'CHAT_CLOSED', 'This chat is closed');
  }

  const otherUserId = (match.users || []).find((u) => String(u) !== String(userId));
  const [otherUser, blockExists] = await Promise.all([
    User.findById(otherUserId).select('isBanned name username avatarUrl').lean(),
    Block.exists({
      $or: [
        { blockerId: userId, blockedId: otherUserId },
        { blockerId: otherUserId, blockedId: userId }
      ]
    })
  ]);

  if (!otherUser || otherUser.isBanned) {
    throw new AppError(403, 'CHAT_UNAVAILABLE', 'Recipient account is unavailable');
  }

  if (blockExists) {
    throw new AppError(403, 'USER_BLOCKED', 'Chat access is closed because a user is blocked');
  }

  return { match, otherUserId, otherUser };
}

export async function getMessagesForMatch({ matchId, userId, limit = 50, before }) {
  await assertMatchChatAccess(matchId, userId);

  const query = { matchId };
  if (before) {
    const beforeDate = new Date(before);
    if (!Number.isNaN(beforeDate.getTime())) {
      query.createdAt = { $lt: beforeDate };
    }
  }

  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const messages = await Message.find(query)
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  return messages.reverse();
}

export async function sendMessageToMatch({ matchId, senderId, content, clientId }) {
  const cleanContent = (content || '').trim();
  if (!cleanContent || cleanContent.length > 2000) {
    throw new AppError(400, 'INVALID_MESSAGE', 'Message must be between 1 and 2000 characters');
  }

  const cleanClientId = (clientId || '').trim() || new mongoose.Types.ObjectId().toString();
  const { otherUserId } = await assertMatchChatAccess(matchId, senderId);

  let message;
  let deduplicated = false;

  try {
    message = await Message.create({
      matchId,
      senderId,
      content: cleanContent,
      clientId: cleanClientId,
      readBy: [{ userId: senderId, readAt: new Date() }]
    });
  } catch (err) {
    if (err?.code === 11000) {
      message = await Message.findOne({ matchId, senderId, clientId: cleanClientId });
      deduplicated = true;
    } else {
      throw err;
    }
  }

  if (!deduplicated && message) {
    await Match.updateOne(
      { _id: matchId },
      {
        $set: {
          lastMessageAt: message.createdAt,
          lastMessagePreview: cleanContent.slice(0, 120)
        }
      }
    );

    const payload = {
      _id: message._id,
      matchId: message.matchId,
      senderId: message.senderId,
      content: message.content,
      clientId: message.clientId,
      readBy: message.readBy,
      createdAt: message.createdAt
    };

    emitToMatch(matchId, 'chat:message', payload);
    emitToUser(otherUserId, 'chat:message', payload);
    emitToUser(otherUserId, 'notify', {
      type: 'MESSAGE',
      title: 'New Message',
      body: cleanContent.slice(0, 80),
      matchId
    });
  }

  return { message, deduplicated };
}

export async function markMatchMessagesRead({ matchId, userId }) {
  const { otherUserId } = await assertMatchChatAccess(matchId, userId);
  const now = new Date();

  const result = await Message.updateMany(
    {
      matchId,
      senderId: { $ne: userId },
      'readBy.userId': { $ne: userId }
    },
    {
      $push: {
        readBy: { userId, readAt: now }
      }
    }
  );

  if (result.modifiedCount > 0) {
    const receiptPayload = {
      matchId,
      readerId: userId,
      readAt: now
    };
    emitToMatch(matchId, 'chat:read', receiptPayload);
    emitToUser(otherUserId, 'chat:read', receiptPayload);
  }

  return { updatedCount: result.modifiedCount, readAt: now };
}
