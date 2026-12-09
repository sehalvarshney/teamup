function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeTokenList(list = [], { uppercase = false } = {}) {
  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const normalized = uppercase ? trimmed.toUpperCase() : trimmed.toLowerCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      result.push({ raw: trimmed, norm: normalized });
    }
  }
  return result;
}

export function calculateCoverage(needs = [], roles = []) {
  const needTokens = normalizeTokenList(needs, { uppercase: true });
  if (needTokens.length === 0) return 0;

  const roleSet = new Set(normalizeTokenList(roles, { uppercase: true }).map((r) => r.norm));
  let matchedCount = 0;
  for (const need of needTokens) {
    if (roleSet.has(need.norm)) {
      matchedCount += 1;
    }
  }
  return clamp(matchedCount / needTokens.length, 0, 1);
}

export function getCoveredRoles(needs = [], roles = []) {
  const needTokens = normalizeTokenList(needs, { uppercase: true });
  const roleSet = new Set(normalizeTokenList(roles, { uppercase: true }).map((r) => r.norm));
  return needTokens.filter((n) => roleSet.has(n.norm)).map((n) => n.norm);
}

export function calculateComplementarity(userA, userB) {
  const needsA = userA.requiredRoles || userA.needs || [];
  const rolesA = userA.roles || [];
  const needsB = userB.requiredRoles || userB.needs || [];
  const rolesB = userB.roles || [];

  const coveredA = calculateCoverage(needsA, rolesB);
  const coveredB = calculateCoverage(needsB, rolesA);
  return clamp((coveredA + coveredB) / 2, 0, 1);
}

export function calculateJaccard(listA = [], listB = []) {
  const tokensA = normalizeTokenList(listA);
  const tokensB = normalizeTokenList(listB);

  const setA = new Set(tokensA.map((t) => t.norm));
  const setB = new Set(tokensB.map((t) => t.norm));
  const union = new Set([...setA, ...setB]);

  if (union.size === 0) return 0;

  let intersectionCount = 0;
  for (const item of setA) {
    if (setB.has(item)) {
      intersectionCount += 1;
    }
  }
  return clamp(intersectionCount / union.size, 0, 1);
}

export function getSharedItems(listA = [], listB = []) {
  const tokensA = normalizeTokenList(listA);
  const setB = new Set(normalizeTokenList(listB).map((t) => t.norm));
  return tokensA.filter((t) => setB.has(t.norm)).map((t) => t.raw);
}

export function calculateExperienceBalance(levelA = 2, levelB = 2) {
  const a = clamp(Number(levelA) || 2, 1, 4);
  const b = clamp(Number(levelB) || 2, 1, 4);
  return clamp(1 - Math.abs(a - b) / 4, 0, 1);
}

export function calculateProximity(userA, userB) {
  const collegeA = (userA.college || '').trim().toLowerCase();
  const collegeB = (userB.college || '').trim().toLowerCase();
  if (collegeA && collegeB && collegeA === collegeB) {
    return { score: 1.0, type: 'SAME_COLLEGE' };
  }

  const cityA = (userA.city || '').trim().toLowerCase();
  const cityB = (userB.city || '').trim().toLowerCase();
  if (cityA && cityB && cityA === cityB) {
    return { score: 0.6, type: 'SAME_CITY' };
  }

  return { score: 0.3, type: 'REMOTE' };
}

export function buildRecommendationReasons(userA, userB, metrics) {
  const reasons = [];

  const coveredForA = getCoveredRoles(userA.requiredRoles || userA.needs || [], userB.roles || []);
  const coveredForB = getCoveredRoles(userB.requiredRoles || userB.needs || [], userA.roles || []);

  for (const role of coveredForA) {
    reasons.push(`Covers your ${role} requirement`);
  }
  for (const role of coveredForB) {
    reasons.push(`You cover their ${role} requirement`);
  }

  const sharedInterests = getSharedItems(userA.interests || [], userB.interests || []);
  if (sharedInterests.length > 0) {
    const preview = sharedInterests.slice(0, 3).join(', ');
    reasons.push(`Both interested in ${preview}`);
  }

  const sharedAvailability = getSharedItems(userA.availability || [], userB.availability || []);
  if (sharedAvailability.length > 0) {
    reasons.push(`Your availability overlaps (${sharedAvailability.slice(0, 2).join(', ')})`);
  }

  if (metrics.proximityType === 'SAME_COLLEGE' && userB.college) {
    reasons.push(`Same campus: ${userB.college}`);
  } else if (metrics.proximityType === 'SAME_CITY' && userB.city) {
    reasons.push(`Same city: ${userB.city}`);
  }

  if (metrics.experience >= 0.75) {
    reasons.push('Well-balanced experience level');
  }

  if (reasons.length === 0) {
    reasons.push('Available participant in this hackathon');
  }

  return reasons;
}

export function calculateCompatibility(userA, userB) {
  const C = calculateComplementarity(userA, userB);
  const I = calculateJaccard(userA.interests || [], userB.interests || []);
  const A = calculateJaccard(userA.availability || [], userB.availability || []);
  const E = calculateExperienceBalance(userA.experienceLevel, userB.experienceLevel);
  const { score: P, type: proximityType } = calculateProximity(userA, userB);

  const rawScore = clamp(40 * C + 20 * I + 20 * A + 10 * E + 10 * P, 0, 100);
  const totalScore = Math.round(rawScore);

  const reasons = buildRecommendationReasons(userA, userB, {
    complementarity: C,
    interests: I,
    availability: A,
    experience: E,
    proximity: P,
    proximityType
  });

  return {
    totalScore,
    rawScore: Number(rawScore.toFixed(2)),
    breakdown: {
      complementarity: Number(C.toFixed(3)),
      interests: Number(I.toFixed(3)),
      availability: Number(A.toFixed(3)),
      experience: Number(E.toFixed(3)),
      proximity: Number(P.toFixed(3))
    },
    weighted: {
      complementarity: Number((40 * C).toFixed(1)),
      interests: Number((20 * I).toFixed(1)),
      availability: Number((20 * A).toFixed(1)),
      experience: Number((10 * E).toFixed(1)),
      proximity: Number((10 * P).toFixed(1))
    },
    reasons
  };
}
