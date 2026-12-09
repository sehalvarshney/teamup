import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.DISABLE_RATE_LIMIT = 'true';

import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Event } from '../src/models/Event.js';
import { Invite } from '../src/models/Invite.js';
import { Match } from '../src/models/Match.js';
import { Swipe } from '../src/models/Swipe.js';
import { Team } from '../src/models/Team.js';
import { User } from '../src/models/User.js';
import { clearDeckCache } from '../src/services/deckCache.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/teamup_test';

async function registerUser(name, email, role = 'BUILDER') {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123',
    role
  });
  return { user: res.body.data.user, token: res.body.data.token };
}

describe('TeamUp Concurrency & Race-Condition Tests', () => {
  beforeAll(async () => {
    await connectDB(TEST_URI);
    await Promise.all([
      User.syncIndexes(),
      Event.syncIndexes(),
      Swipe.syncIndexes(),
      Match.syncIndexes(),
      Team.syncIndexes(),
      Invite.syncIndexes()
    ]);
  });

  beforeEach(async () => {
    clearDeckCache();
    await Promise.all([
      User.deleteMany({}),
      Event.deleteMany({}),
      Swipe.deleteMany({}),
      Match.deleteMany({}),
      Team.deleteMany({}),
      Invite.deleteMany({})
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDB();
  });

  it('creates exactly ONE match document under simultaneous mutual LIKEs', async () => {
    const org = await User.create({
      name: 'Org',
      username: 'org-conc',
      email: 'org@conc.dev',
      passwordHash: 'hash',
      role: 'ORGANISER',
      organiserStatus: 'APPROVED'
    });

    const userA = await registerUser('Builder A', 'a@conc.dev');
    const userB = await registerUser('Builder B', 'b@conc.dev');

    const event = await Event.create({
      name: 'Concurrency Hack',
      slug: 'concurrency-hack',
      description: 'Testing simultaneous mutual likes',
      organiser: org._id,
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 2 * 86400000),
      teamFormationDeadline: new Date(Date.now() + 86400000),
      themes: ['AI'],
      minTeamSize: 2,
      maxTeamSize: 4,
      status: 'ACTIVE',
      participants: [{ user: userA.user._id }, { user: userB.user._id }]
    });

    // Fire both LIKE requests simultaneously
    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/v1/events/${event._id}/swipes`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ targetId: userB.user._id, action: 'LIKE' }),
      request(app)
        .post(`/api/v1/events/${event._id}/swipes`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({ targetId: userA.user._id, action: 'LIKE' })
    ]);

    expect([200, 201]).toContain(resA.status);
    expect([200, 201]).toContain(resB.status);

    const matches = await Match.find({ eventId: event._id }).lean();
    expect(matches.length).toBe(1);
    expect(matches[0].users.map(String).sort()).toEqual(
      [String(userA.user._id), String(userB.user._id)].sort()
    );
  });

  it('allows only ONE user to claim the final team seat when two invitees accept concurrently', async () => {
    const org = await User.create({
      name: 'Org2',
      username: 'org-conc2',
      email: 'org2@conc.dev',
      passwordHash: 'hash',
      role: 'ORGANISER',
      organiserStatus: 'APPROVED'
    });

    const captain = await registerUser('Captain', 'cap@conc.dev');
    const userB = await registerUser('Invitee B', 'invb@conc.dev');
    const userC = await registerUser('Invitee C', 'invc@conc.dev');

    const event = await Event.create({
      name: 'Capacity Hack',
      slug: 'capacity-hack',
      description: 'Testing atomic final team seat',
      organiser: org._id,
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 2 * 86400000),
      teamFormationDeadline: new Date(Date.now() + 86400000),
      themes: ['FinTech'],
      minTeamSize: 2,
      maxTeamSize: 2,
      status: 'ACTIVE',
      participants: [
        { user: captain.user._id },
        { user: userB.user._id },
        { user: userC.user._id }
      ]
    });

    // Seed active matches so captain can invite both B and C
    const pairAB = [String(captain.user._id), String(userB.user._id)].sort();
    const pairAC = [String(captain.user._id), String(userC.user._id)].sort();
    await Match.create([
      {
        eventId: event._id,
        users: pairAB,
        pairKey: `${event._id}:${pairAB[0]}:${pairAB[1]}`,
        status: 'ACTIVE'
      },
      {
        eventId: event._id,
        users: pairAC,
        pairKey: `${event._id}:${pairAC[0]}:${pairAC[1]}`,
        status: 'ACTIVE'
      }
    ]);

    const teamRes = await request(app)
      .post('/api/v1/teams')
      .set('Authorization', `Bearer ${captain.token}`)
      .send({
        eventId: String(event._id),
        name: 'TwoSeatSquad',
        maxSize: 2,
        captainRole: 'FRONTEND',
        openRoles: ['BACKEND']
      });
    expect(teamRes.status).toBe(201);
    const teamId = teamRes.body.data.team._id;

    const [invB, invC] = await Promise.all([
      request(app)
        .post(`/api/v1/teams/${teamId}/invites`)
        .set('Authorization', `Bearer ${captain.token}`)
        .send({ inviteeId: userB.user._id, role: 'BACKEND' }),
      request(app)
        .post(`/api/v1/teams/${teamId}/invites`)
        .set('Authorization', `Bearer ${captain.token}`)
        .send({ inviteeId: userC.user._id, role: 'BACKEND' })
    ]);

    expect(invB.status).toBe(201);
    expect(invC.status).toBe(201);

    // Both invitees accept the LAST remaining seat simultaneously!
    const [accB, accC] = await Promise.all([
      request(app)
        .post(`/api/v1/invites/${invB.body.data.invite._id}/respond`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({ action: 'ACCEPT' }),
      request(app)
        .post(`/api/v1/invites/${invC.body.data.invite._id}/respond`)
        .set('Authorization', `Bearer ${userC.token}`)
        .send({ action: 'ACCEPT' })
    ]);

    const statuses = [accB.status, accC.status].sort();
    expect(statuses).toEqual([200, 409]);

    const loser = accB.status === 409 ? accB : accC;
    expect(loser.body.error.code).toBe('TEAM_FULL');

    const updatedTeam = await Team.findById(teamId).lean();
    expect(updatedTeam.members.length).toBe(2);
    expect(updatedTeam.status).toBe('FULL');
  });
});
