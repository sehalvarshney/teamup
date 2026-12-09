// In-memory TTL cache for ranked discovery decks (10 minutes)
const DECK_TTL_MS = 10 * 60 * 1000;
const deckCache = new Map();

export function getDeckCacheKey(eventId, userId) {
  return `${String(eventId)}:${String(userId)}`;
}

export function getCachedDeck(eventId, userId) {
  const key = getDeckCacheKey(eventId, userId);
  const entry = deckCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    deckCache.delete(key);
    return null;
  }
  return entry.items;
}

export function setCachedDeck(eventId, userId, items) {
  const key = getDeckCacheKey(eventId, userId);
  deckCache.set(key, {
    items,
    expiresAt: Date.now() + DECK_TTL_MS
  });
}

export function invalidateUserDecks(userId) {
  const uid = String(userId);
  for (const key of deckCache.keys()) {
    // Invalidate decks owned by userId or any event deck containing userId
    if (key.endsWith(`:${uid}`)) {
      deckCache.delete(key);
      continue;
    }
    const entry = deckCache.get(key);
    if (entry?.items?.some((item) => String(item.user?._id) === uid)) {
      deckCache.delete(key);
    }
  }
}

export function invalidateEventDecks(eventId) {
  const prefix = `${String(eventId)}:`;
  for (const key of deckCache.keys()) {
    if (key.startsWith(prefix)) {
      deckCache.delete(key);
    }
  }
}

export function invalidateDeckForPair(eventId, userId) {
  deckCache.delete(getDeckCacheKey(eventId, userId));
}

export function clearDeckCache() {
  deckCache.clear();
}
