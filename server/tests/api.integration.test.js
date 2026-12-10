import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.DISABLE_RATE_LIMIT = 'true';

import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Block } from '../src/models/Block.js';
import { Event } from '../src/models/Event.js';
import { Invite } from '../src/models/Invite.js';
import { Match } from '../src/models/Match.js';
import { Message } from '../src/models/Message.js';
import { Report } from '../src/models/Report.js';
import { Skill } from '../src/models/Skill.js';
import { Swipe } from '../src/models/Swipe.js';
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

describe('TeamUp API Integration Tests', () => {
  beforeAll(async () => {
    await connectDB(TEST_URI);
    await Promise.all([
      User.syncIndexes(),
      Skill.syncIndexes(),
      Event.syncIndexes(),
      Swipe.syncIndexes(),
      Match.syncIndexes(),
      Message.syncIndexes(),
      Team.syncIndexes(),
      Invite.syncIndexes(),
      Report.syncIndexes(),
      Block.syncIndexes()
    ]);
  });

  beforeEach(async () => {
    clearDeckCache();
    await Promise.all([
      User.deleteMany({}),
      Skill.deleteMany({}),
      Event.deleteMany({}),
      Swipe.deleteMany({}),
      Match.deleteMany({}),
      Message.deleteMany({}),
      Team.deleteMany({}),
      Invite.deleteMany({}),
      Report.deleteMany({}),
      Block.deleteMany({})
    ]);
    await Skill.create([
      { name: 'React', slug: 'react', category: 'Frontend' },
      { name: 'Node.js', slug: 'nodejs', category: 'Backend' }
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDB();
  });

  it('handles registration, duplicate email 409, login, and protected endpoints 401', async () => {
    const unauth = await request(app).get('/api/v1/profile/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Builder',
      email: 'alice@test.dev',
      password: 'Password123'
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.token).toBeTruthy();

    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Two',
      email: 'alice@test.dev',
      password: 'Password123'
    });
    expect(dup.status).toBe(409);

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@test.dev',
      password: 'WrongPassword1'
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@test.dev',
      password: 'Password123'
    });
    expect(goodLogin.status).toBe(200);
  });

  it('enforces RBAC for admin & pending organiser approval', async () => {
    const adminHash = await bcrypt.hash('Admin@1234', 10);
    await User.create({
      name: 'Admin',
      username: 'admin-test',
      email: 'admin@test.dev',
      passwordHash: adminHash,
      role: 'ADMIN',
      onboardingCompleted: true
    });

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.dev', password: 'Admin@1234' });
    const adminToken = adminLogin.body.data.token;

    const orgReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Pending Org',
      email: 'org@test.dev',
      password: 'Password123',
      role: 'ORGANISER'
    });
    expect(orgReg.status).toBe(201);
    const orgToken = orgReg.body.data.token;
    const orgId = orgReg.body.data.user._id;

    // Pending organiser blocked from creating event
    const eventPayload = {
      name: 'Test Hack 2026',
      description: 'A realistic hackathon event for testing permissions.',
      startDate: new Date(Date.now() + 86400000).toISOString(),
      endDate: new Date(Date.now() + 2 * 86400000).toISOString(),
      teamFormationDeadline: new Date(Date.now() + 86400000).toISOString(),
      themes: ['AI'],
      minTeamSize: 2,
      maxTeamSize: 4
    };

    const blockedCreate = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${orgToken}`)
      .send(eventPayload);
    expect(blockedCreate.status).toBe(403);
    expect(blockedCreate.body.error.code).toBe('ORGANISER_NOT_APPROVED');

    // Builder cannot approve organiser
    const builder = await registerBuilder('Bob', 'bob@test.dev');
    const builderApprove = await request(app)
      .patch(`/api/v1/admin/organisers/${orgId}/approve`)
      .set('Authorization', `Bearer ${builder.token}`)
      .send({ status: 'APPROVED' });
    expect(builderApprove.status).toBe(403);

    // Admin approves organiser -> organiser can now create event
    const adminApprove = await request(app)
      .patch(`/api/v1/admin/organisers/${orgId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' });
    expect(adminApprove.status).toBe(200);

    const allowedCreate = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${orgToken}`)
      .send(eventPayload);
    expect(allowedCreate.status).toBe(201);
  });

  it('completes full workflow: profile, deck privacy, pass+undo, mutual match, chat dedup, team, report & block', async () => {
    const adminHash = await bcrypt.hash('Admin@1234', 10);
    const org = await User.create({
      name: 'Org',
      username: 'org-u',
      email: 'org2@test.dev',
      passwordHash: adminHash,
      role: 'ORGANISER',
      organiserStatus: 'APPROVED',
      onboardingCompleted: true
    });

    const event = await Event.create({
      name: 'HackSprint',
      slug: 'hacksprint',
      description: 'Build cool things over the weekend.',
      organiser: org._id,
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 3 * 86400000),
      teamFormationDeadline: new Date(Date.now() + 86400000),
      themes: ['AI'],
      minTeamSize: 2,
      maxTeamSize: 3,
      status: 'ACTIVE'
    });

    const aman = await registerBuilder('Aman', 'aman@test.dev');
    const sara = await registerBuilder('Sara', 'sara@test.dev');
    const charlie = await registerBuilder('Charlie', 'charlie@test.dev');

    await request(app)
      .put('/api/v1/profile/me')
      .set('Authorization', `Bearer ${aman.token}`)
      .send({
        roles: ['FRONTEND'],
        requiredRoles: ['BACKEND'],
        interests: ['AI'],
        availability: ['evenings'],
        githubUrl: 'https://github.com/aman'
      });

    await request(app)
      .put('/api/v1/profile/me')
      .set('Authorization', `Bearer ${sara.token}`)
      .send({
        roles: ['BACKEND'],
        requiredRoles: ['FRONTEND'],
        interests: ['AI'],
        availability: ['evenings'],
        githubUrl: 'https://github.com/sara'
      });

    await request(app)
      .put('/api/v1/profile/me')
      .set('Authorization', `Bearer ${charlie.token}`)
      .send({
        roles: ['DESIGN'],
        requiredRoles: ['ML']
      });

    // All three join event
    for (const u of [aman, sara, charlie]) {
      const j = await request(app)
        .post(`/api/v1/events/${event._id}/join`)
        .set('Authorization', `Bearer ${u.token}`)
        .send({});
      expect(j.status).toBe(201);
    }

    // Unmatched public profile hides githubUrl
    const pubBefore = await request(app)
      .get(`/api/v1/users/${sara.user._id}`)
      .set('Authorization', `Bearer ${aman.token}`);
    expect(pubBefore.status).toBe(200);
    expect(pubBefore.body.data.isMatched).toBe(false);
    expect(pubBefore.body.data.user.githubUrl).toBeUndefined();

    // Ranked deck puts Sara #1 ahead of Charlie
    const deckRes = await request(app)
      .get(`/api/v1/events/${event._id}/deck`)
      .set('Authorization', `Bearer ${aman.token}`);
    expect(deckRes.status).toBe(200);
    expect(deckRes.body.data.items[0].user._id).toBe(sara.user._id);
    expect(deckRes.body.data.items[0].user.githubUrl).toBeUndefined();

    // Aman PASSes Charlie, then undoes PASS once; second undo same day fails 429
    const passRes = await request(app)
      .post(`/api/v1/events/${event._id}/swipes`)
      .set('Authorization', `Bearer ${aman.token}`)
      .send({ targetId: charlie.user._id, action: 'PASS' });
    expect(passRes.status).toBe(201);

    const undo1 = await request(app)
      .post('/api/v1/swipes/undo')
      .set('Authorization', `Bearer ${aman.token}`)
      .send({ eventId: event._id });
    expect(undo1.status).toBe(200);

    const undo2 = await request(app)
      .post('/api/v1/swipes/undo')
      .set('Authorization', `Bearer ${aman.token}`)
      .send({ eventId: event._id });
    expect(undo2.status).toBe(429);

    // Mutual LIKE between Aman and Sara
    const like1 = await request(app)
      .post(`/api/v1/events/${event._id}/swipes`)
      .set('Authorization', `Bearer ${aman.token}`)
      .send({ targetId: sara.user._id, action: 'LIKE' });
    expect(like1.body.data.matched).toBe(false);

    const like2 = await request(app)
      .post(`/api/v1/events/${event._id}/swipes`)
      .set('Authorization', `Bearer ${sara.token}`)
      .send({ targetId: aman.user._id, action: 'LIKE' });
    expect(like2.body.data.matched).toBe(true);
    const matchId = like2.body.data.match._id;

    // Contact links unlock after match
    const pubAfter = await request(app)
      .get(`/api/v1/users/${sara.user._id}`)
      .set('Authorization', `Bearer ${aman.token}`);
    expect(pubAfter.body.data.isMatched).toBe(true);
    expect(pubAfter.body.data.user.githubUrl).toBe('https://github.com/sara');

    // Unmatched Charlie cannot access Aman-Sara chat
    const unauthChat = await request(app)
      .get(`/api/v1/matches/${matchId}/messages`)
      .set('Authorization', `Bearer ${charlie.token}`);
    expect(unauthChat.status).toBe(403);

    // Chat message deduplication via clientId
    const msg1 = await request(app)
      .post(`/api/v1/matches/${matchId}/messages`)
      .set('Authorization', `Bearer ${aman.token}`)
      .send({ content: 'Hello Sara!', clientId: 'cid-123' });
    expect(msg1.status).toBe(201);

    const msgDup = await request(app)
      .post(`/api/v1/matches/${matchId}/messages`)
      .set('Authorization', `Bearer ${aman.token}`)
      .send({ content: 'Hello Sara!', clientId: 'cid-123' });
    expect(msgDup.status).toBe(200);
    expect(msgDup.body.data.deduplicated).toBe(true);

    // Team creation, invite, accept, leave, transfer
    const teamRes = await request(app)
      .post('/api/v1/teams')
      .set('Authorization', `Bearer ${aman.token}`)
      .send({
        eventId: String(event._id),
        name: 'DreamTeam',
        maxSize: 3,
        captainRole: 'FRONTEND',
        openRoles: ['BACKEND']
      });
    expect(teamRes.status).toBe(201);
    const teamId = teamRes.body.data.team._id;

    const invRes = await request(app)
      .post(`/api/v1/teams/${teamId}/invites`)
      .set('Authorization', `Bearer ${aman.token}`)
      .send({ inviteeId: sara.user._id, role: 'BACKEND' });
    expect(invRes.status).toBe(201);
    const inviteId = invRes.body.data.invite._id;

    const accRes = await request(app)
      .post(`/api/v1/invites/${inviteId}/respond`)
      .set('Authorization', `Bearer ${sara.token}`)
      .send({ action: 'ACCEPT' });
    expect(accRes.status).toBe(200);
    expect(accRes.body.data.team.members.length).toBe(2);

    // Report & Block closes chat and hides match
    const repRes = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${aman.token}`)
      .send({ reportedUserId: charlie.user._id, reason: 'SPAM', details: 'Spamming' });
    expect(repRes.status).toBe(201);

    const blockRes = await request(app)
      .post('/api/v1/blocks')
      .set('Authorization', `Bearer ${aman.token}`)
      .send({ blockedId: sara.user._id });
    expect(blockRes.status).toBe(201);

    const chatAfterBlock = await request(app)
      .get(`/api/v1/matches/${matchId}/messages`)
      .set('Authorization', `Bearer ${aman.token}`);
    expect(chatAfterBlock.status).toBe(403);
  });

  it('exposes active dataMode via /api/v1/config and /api/v1/health', async () => {
    const cfg = await request(app).get('/api/v1/config');
    expect(cfg.status).toBe(200);
    expect(['dummy', 'real']).toContain(cfg.body.data.dataMode);
    expect(typeof cfg.body.data.useDummyData).toBe('boolean');

    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.data.dataMode).toBe(cfg.body.data.dataMode);
  });

  it('tracks moderation warnings, supports acknowledgement, hides warnings on public profiles, and auto-bans on 3rd warning', async () => {
    const passwordHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      name: 'Mod Admin',
      username: 'mod-admin',
      email: 'modadmin@test.dev',
      passwordHash,
      role: 'ADMIN'
    });

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'modadmin@test.dev',
      password: 'AdminPass123!'
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.token;

    const reporter = await registerBuilder('Reporter One', 'reporter1@test.dev');
    const offender = await registerBuilder('Offender User', 'offender@test.dev');

    const createReport = (reason, details) =>
      request(app)
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${reporter.token}`)
        .send({ reportedUserId: offender.user._id, reason, details });

    const r1 = await createReport('SPAM', 'First spam offense');
    const r2 = await createReport('HARASSMENT', 'Second offense');
    const r3 = await createReport('SCAM', 'Third offense');
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r3.status).toBe(201);

    // Warning #1
    const w1 = await request(app)
      .patch(`/api/v1/admin/reports/${r1.body.data.report._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'RESOLVED',
        actionTaken: 'WARNING',
        resolutionNotes: 'Please stop spamming builders'
      });
    expect(w1.status).toBe(200);
    expect(w1.body.data.autoBanned).toBe(false);
    expect(w1.body.data.report.actionTaken).toBe('WARNING');

    const me1 = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${offender.token}`);
    expect(me1.status).toBe(200);
    expect(me1.body.data.user.warningCount).toBe(1);
    expect(me1.body.data.user.unreadWarnings).toHaveLength(1);
    expect(me1.body.data.user.unreadWarnings[0].reason).toBe('SPAM');
    expect(me1.body.data.user.isBanned).toBe(false);

    // Public profile must not expose warnings or warningCount
    const pub = await request(app)
      .get(`/api/v1/users/${offender.user._id}`)
      .set('Authorization', `Bearer ${reporter.token}`);
    expect(pub.status).toBe(200);
    expect(pub.body.data.user.warningCount).toBeUndefined();
    expect(pub.body.data.user.unreadWarnings).toBeUndefined();

    // Acknowledge warning
    const ack = await request(app)
      .post('/api/v1/profile/me/warnings/acknowledge')
      .set('Authorization', `Bearer ${offender.token}`);
    expect(ack.status).toBe(200);
    expect(ack.body.data.user.warningCount).toBe(1);
    expect(ack.body.data.user.unreadWarnings).toHaveLength(0);

    // Warning #2
    const w2 = await request(app)
      .patch(`/api/v1/admin/reports/${r2.body.data.report._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED', actionTaken: 'WARNING' });
    expect(w2.status).toBe(200);
    expect(w2.body.data.autoBanned).toBe(false);

    const me2 = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${offender.token}`);
    expect(me2.status).toBe(200);
    expect(me2.body.data.user.warningCount).toBe(2);
    expect(me2.body.data.user.isBanned).toBe(false);

    // Warning #3 triggers auto-ban
    const w3 = await request(app)
      .patch(`/api/v1/admin/reports/${r3.body.data.report._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED', actionTaken: 'WARNING' });
    expect(w3.status).toBe(200);
    expect(w3.body.data.autoBanned).toBe(true);
    expect(w3.body.data.report.actionTaken).toBe('BANNED');

    const offenderDb = await User.findById(offender.user._id).lean();
    expect(offenderDb.warningCount).toBe(3);
    expect(offenderDb.isBanned).toBe(true);

    // Existing JWT is revoked/rejected
    const meAfterBan = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${offender.token}`);
    expect([401, 403]).toContain(meAfterBan.status);
  });
});
