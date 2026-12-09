import bcrypt from 'bcryptjs';
import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.DISABLE_RATE_LIMIT = 'true';

import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createLimiter } from '../src/middleware/rateLimit.js';
import { Block } from '../src/models/Block.js';
import { Event } from '../src/models/Event.js';
import { Match } from '../src/models/Match.js';
import { Skill } from '../src/models/Skill.js';
import { Team } from '../src/models/Team.js';
import { User } from '../src/models/User.js';
import { clearDeckCache } from '../src/services/deckCache.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/teamup_test';

async function registerBuilder(name, email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123',
    role: 'BUILDER'
  });
  return { user: res.body.data.user, token: res.body.data.token };
}

describe('Phase 3 Pre-Production Security Audit Tests', () => {
  beforeAll(async () => {
    await connectDB(TEST_URI);
    await Promise.all([
      User.syncIndexes(),
      Skill.syncIndexes(),
      Event.syncIndexes(),
      Match.syncIndexes(),
      Team.syncIndexes(),
      Block.syncIndexes()
    ]);
  });

  beforeEach(async () => {
    clearDeckCache();
    await Promise.all([
      User.deleteMany({}),
      Skill.deleteMany({}),
      Event.deleteMany({}),
      Match.deleteMany({}),
      Team.deleteMany({}),
      Block.deleteMany({})
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDB();
  });

  it('rejects unauthenticated access to all protected routes (401)', async () => {
    const endpoints = [
      ['get', '/api/v1/profile/me'],
      ['put', '/api/v1/profile/me'],
      ['get', '/api/v1/matches'],
      ['get', '/api/v1/teams'],
      ['get', '/api/v1/admin/stats'],
      ['post', '/api/v1/reports']
    ];

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
    }
  });

  it('blocks NoSQL injection payloads on login, event search, and admin queries', async () => {
    await registerBuilder('Victim', 'victim@sec.dev');

    const sqliLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: { $ne: null },
        password: { $ne: null }
      });
    expect(sqliLogin.status).toBe(400);

    // ReDoS / unsafe regex payload in search must be escaped and never crash
    const redosRes = await request(app).get('/api/v1/events').query({ search: '((a+)+)$' });
    expect(redosRes.status).toBe(200);

    // Admin query operator injection must be stripped by mongoSanitizeMiddleware
    const adminHash = await bcrypt.hash('Admin@1234', 10);
    await User.create({
      name: 'Admin',
      username: 'sec-admin',
      email: 'admin@sec.dev',
      passwordHash: adminHash,
      role: 'ADMIN',
      onboardingCompleted: true
    });
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@sec.dev', password: 'Admin@1234' });
    const adminToken = adminLogin.body.data.token;

    const adminUsers = await request(app)
      .get('/api/v1/admin/users?role[$ne]=ADMIN')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminUsers.status).toBe(200);
    expect(adminUsers.body.data.users.length).toBe(2);
  });

  it('prevents mass assignment and role escalation on register & profile update', async () => {
    const adminReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Hacker',
      email: 'hacker@sec.dev',
      password: 'Password123',
      role: 'ADMIN'
    });
    expect(adminReg.status).toBe(400);

    const builder = await registerBuilder('Normal Builder', 'normal@sec.dev');

    const escalate = await request(app)
      .put('/api/v1/profile/me')
      .set('Authorization', `Bearer ${builder.token}`)
      .send({
        headline: 'Legit update',
        role: 'ADMIN',
        organiserStatus: 'APPROVED',
        isBanned: true,
        tokenVersion: 99
      });
    expect(escalate.status).toBe(200);
    expect(escalate.body.data.user.role).toBe('BUILDER');
    expect(escalate.body.data.user.organiserStatus).toBe('NONE');
    expect(escalate.body.data.user.isBanned).toBe(false);

    const dbUser = await User.findById(builder.user._id).lean();
    expect(dbUser.role).toBe('BUILDER');
    expect(dbUser.tokenVersion).toBe(0);
  });

  it('prevents IDOR on team details, team join-requests, and private match chat', async () => {
    const org = await User.create({
      name: 'Org',
      username: 'sec-org',
      email: 'org@sec.dev',
      passwordHash: 'hash',
      role: 'ORGANISER',
      organiserStatus: 'APPROVED'
    });

    const captain = await registerBuilder('Captain', 'cap@sec.dev');
    const outsider = await registerBuilder('Outsider', 'out@sec.dev');
    const blockedParticipant = await registerBuilder('Blocked', 'blk@sec.dev');

    const event = await Event.create({
      name: 'Security Hack',
      slug: 'security-hack',
      description: 'Testing IDOR boundaries cleanly.',
      organiser: org._id,
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 2 * 86400000),
      teamFormationDeadline: new Date(Date.now() + 86400000),
      themes: ['Cybersecurity'],
      minTeamSize: 2,
      maxTeamSize: 4,
      status: 'ACTIVE',
      participants: [{ user: captain.user._id }, { user: blockedParticipant.user._id }]
    });

    const teamRes = await request(app)
      .post('/api/v1/teams')
      .set('Authorization', `Bearer ${captain.token}`)
      .send({
        eventId: String(event._id),
        name: 'SecTeam',
        maxSize: 3,
        captainRole: 'BACKEND'
      });
    expect(teamRes.status).toBe(201);
    const teamId = teamRes.body.data.team._id;

    // Non-participant cannot inspect team or send join request
    const idorTeamView = await request(app)
      .get(`/api/v1/teams/${teamId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(idorTeamView.status).toBe(403);

    const idorJoinReq = await request(app)
      .post(`/api/v1/teams/${teamId}/join-requests`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ role: 'FRONTEND' });
    expect(idorJoinReq.status).toBe(403);

    // Captain blocks blockedParticipant -> blockedParticipant can no longer view team or send join request
    await request(app)
      .post('/api/v1/blocks')
      .set('Authorization', `Bearer ${captain.token}`)
      .send({ blockedId: blockedParticipant.user._id });

    const blockedTeamView = await request(app)
      .get(`/api/v1/teams/${teamId}`)
      .set('Authorization', `Bearer ${blockedParticipant.token}`);
    expect(blockedTeamView.status).toBe(403);

    const blockedJoinReq = await request(app)
      .post(`/api/v1/teams/${teamId}/join-requests`)
      .set('Authorization', `Bearer ${blockedParticipant.token}`)
      .send({ role: 'FRONTEND' });
    expect(blockedJoinReq.status).toBe(403);

    // Outsider cannot read private match messages
    const pair = [String(captain.user._id), String(blockedParticipant.user._id)].sort();
    const match = await Match.create({
      eventId: event._id,
      users: pair,
      pairKey: `${event._id}:${pair[0]}:${pair[1]}`,
      status: 'ACTIVE'
    });
    const chatIdor = await request(app)
      .get(`/api/v1/matches/${match._id}/messages`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(chatIdor.status).toBe(403);
  });

  it('revokes JWT server-side on logout and rejects invalid inputs / XSS URLs', async () => {
    const builder = await registerBuilder('Session User', 'session@sec.dev');

    // Invalid javascript: URL rejected by Zod validation
    const badUrl = await request(app)
      .put('/api/v1/profile/me')
      .set('Authorization', `Bearer ${builder.token}`)
      .send({ githubUrl: 'javascript:alert(1)' });
    expect(badUrl.status).toBe(400);

    // Logout revokes tokenVersion server-side
    const out = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${builder.token}`);
    expect(out.status).toBe(200);

    const reused = await request(app)
      .get('/api/v1/profile/me')
      .set('Authorization', `Bearer ${builder.token}`);
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('TOKEN_REVOKED');
  });

  it('triggers HTTP 429 rate limiting when request threshold is exceeded', async () => {
    const limitedApp = express();
    const strictLimiter = createLimiter({
      windowMs: 60 * 1000,
      max: 3,
      code: 'RATE_LIMIT_AUTH',
      message: 'Too many requests',
      forceEnable: true
    });
    limitedApp.post('/login', strictLimiter, (_req, res) => res.json({ ok: true }));

    for (let i = 0; i < 3; i += 1) {
      const ok = await request(limitedApp).post('/login');
      expect(ok.status).toBe(200);
    }
    const blocked = await request(limitedApp).post('/login');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMIT_AUTH');
  });

  it('allows admins to see inactive skills via optionalAuth on GET /api/v1/skills?all=true', async () => {
    await Skill.create([
      { name: 'React', slug: 'react', category: 'Frontend', isActive: true },
      { name: 'LegacyFlash', slug: 'legacyflash', category: 'Other', isActive: false }
    ]);

    const pub = await request(app).get('/api/v1/skills?all=true');
    expect(pub.status).toBe(200);
    expect(pub.body.data.skills.length).toBe(1);

    const adminHash = await bcrypt.hash('Admin@1234', 10);
    await User.create({
      name: 'Admin',
      username: 'skill-admin',
      email: 'skilladmin@sec.dev',
      passwordHash: adminHash,
      role: 'ADMIN',
      onboardingCompleted: true
    });
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'skilladmin@sec.dev', password: 'Admin@1234' });

    const adm = await request(app)
      .get('/api/v1/skills?all=true')
      .set('Authorization', `Bearer ${login.body.data.token}`);
    expect(adm.status).toBe(200);
    expect(adm.body.data.skills.length).toBe(2);
  });
});
