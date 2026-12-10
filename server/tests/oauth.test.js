import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.DISABLE_RATE_LIMIT = 'true';
  process.env.GOOGLE_CLIENT_ID = '';
  process.env.GOOGLE_CLIENT_SECRET = '';
  process.env.GITHUB_CLIENT_ID = '';
  process.env.GITHUB_CLIENT_SECRET = '';
});

import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { findOrCreateOAuthUser } from '../src/services/oauth.service.js';
import { createOAuthExchangeCode } from '../src/controllers/oauth.controller.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/teamup_test';

describe('Google & GitHub OAuth 2.0 Authentication', () => {
  beforeAll(async () => {
    await connectDB(TEST_URI);
    await User.syncIndexes();
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDB();
  });

  it('creates a new builder via Google OAuth and blocks password login for passwordless OAuth account', async () => {
    const { user, isNewUser } = await findOrCreateOAuthUser({
      provider: 'google',
      providerId: 'google-sub-123',
      email: 'oauth.builder@gmail.com',
      name: 'OAuth Builder',
      avatarUrl: 'https://example.com/avatar.png',
      role: 'BUILDER'
    });

    expect(isNewUser).toBe(true);
    expect(user.role).toBe('BUILDER');
    expect(user.authProviders).toEqual(['google']);
    expect(user.googleId).toBe('google-sub-123');
    expect(user.onboardingCompleted).toBe(false);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'oauth.builder@gmail.com',
      password: 'AnyPassword123'
    });
    expect(loginRes.status).toBe(401);
    expect(loginRes.body.error.code).toBe('OAUTH_ACCOUNT_ONLY');
  });

  it('creates a pending organiser via GitHub OAuth and links existing email accounts without duplicates', async () => {
    // 1. Register local builder first
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Git Builder',
      email: 'dev@github.com',
      password: 'Password123',
      role: 'BUILDER'
    });
    expect(reg.status).toBe(201);

    // 2. Same email signs in with GitHub -> links existing account
    const linked = await findOrCreateOAuthUser({
      provider: 'github',
      providerId: 'gh-999',
      email: 'dev@github.com',
      name: 'Git Builder',
      githubUrl: 'https://github.com/gitbuilder',
      headline: 'Full-stack hacker'
    });

    expect(linked.isNewUser).toBe(false);
    expect(String(linked.user._id)).toBe(reg.body.data.user._id);
    expect(linked.user.githubId).toBe('gh-999');
    expect(linked.user.githubUrl).toBe('https://github.com/gitbuilder');
    expect(linked.user.authProviders).toContain('local');
    expect(linked.user.authProviders).toContain('github');

    const totalUsers = await User.countDocuments({ email: 'dev@github.com' });
    expect(totalUsers).toBe(1);

    // 3. New GitHub organiser gets PENDING status
    const org = await findOrCreateOAuthUser({
      provider: 'github',
      providerId: 'gh-org-1',
      email: 'org@github.com',
      name: 'Org User',
      role: 'ORGANISER'
    });
    expect(org.user.role).toBe('ORGANISER');
    expect(org.user.organiserStatus).toBe('PENDING');
  });

  it('rejects banned users during OAuth sign-in', async () => {
    await User.create({
      name: 'Banned User',
      username: 'banned-oauth',
      email: 'banned@oauth.dev',
      googleId: 'g-banned',
      authProviders: ['google'],
      isBanned: true,
      banReason: 'Spam'
    });

    await expect(
      findOrCreateOAuthUser({
        provider: 'google',
        providerId: 'g-banned',
        email: 'banned@oauth.dev',
        name: 'Banned User'
      })
    ).rejects.toMatchObject({ statusCode: 403, code: 'USER_BANNED' });
  });

  it('exposes oauth status on /api/v1/config, handles unconfigured redirect, and rejects invalid CSRF state on callback', async () => {
    const cfg = await request(app).get('/api/v1/config');
    expect(cfg.status).toBe(200);
    expect(cfg.body.data.oauth).toEqual({
      google: false,
      github: false
    });

    const gStart = await request(app).get('/api/v1/auth/google?mode=login');
    expect(gStart.status).toBe(302);
    expect(gStart.headers.location).toContain('oauth_error=google_not_configured');

    const ghStart = await request(app).get('/api/v1/auth/github?mode=register');
    expect(ghStart.status).toBe(302);
    expect(ghStart.headers.location).toContain('oauth_error=github_not_configured');

    const badCallback = await request(app).get('/api/v1/auth/google/callback?code=abc&state=tampered');
    expect(badCallback.status).toBe(302);
    expect(badCallback.headers.location).toContain('oauth_error=invalid_state');
  });

  it('exchanges a single-use OAuth code for JWT and rejects replay attempts', async () => {
    const { user } = await findOrCreateOAuthUser({
      provider: 'google',
      providerId: 'google-exchange-1',
      email: 'exchange@oauth.dev',
      name: 'Exchange User'
    });

    const code = createOAuthExchangeCode(user._id);

    const ok = await request(app).post('/api/v1/auth/oauth/exchange').send({ code });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();
    expect(ok.body.data.user.email).toBe('exchange@oauth.dev');

    // Replaying the same single-use code must fail
    const replay = await request(app).post('/api/v1/auth/oauth/exchange').send({ code });
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('OAUTH_CODE_INVALID');
  });
});
