import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      tv: user.tokenVersion || 0
    },
    env.jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn
    }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, {
    algorithms: ['HS256']
  });
}

export function setAuthCookie(res, token) {
  res.cookie('teamup_token', token, {
    httpOnly: true,
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

export async function generateUniqueUsername(name = 'builder') {
  const base =
    String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'builder';

  let candidate = base;
  let counter = 1;
  while (await User.exists({ username: candidate })) {
    candidate = `${base}-${Math.floor(100 + Math.random() * 900)}${counter > 3 ? counter : ''}`;
    counter += 1;
  }
  return candidate;
}
