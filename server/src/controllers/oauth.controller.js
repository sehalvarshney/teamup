import crypto from 'crypto';
import { env } from '../config/env.js';
import {
  exchangeGithubCode,
  exchangeGoogleCode,
  findOrCreateOAuthUser
} from '../services/oauth.service.js';
import { setAuthCookie, signToken } from '../utils/authHelpers.js';

const OAUTH_STATE_COOKIE = 'teamup_oauth_state';

function safeEqual(a = '', b = '') {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getOriginPage(mode) {
  return mode === 'register' ? 'register' : 'login';
}

function redirectWithError(res, mode, errorCode) {
  const page = getOriginPage(mode);
  return res.redirect(`${env.clientUrl}/${page}?oauth_error=${encodeURIComponent(errorCode)}`);
}

function setStateCookie(res, { role, mode }) {
  const state = crypto.randomBytes(24).toString('hex');
  const payload = JSON.stringify({
    state,
    role: role === 'ORGANISER' ? 'ORGANISER' : 'BUILDER',
    mode: getOriginPage(mode)
  });

  res.cookie(OAUTH_STATE_COOKIE, payload, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 10 * 60 * 1000
  });

  return state;
}

function verifyAndClearState(req, res) {
  const rawCookie = req.cookies?.[OAUTH_STATE_COOKIE];
  res.clearCookie(OAUTH_STATE_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production'
  });

  if (!rawCookie) return { valid: false, mode: 'login', role: 'BUILDER' };

  try {
    const parsed = JSON.parse(rawCookie);
    const queryState = String(req.query.state || '');
    const valid = safeEqual(parsed.state, queryState);
    return {
      valid,
      mode: getOriginPage(parsed.mode),
      role: parsed.role === 'ORGANISER' ? 'ORGANISER' : 'BUILDER'
    };
  } catch {
    return { valid: false, mode: 'login', role: 'BUILDER' };
  }
}

export function startGoogleAuth(req, res) {
  const mode = getOriginPage(req.query.mode);
  if (!env.googleEnabled) {
    return redirectWithError(res, mode, 'google_not_configured');
  }

  const state = setStateCookie(res, { role: req.query.role, mode });
  const redirectUri = `${env.serverUrl}/api/v1/auth/google/callback`;

  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account'
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

export async function googleCallback(req, res) {
  const { valid, mode, role } = verifyAndClearState(req, res);

  if (req.query.error) {
    return redirectWithError(res, mode, 'oauth_denied');
  }
  if (!valid || !req.query.code) {
    return redirectWithError(res, mode, 'invalid_state');
  }

  try {
    const profile = await exchangeGoogleCode(String(req.query.code));
    const { user } = await findOrCreateOAuthUser({ ...profile, role });
    const token = signToken(user);
    setAuthCookie(res, token);
    return res.redirect(`${env.clientUrl}/auth/callback`);
  } catch (err) {
    const code = err?.code === 'USER_BANNED' ? 'user_banned' : 'oauth_failed';
    return redirectWithError(res, mode, code);
  }
}

export function startGithubAuth(req, res) {
  const mode = getOriginPage(req.query.mode);
  if (!env.githubEnabled) {
    return redirectWithError(res, mode, 'github_not_configured');
  }

  const state = setStateCookie(res, { role: req.query.role, mode });
  const redirectUri = `${env.serverUrl}/api/v1/auth/github/callback`;

  const params = new URLSearchParams({
    client_id: env.githubClientId,
    redirect_uri: redirectUri,
    scope: 'read:user user:email',
    state
  });

  return res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
}

export async function githubCallback(req, res) {
  const { valid, mode, role } = verifyAndClearState(req, res);

  if (req.query.error) {
    return redirectWithError(res, mode, 'oauth_denied');
  }
  if (!valid || !req.query.code) {
    return redirectWithError(res, mode, 'invalid_state');
  }

  try {
    const profile = await exchangeGithubCode(String(req.query.code));
    const { user } = await findOrCreateOAuthUser({ ...profile, role });
    const token = signToken(user);
    setAuthCookie(res, token);
    return res.redirect(`${env.clientUrl}/auth/callback`);
  } catch (err) {
    const code = err?.code === 'USER_BANNED' ? 'user_banned' : 'oauth_failed';
    return redirectWithError(res, mode, code);
  }
}
