import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyToken } from '../utils/authHelpers.js';

export function extractToken(req) {
  if (req.cookies?.teamup_token) {
    return req.cookies.teamup_token;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Session expired, please log in again');
    }
    throw new AppError(401, 'TOKEN_INVALID', 'Invalid authentication token');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
  }

  if ((payload.tv ?? 0) !== (user.tokenVersion || 0)) {
    throw new AppError(401, 'TOKEN_REVOKED', 'Session has been revoked, please log in again');
  }

  if (user.isBanned) {
    throw new AppError(403, 'USER_BANNED', user.banReason || 'Your account has been suspended');
  }

  req.user = user;
  next();
});

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const payload = verifyToken(token);
      const user = await User.findById(payload.sub);
      if (user && !user.isBanned && (payload.tv ?? 0) === (user.tokenVersion || 0)) {
        req.user = user;
      }
    }
  } catch {
    // Ignore invalid optional token on public endpoints
  }
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
    }
    next();
  };
}

export function requireApprovedOrganiser(req, _res, next) {
  if (!req.user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  if (req.user.role === 'ADMIN') {
    return next();
  }
  if (req.user.role !== 'ORGANISER') {
    return next(new AppError(403, 'FORBIDDEN', 'Organiser role required'));
  }
  if (req.user.organiserStatus !== 'APPROVED') {
    return next(
      new AppError(
        403,
        'ORGANISER_NOT_APPROVED',
        'Your organiser account is pending admin approval before managing events'
      )
    );
  }
  next();
}
