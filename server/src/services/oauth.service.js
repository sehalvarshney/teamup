import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { generateUniqueUsername } from '../utils/authHelpers.js';

export async function findOrCreateOAuthUser({
  provider,
  providerId,
  email,
  name,
  avatarUrl = '',
  githubUrl = '',
  headline = '',
  city = '',
  role = 'BUILDER'
}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) {
    throw new AppError(400, 'OAUTH_EMAIL_REQUIRED', 'OAuth provider did not supply a verified email address');
  }

  const providerIdField = provider === 'google' ? 'googleId' : 'githubId';
  let user = await User.findOne({ [providerIdField]: String(providerId) });

  if (!user) {
    user = await User.findOne({ email: cleanEmail });
  }

  if (user) {
    if (user.isBanned) {
      throw new AppError(403, 'USER_BANNED', user.banReason || 'Your account has been suspended');
    }

    if (!user[providerIdField]) {
      user[providerIdField] = String(providerId);
    }
    if (!Array.isArray(user.authProviders)) {
      user.authProviders = [];
    }
    if (!user.authProviders.includes(provider)) {
      user.authProviders.push(provider);
    }
    if (!user.avatarUrl && avatarUrl) user.avatarUrl = avatarUrl;
    if (!user.githubUrl && githubUrl) user.githubUrl = githubUrl;
    if (!user.headline && headline) user.headline = headline.slice(0, 140);
    if (!user.city && city) user.city = city.slice(0, 80);

    await user.save();
    return { user, isNewUser: false };
  }

  const resolvedRole = role === 'ORGANISER' ? 'ORGANISER' : 'BUILDER';
  const organiserStatus = resolvedRole === 'ORGANISER' ? 'PENDING' : 'NONE';
  const resolvedName = (name || cleanEmail.split('@')[0] || 'Builder').trim().slice(0, 80);
  const username = await generateUniqueUsername(resolvedName);

  const created = await User.create({
    name: resolvedName,
    username,
    email: cleanEmail,
    [providerIdField]: String(providerId),
    authProviders: [provider],
    avatarUrl,
    githubUrl,
    headline: headline ? headline.slice(0, 140) : '',
    city: city ? city.slice(0, 80) : '',
    role: resolvedRole,
    organiserStatus,
    onboardingCompleted: resolvedRole === 'ORGANISER'
  });

  return { user: created, isNewUser: true };
}

export async function exchangeGoogleCode(code) {
  const redirectUri = `${env.serverUrl}/api/v1/auth/google/callback`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    })
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new AppError(401, 'OAUTH_TOKEN_EXCHANGE_FAILED', 'Failed to exchange Google authorization code');
  }

  const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  });
  const profile = await profileRes.json();

  if (!profileRes.ok || !profile.sub || !profile.email) {
    throw new AppError(401, 'OAUTH_PROFILE_FAILED', 'Failed to fetch Google user profile');
  }

  if (profile.email_verified === false) {
    throw new AppError(403, 'OAUTH_EMAIL_UNVERIFIED', 'Please verify your Google email address first');
  }

  return {
    provider: 'google',
    providerId: profile.sub,
    email: profile.email,
    name: profile.name || profile.given_name || profile.email.split('@')[0],
    avatarUrl: profile.picture || ''
  };
}

export async function exchangeGithubCode(code) {
  const redirectUri = `${env.serverUrl}/api/v1/auth/github/callback`;

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      client_id: env.githubClientId,
      client_secret: env.githubClientSecret,
      code,
      redirect_uri: redirectUri
    })
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new AppError(401, 'OAUTH_TOKEN_EXCHANGE_FAILED', 'Failed to exchange GitHub authorization code');
  }

  const ghHeaders = {
    Authorization: `Bearer ${tokenData.access_token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'TeamUp-App'
  };

  const userRes = await fetch('https://api.github.com/user', { headers: ghHeaders });
  const ghUser = await userRes.json();

  if (!userRes.ok || !ghUser.id) {
    throw new AppError(401, 'OAUTH_PROFILE_FAILED', 'Failed to fetch GitHub user profile');
  }

  let email = ghUser.email;
  if (!email) {
    const emailsRes = await fetch('https://api.github.com/user/emails', { headers: ghHeaders });
    if (emailsRes.ok) {
      const emails = await emailsRes.json();
      const primary =
        emails.find((e) => e.primary && e.verified) ||
        emails.find((e) => e.verified) ||
        emails[0];
      email = primary?.email || '';
    }
  }

  if (!email) {
    throw new AppError(
      400,
      'OAUTH_EMAIL_REQUIRED',
      'Could not retrieve a verified email from GitHub. Make sure an email is verified on your GitHub account.'
    );
  }

  return {
    provider: 'github',
    providerId: String(ghUser.id),
    email,
    name: ghUser.name || ghUser.login,
    avatarUrl: ghUser.avatar_url || '',
    githubUrl: ghUser.html_url || '',
    headline: ghUser.bio || '',
    city: ghUser.location || ''
  };
}
