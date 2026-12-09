import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { extractToken } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateUniqueUsername, setAuthCookie, signToken, verifyToken } from '../utils/authHelpers.js';
import { sanitizeUser } from '../utils/privacy.js';

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const username = await generateUniqueUsername(name);
  const resolvedRole = role === 'ORGANISER' ? 'ORGANISER' : 'BUILDER';
  const organiserStatus = resolvedRole === 'ORGANISER' ? 'PENDING' : 'NONE';

  const user = await User.create({
    name,
    username,
    email,
    passwordHash,
    authProviders: ['local'],
    role: resolvedRole,
    organiserStatus,
    onboardingCompleted: resolvedRole === 'ORGANISER'
  });

  const token = signToken(user);
  setAuthCookie(res, token);

  return sendSuccess(
    res,
    {
      user: sanitizeUser(user, { includeContactLinks: true, includeAuthMeta: true }),
      token
    },
    resolvedRole === 'ORGANISER'
      ? 'Organiser registered. Admin approval is required before creating events.'
      : 'Account created successfully',
    201
  );
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (user.isBanned) {
    throw new AppError(403, 'USER_BANNED', user.banReason || 'Your account has been suspended');
  }

  if (!user.passwordHash) {
    throw new AppError(
      401,
      'OAUTH_ACCOUNT_ONLY',
      'This account uses Google or GitHub sign-in. Please continue with OAuth.'
    );
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const token = signToken(user);
  setAuthCookie(res, token);

  return sendSuccess(
    res,
    {
      user: sanitizeUser(user, { includeContactLinks: true, includeAuthMeta: true }),
      token
    },
    'Logged in successfully'
  );
});

export const logout = asyncHandler(async (req, res) => {
  const token = extractToken(req);
  if (token) {
    try {
      const payload = verifyToken(token);
      if (payload?.sub) {
        await User.updateOne({ _id: payload.sub }, { $inc: { tokenVersion: 1 } });
      }
    } catch {
      // Token may already be expired/invalid; still clear cookie cleanly
    }
  }

  res.clearCookie('teamup_token', {
    httpOnly: true,
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    secure: env.nodeEnv === 'production'
  });
  return sendSuccess(res, {}, 'Logged out successfully');
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(
    res,
    {
      user: sanitizeUser(req.user, { includeContactLinks: true, includeAuthMeta: true })
    },
    'Current user profile fetched'
  );
});
