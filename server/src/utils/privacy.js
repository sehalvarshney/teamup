import { MAX_WARNINGS_BEFORE_BAN } from './constants.js';

export function sanitizeUser(userDoc, { includeContactLinks = false, includeAuthMeta = false } = {}) {
  if (!userDoc) return null;
  const u = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };

  const base = {
    _id: u._id,
    name: u.name,
    username: u.username,
    role: u.role,
    organiserStatus: u.organiserStatus,
    avatarUrl: u.avatarUrl || '',
    headline: u.headline || '',
    skills: u.skills || [],
    roles: u.roles || [],
    requiredRoles: u.requiredRoles || [],
    interests: u.interests || [],
    availability: u.availability || [],
    experienceLevel: u.experienceLevel || 2,
    college: u.college || '',
    city: u.city || '',
    buildingGoal: u.buildingGoal || '',
    onboardingCompleted: Boolean(u.onboardingCompleted),
    createdAt: u.createdAt
  };

  if (includeContactLinks) {
    base.email = u.email;
    base.githubUrl = u.githubUrl || '';
    base.linkedinUrl = u.linkedinUrl || '';
    base.portfolioUrl = u.portfolioUrl || '';
  }

  if (includeAuthMeta) {
    base.isBanned = Boolean(u.isBanned);
    base.banReason = u.banReason || '';
    base.warningCount = u.warningCount || 0;
    base.unreadWarnings = (u.warnings || []).filter((w) => !w.acknowledged);
    base.maxWarningsBeforeBan = MAX_WARNINGS_BEFORE_BAN;
    base.dailySwipeCount = u.dailySwipeCount || 0;
    base.dailySwipeDate = u.dailySwipeDate || '';
    base.lastUndoAt = u.lastUndoAt || null;
  }

  return base;
}
