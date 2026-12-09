import { z } from 'zod';
import { getRankedDeck } from '../services/deck.service.js';
import { getSwipeStatus, recordSwipe, undoLastPass } from '../services/swipe.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createSwipeSchema = z.object({
  targetId: z.string().min(1, 'targetId is required'),
  action: z.enum(['LIKE', 'PASS'])
});

export const undoSwipeSchema = z.object({
  eventId: z.string().optional()
});

export const fetchDeck = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const deck = await getRankedDeck({
    eventId: req.params.id,
    userId: req.user._id,
    page,
    limit
  });
  return sendSuccess(res, deck, 'Ranked discovery deck fetched');
});

export const swipeOnCandidate = asyncHandler(async (req, res) => {
  const result = await recordSwipe({
    eventId: req.params.id,
    swiperId: req.user._id,
    targetId: req.body.targetId,
    action: req.body.action
  });
  return sendSuccess(
    res,
    result,
    result.matched ? 'It is a mutual match!' : 'Swipe recorded',
    201
  );
});

export const undoPass = asyncHandler(async (req, res) => {
  const result = await undoLastPass({
    userId: req.user._id,
    eventId: req.body?.eventId
  });
  return sendSuccess(res, result, 'Last PASS swipe undone');
});

export const swipeStatus = asyncHandler(async (req, res) => {
  const status = await getSwipeStatus(req.user._id);
  return sendSuccess(res, status, 'Swipe status fetched');
});
