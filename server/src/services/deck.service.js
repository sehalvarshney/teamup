import { Block } from '../models/Block.js';
import { Event } from '../models/Event.js';
import { Swipe } from '../models/Swipe.js';
import { Team } from '../models/Team.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { sanitizeUser } from '../utils/privacy.js';
import { getCachedDeck, setCachedDeck } from './deckCache.js';
import { calculateCompatibility } from './score.js';

const MAX_CANDIDATES_TO_SCORE = 500;
const TOP_DECK_LIMIT = 50;

export async function getRankedDeck({ eventId, userId, page = 1, limit = 10 }) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));

  const event = await Event.findById(eventId).lean();
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Hackathon event not found');
  }

  const viewerParticipant = (event.participants || []).find(
    (p) => String(p.user) === String(userId)
  );
  if (!viewerParticipant) {
    throw new AppError(403, 'NOT_PARTICIPATING', 'Join this hackathon to discover teammates');
  }

  let rankedItems = getCachedDeck(eventId, userId);

  if (!rankedItems) {
    const viewer = await User.findById(userId).lean();
    if (!viewer) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const viewerProfile = {
      ...viewer,
      requiredRoles:
        viewerParticipant.requiredRoles?.length > 0
          ? viewerParticipant.requiredRoles
          : viewer.requiredRoles || []
    };

    const [swipedDocs, blockDocs, fullTeams] = await Promise.all([
      Swipe.find({ eventId, swiperId: userId }).select('targetId').lean(),
      Block.find({
        $or: [{ blockerId: userId }, { blockedId: userId }]
      })
        .select('blockerId blockedId')
        .lean(),
      Team.find({
        eventId,
        $or: [
          { status: 'FULL' },
          { status: 'LOCKED' },
          { $expr: { $gte: [{ $size: '$members' }, '$maxSize'] } }
        ]
      })
        .select('members.userId')
        .lean()
    ]);

    const excludedIds = new Set([String(userId)]);
    for (const s of swipedDocs) {
      excludedIds.add(String(s.targetId));
    }
    for (const b of blockDocs) {
      excludedIds.add(String(b.blockerId));
      excludedIds.add(String(b.blockedId));
    }
    for (const t of fullTeams) {
      for (const m of t.members || []) {
        excludedIds.add(String(m.userId));
      }
    }

    const participantMetaByUserId = new Map();
    const eligibleParticipantIds = [];
    for (const p of event.participants || []) {
      const pid = String(p.user);
      if (!excludedIds.has(pid)) {
        eligibleParticipantIds.push(p.user);
        participantMetaByUserId.set(pid, p);
      }
    }

    const candidates = await User.find({
      _id: { $in: eligibleParticipantIds },
      isBanned: false,
      role: 'BUILDER'
    })
      .select(
        'name username role avatarUrl headline skills roles requiredRoles interests availability experienceLevel college city buildingGoal onboardingCompleted createdAt'
      )
      .limit(MAX_CANDIDATES_TO_SCORE)
      .lean();

    const scored = candidates.map((candidate) => {
      const pMeta = participantMetaByUserId.get(String(candidate._id));
      const candidateForScoring = {
        ...candidate,
        requiredRoles:
          pMeta?.requiredRoles?.length > 0
            ? pMeta.requiredRoles
            : candidate.requiredRoles || []
      };

      const compatibility = calculateCompatibility(viewerProfile, candidateForScoring);
      const sanitized = sanitizeUser(candidateForScoring, { includeContactLinks: false });
      if (pMeta?.pitch) {
        sanitized.eventPitch = pMeta.pitch;
      }

      return {
        user: sanitized,
        compatibility
      };
    });

    scored.sort((a, b) => {
      if (b.compatibility.totalScore !== a.compatibility.totalScore) {
        return b.compatibility.totalScore - a.compatibility.totalScore;
      }
      if (b.compatibility.breakdown.complementarity !== a.compatibility.breakdown.complementarity) {
        return b.compatibility.breakdown.complementarity - a.compatibility.breakdown.complementarity;
      }
      return String(a.user._id).localeCompare(String(b.user._id));
    });

    rankedItems = scored.slice(0, TOP_DECK_LIMIT);
    setCachedDeck(eventId, userId, rankedItems);
  }

  const total = rankedItems.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const start = (safePage - 1) * safeLimit;
  const items = rankedItems.slice(start, start + safeLimit);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
      hasMore: start + items.length < total
    }
  };
}
