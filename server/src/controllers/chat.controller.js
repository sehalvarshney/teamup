import { z } from 'zod';
import {
  getMessagesForMatch,
  markMatchMessagesRead,
  sendMessageToMatch
} from '../services/chat.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty').max(2000),
  clientId: z.string().trim().min(1).max(120).optional()
});

export const listMessages = asyncHandler(async (req, res) => {
  const messages = await getMessagesForMatch({
    matchId: req.params.id,
    userId: req.user._id,
    limit: req.query.limit,
    before: req.query.before
  });
  return sendSuccess(res, { messages }, 'Messages fetched');
});

export const postMessage = asyncHandler(async (req, res) => {
  const { message, deduplicated } = await sendMessageToMatch({
    matchId: req.params.id,
    senderId: req.user._id,
    content: req.body.content,
    clientId: req.body.clientId
  });
  return sendSuccess(
    res,
    { message, deduplicated },
    deduplicated ? 'Duplicate message deduplicated' : 'Message sent',
    deduplicated ? 200 : 201
  );
});

export const markMessagesRead = asyncHandler(async (req, res) => {
  const result = await markMatchMessagesRead({
    matchId: req.params.id,
    userId: req.user._id
  });
  return sendSuccess(res, result, 'Messages marked as read');
});
