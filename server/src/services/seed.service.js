import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { Block } from '../models/Block.js';
import { Event } from '../models/Event.js';
import { Invite } from '../models/Invite.js';
import { JoinRequest } from '../models/JoinRequest.js';
import { Match } from '../models/Match.js';
import { Message } from '../models/Message.js';
import { Report } from '../models/Report.js';
import { Skill } from '../models/Skill.js';
import { Swipe } from '../models/Swipe.js';
import { Team } from '../models/Team.js';
import { User } from '../models/User.js';
import { AVAILABILITY_SLOTS, BUILDER_ROLES, INTEREST_OPTIONS } from '../utils/constants.js';
import { calculateCompatibility } from './score.js';
import { buildPairKey } from './swipe.service.js';

export const SKILL_SEED = [
  { name: 'JavaScript', slug: 'javascript', category: 'Language' },
  { name: 'TypeScript', slug: 'typescript', category: 'Language' },
  { name: 'React', slug: 'react', category: 'Frontend' },
  { name: 'Next.js', slug: 'nextjs', category: 'Frontend' },
  { name: 'Tailwind CSS', slug: 'tailwind-css', category: 'Frontend' },
  { name: 'Node.js', slug: 'nodejs', category: 'Backend' },
  { name: 'Express', slug: 'express', category: 'Backend' },
  { name: 'MongoDB', slug: 'mongodb', category: 'Database' },
  { name: 'PostgreSQL', slug: 'postgresql', category: 'Database' },
  { name: 'SQL', slug: 'sql', category: 'Database' },
  { name: 'Python', slug: 'python', category: 'Language' },
  { name: 'Java', slug: 'java', category: 'Language' },
  { name: 'C++', slug: 'cpp', category: 'Language' },
  { name: 'Machine Learning', slug: 'machine-learning', category: 'AI/ML' },
  { name: 'Deep Learning', slug: 'deep-learning', category: 'AI/ML' },
  { name: 'PyTorch', slug: 'pytorch', category: 'AI/ML' },
  { name: 'Figma', slug: 'figma', category: 'Design' },
  { name: 'UI/UX', slug: 'ui-ux', category: 'Design' },
  { name: 'Flutter', slug: 'flutter', category: 'Mobile' },
  { name: 'React Native', slug: 'react-native', category: 'Mobile' },
  { name: 'Docker', slug: 'docker', category: 'Cloud/DevOps' },
  { name: 'AWS', slug: 'aws', category: 'Cloud/DevOps' },
  { name: 'Git', slug: 'git', category: 'Tools' },
  { name: 'GraphQL', slug: 'graphql', category: 'Backend' },
  { name: 'Redis', slug: 'redis', category: 'Database' }
];

const FIRST_NAMES = [
  'Aarav', 'Diya', 'Rohan', 'Meera', 'Kabir', 'Ananya', 'Vivaan', 'Ishita',
  'Arjun', 'Neha', 'Siddharth', 'Priya', 'Karan', 'Tanya', 'Dev', 'Riya',
  'Aditya', 'Kavya', 'Nikhil', 'Shruti', 'Pranav', 'Pooja', 'Harsh', 'Sneha',
  'Yash', 'Aditi', 'Manav', 'Nandini', 'Rahul', 'Simran'
];

const LAST_NAMES = [
  'Sharma', 'Patel', 'Verma', 'Rao', 'Nair', 'Gupta', 'Mehta', 'Singh',
  'Joshi', 'Kapoor', 'Iyer', 'Kulkarni', 'Malhotra', 'Chopra', 'Reddy', 'Bose'
];

const COLLEGES = [
  'GLA University',
  'IIIT Hyderabad',
  'IIT Delhi',
  'BITS Pilani',
  'VIT Vellore',
  'NIT Surathkal',
  'DTU Delhi',
  'MIT Manipal'
];

const CITIES = ['Mathura', 'Bengaluru', 'Hyderabad', 'Delhi', 'Mumbai', 'Pune', 'Chennai', 'Remote'];

const COMPLEMENT_MAP = {
  FRONTEND: ['BACKEND', 'DESIGN', 'ML'],
  BACKEND: ['FRONTEND', 'DESIGN', 'DEVOPS'],
  FULLSTACK: ['ML', 'DESIGN', 'PITCH/PM'],
  ML: ['FRONTEND', 'BACKEND', 'DESIGN'],
  DESIGN: ['FRONTEND', 'BACKEND', 'MOBILE'],
  MOBILE: ['BACKEND', 'DESIGN', 'ML'],
  DEVOPS: ['FULLSTACK', 'BACKEND', 'FRONTEND'],
  'PITCH/PM': ['FULLSTACK', 'ML', 'DESIGN']
};

const ROLE_SKILL_MAP = {
  FRONTEND: ['JavaScript', 'TypeScript', 'React', 'Tailwind CSS', 'Next.js'],
  BACKEND: ['Node.js', 'Express', 'MongoDB', 'PostgreSQL', 'SQL'],
  FULLSTACK: ['React', 'Node.js', 'MongoDB', 'TypeScript', 'Git'],
  ML: ['Python', 'Machine Learning', 'Deep Learning', 'PyTorch', 'SQL'],
  DESIGN: ['Figma', 'UI/UX', 'React', 'Tailwind CSS'],
  MOBILE: ['Flutter', 'React Native', 'JavaScript', 'Git'],
  DEVOPS: ['Docker', 'AWS', 'Git', 'Node.js'],
  'PITCH/PM': ['Figma', 'UI/UX', 'Python', 'SQL']
};

/**
 * Ensures real-mode essentials (skills taxonomy + configured ADMIN user)
 * without deleting or overwriting any existing real user data.
 */
export async function seedEssentials() {
  for (const sk of SKILL_SEED) {
    await Skill.updateOne(
      { slug: sk.slug },
      { $setOnInsert: { ...sk, isActive: true } },
      { upsert: true }
    );
  }

  const adminHash = await bcrypt.hash(env.adminPassword, 10);
  const existingAdmin = await User.findOne({ email: env.adminEmail });

  if (existingAdmin) {
    existingAdmin.role = 'ADMIN';
    existingAdmin.organiserStatus = 'NONE';
    existingAdmin.isBanned = false;
    existingAdmin.onboardingCompleted = true;
    existingAdmin.passwordHash = adminHash;
    if (!Array.isArray(existingAdmin.authProviders)) {
      existingAdmin.authProviders = ['local'];
    } else if (!existingAdmin.authProviders.includes('local')) {
      existingAdmin.authProviders.push('local');
    }
    await existingAdmin.save();
  } else {
    const baseUsername =
      env.adminEmail
        .split('@')[0]
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .slice(0, 24) || 'teamup-admin';
    let username = baseUsername;
    let suffix = 1;
    while (await User.exists({ username })) {
      username = `${baseUsername}-${suffix}`;
      suffix += 1;
    }

    await User.create({
      name: env.adminName,
      username,
      email: env.adminEmail,
      passwordHash: adminHash,
      authProviders: ['local'],
      role: 'ADMIN',
      organiserStatus: 'NONE',
      headline: 'Platform Safety & Operations Administrator',
      onboardingCompleted: true
    });
  }

  // Remove legacy default demo admin when a custom ADMIN_EMAIL is configured
  if (env.adminEmail !== 'admin@teamup.dev') {
    await User.deleteOne({ email: 'admin@teamup.dev', role: 'ADMIN' });
  }
}

/**
 * Seeds full dummy dataset into the active dummy DB.
 * When reset=false (server startup), skips seeding if builders already exist.
 */
export async function seedDummyData({ reset = false } = {}) {
  if (!reset) {
    const existingBuilders = await User.countDocuments({ role: 'BUILDER' });
    if (existingBuilders > 0) {
      return { skipped: true, reason: 'Dummy dataset already present' };
    }
  }

  await Promise.all([
    User.deleteMany({}),
    Skill.deleteMany({}),
    Event.deleteMany({}),
    Swipe.deleteMany({}),
    Match.deleteMany({}),
    Message.deleteMany({}),
    Team.deleteMany({}),
    Invite.deleteMany({}),
    JoinRequest.deleteMany({}),
    Report.deleteMany({}),
    Block.deleteMany({})
  ]);

  const createdSkills = await Skill.insertMany(SKILL_SEED);
  const skillByName = new Map(createdSkills.map((s) => [s.name, s]));

  const [adminHash, organiserHash, builderHash] = await Promise.all([
    bcrypt.hash('Admin@1234', 10),
    bcrypt.hash('Organiser@1234', 10),
    bcrypt.hash('Builder@1234', 10)
  ]);

  const admin = await User.create({
    name: 'TeamUp Admin',
    username: 'teamup-admin',
    email: 'admin@teamup.dev',
    passwordHash: adminHash,
    role: 'ADMIN',
    organiserStatus: 'NONE',
    headline: 'Platform Safety & Operations Administrator',
    onboardingCompleted: true
  });

  const approvedOrganiser = await User.create({
    name: 'HackNova Organiser',
    username: 'hacknova-org',
    email: 'organiser@teamup.dev',
    passwordHash: organiserHash,
    role: 'ORGANISER',
    organiserStatus: 'APPROVED',
    headline: 'Lead Hackathon Coordinator at HackNova',
    college: 'IIIT Hyderabad',
    city: 'Hyderabad',
    onboardingCompleted: true
  });

  await User.create({
    name: 'Pending Campus Organiser',
    username: 'pending-org',
    email: 'pending.org@teamup.dev',
    passwordHash: organiserHash,
    role: 'ORGANISER',
    organiserStatus: 'PENDING',
    headline: 'Campus Tech Club Lead (Awaiting Approval)',
    college: 'DTU Delhi',
    city: 'Delhi',
    onboardingCompleted: true
  });

  const pickSkills = (role, offset) => {
    const names = ROLE_SKILL_MAP[role] || ['JavaScript', 'Git', 'Python'];
    return names.map((n, idx) => ({
      skill: skillByName.get(n)?._id,
      name: n,
      level: ((offset + idx) % 3) + 3
    }));
  };

  const buildersPayload = [
    {
      name: 'Aman Verma',
      username: 'aman-verma',
      email: 'aman@teamup.dev',
      passwordHash: builderHash,
      role: 'BUILDER',
      headline: 'React & Next.js Frontend Engineer building clean UX',
      roles: ['FRONTEND'],
      requiredRoles: ['BACKEND', 'DESIGN'],
      skills: pickSkills('FRONTEND', 0),
      interests: ['AI', 'EdTech'],
      availability: ['evenings', 'weekends'],
      experienceLevel: 2,
      college: 'GLA University',
      city: 'Mathura',
      githubUrl: 'https://github.com/aman-demo',
      linkedinUrl: 'https://linkedin.com/in/aman-demo',
      portfolioUrl: 'https://aman.dev',
      buildingGoal: 'An AI adaptive tutor with interactive visual coding labs',
      onboardingCompleted: true
    },
    {
      name: 'Sara Khan',
      username: 'sara-khan',
      email: 'sara@teamup.dev',
      passwordHash: builderHash,
      role: 'BUILDER',
      headline: 'Backend Architect — Node.js, MongoDB & scalable APIs',
      roles: ['BACKEND'],
      requiredRoles: ['FRONTEND'],
      skills: pickSkills('BACKEND', 1),
      interests: ['AI', 'HealthTech'],
      availability: ['evenings'],
      experienceLevel: 3,
      college: 'GLA University',
      city: 'Mathura',
      githubUrl: 'https://github.com/sara-demo',
      linkedinUrl: 'https://linkedin.com/in/sara-demo',
      portfolioUrl: 'https://sara.dev',
      buildingGoal: 'Real-time healthcare triage API with LLM summaries',
      onboardingCompleted: true
    }
  ];

  for (let i = 2; i < 150; i += 1) {
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = LAST_NAMES[Math.floor(i / FIRST_NAMES.length) % LAST_NAMES.length];
    const primaryRole = BUILDER_ROLES[i % BUILDER_ROLES.length];
    const secondaryRole = i % 3 === 0 ? BUILDER_ROLES[(i + 2) % BUILDER_ROLES.length] : null;
    const roles = secondaryRole && secondaryRole !== primaryRole ? [primaryRole, secondaryRole] : [primaryRole];
    const requiredRoles = COMPLEMENT_MAP[primaryRole].slice(0, 2);

    const interest1 = INTEREST_OPTIONS[i % INTEREST_OPTIONS.length];
    const interest2 = INTEREST_OPTIONS[(i + 3) % INTEREST_OPTIONS.length];
    const avail1 = AVAILABILITY_SLOTS[i % AVAILABILITY_SLOTS.length];
    const avail2 = AVAILABILITY_SLOTS[(i + 2) % AVAILABILITY_SLOTS.length];

    buildersPayload.push({
      name: `${first} ${last}`,
      username: `${first.toLowerCase()}-${last.toLowerCase()}-${i}`,
      email: `builder${i}@teamup.dev`,
      passwordHash: builderHash,
      role: 'BUILDER',
      headline: `${primaryRole} specialist passionate about ${interest1} & ${interest2}`,
      roles,
      requiredRoles,
      skills: pickSkills(primaryRole, i),
      interests: Array.from(new Set([interest1, interest2])),
      availability: Array.from(new Set([avail1, avail2])),
      experienceLevel: (i % 4) + 1,
      college: COLLEGES[i % COLLEGES.length],
      city: CITIES[i % CITIES.length],
      githubUrl: `https://github.com/${first.toLowerCase()}-${i}`,
      linkedinUrl: `https://linkedin.com/in/${first.toLowerCase()}-${i}`,
      buildingGoal: `Shipping a ${interest1} solution for demo day`,
      onboardingCompleted: true
    });
  }

  const builders = await User.insertMany(buildersPayload);
  const aman = builders[0];
  const sara = builders[1];

  const now = Date.now();
  const event1Participants = builders.slice(0, 120).map((b, idx) => ({
    user: b._id,
    requiredRoles: b.requiredRoles,
    pitch: idx === 0 ? 'Building an AI classroom co-pilot!' : '',
    joinedAt: new Date(now - (120 - idx) * 60000)
  }));

  const event2Participants = builders
    .filter((_, idx) => idx === 0 || idx >= 50)
    .slice(0, 95)
    .map((b, idx) => ({
      user: b._id,
      requiredRoles: b.requiredRoles,
      pitch: '',
      joinedAt: new Date(now - (95 - idx) * 60000)
    }));

  const [event1, event2] = await Event.create([
    {
      name: 'HackNova 2026 — AI & Future of Work',
      slug: 'hacknova-2026',
      description:
        'A 48-hour flagship hackathon bringing together frontend engineers, backend architects, ML researchers, and product designers to build practical AI applications.',
      organiser: approvedOrganiser._id,
      startDate: new Date(now + 5 * 86400000),
      endDate: new Date(now + 7 * 86400000),
      teamFormationDeadline: new Date(now + 4 * 86400000),
      themes: ['AI', 'EdTech', 'HealthTech', 'DevTools'],
      minTeamSize: 2,
      maxTeamSize: 4,
      location: 'Hybrid — GLA & Online',
      status: 'ACTIVE',
      participants: event1Participants
    },
    {
      name: 'BuildForGood Global Sprint',
      slug: 'buildforgood-global-sprint',
      description:
        'A weekend civic & climate innovation sprint focused on FinTech inclusion, ClimateTech, and accessible public infrastructure.',
      organiser: approvedOrganiser._id,
      startDate: new Date(now + 18 * 86400000),
      endDate: new Date(now + 20 * 86400000),
      teamFormationDeadline: new Date(now + 16 * 86400000),
      themes: ['ClimateTech', 'FinTech', 'Social Impact', 'Open Source'],
      minTeamSize: 2,
      maxTeamSize: 4,
      location: 'Remote Worldwide',
      status: 'UPCOMING',
      participants: event2Participants
    }
  ]);

  const matchPairs = [
    [builders[0], builders[2], event1],
    [builders[0], builders[3], event1],
    [builders[1], builders[4], event1]
  ];
  for (let m = 5; m < 22; m += 1) {
    matchPairs.push([builders[m], builders[m + 20], m % 2 === 0 ? event1 : event2]);
  }

  let matchCount = 0;
  for (const [uA, uB, ev] of matchPairs) {
    const { sortedIds, pairKey } = buildPairKey(ev._id, uA._id, uB._id);
    const comp = calculateCompatibility(uA, uB);

    await Swipe.create([
      { eventId: ev._id, swiperId: uA._id, targetId: uB._id, action: 'LIKE' },
      { eventId: ev._id, swiperId: uB._id, targetId: uA._id, action: 'LIKE' }
    ]);

    const matchDoc = await Match.create({
      eventId: ev._id,
      users: sortedIds,
      pairKey,
      compatibilityScore: comp.totalScore,
      compatibilityBreakdown: comp.breakdown,
      status: 'ACTIVE',
      lastMessageAt: new Date(now - matchCount * 120000),
      lastMessagePreview: 'Sounds great! Let us sync on our hackathon idea tonight.'
    });

    await Message.create([
      {
        matchId: matchDoc._id,
        senderId: uA._id,
        content: `Hey ${uB.name.split(' ')[0]}! Loved your stack for ${ev.name}.`,
        clientId: `seed-${matchDoc._id}-1`,
        readBy: [
          { userId: uA._id, readAt: new Date(now - 300000) },
          { userId: uB._id, readAt: new Date(now - 240000) }
        ],
        createdAt: new Date(now - 300000)
      },
      {
        matchId: matchDoc._id,
        senderId: uB._id,
        content: 'Sounds great! Let us sync on our hackathon idea tonight.',
        clientId: `seed-${matchDoc._id}-2`,
        readBy: [{ userId: uB._id, readAt: new Date(now - 180000) }],
        createdAt: new Date(now - 180000)
      }
    ]);
    matchCount += 1;
  }

  const teamConfigs = [
    {
      event: event1,
      name: 'Alpha Stack',
      captain: builders[2],
      members: [{ user: builders[2], role: builders[2].roles[0] }],
      maxSize: 4,
      openRoles: ['FRONTEND', 'DESIGN', 'ML'],
      status: 'FORMING'
    },
    {
      event: event1,
      name: 'PulseAI Squad',
      captain: builders[3],
      members: [
        { user: builders[3], role: builders[3].roles[0] },
        { user: builders[4], role: builders[4].roles[0] }
      ],
      maxSize: 2,
      openRoles: [],
      status: 'FULL'
    },
    {
      event: event1,
      name: 'CodeCrafters',
      captain: builders[5],
      members: [
        { user: builders[5], role: builders[5].roles[0] },
        { user: builders[6], role: builders[6].roles[0] },
        { user: builders[7], role: builders[7].roles[0] }
      ],
      maxSize: 4,
      openRoles: ['DESIGN'],
      status: 'FORMING'
    },
    {
      event: event1,
      name: 'Quantum Builders',
      captain: builders[8],
      members: [
        { user: builders[8], role: builders[8].roles[0] },
        { user: builders[9], role: builders[9].roles[0] },
        { user: builders[10], role: builders[10].roles[0] },
        { user: builders[11], role: builders[11].roles[0] }
      ],
      maxSize: 4,
      openRoles: [],
      status: 'LOCKED'
    },
    {
      event: event1,
      name: 'PixelForge',
      captain: builders[12],
      members: [
        { user: builders[12], role: builders[12].roles[0] },
        { user: builders[13], role: builders[13].roles[0] }
      ],
      maxSize: 3,
      openRoles: ['BACKEND'],
      status: 'FORMING'
    },
    {
      event: event2,
      name: 'GreenGrid',
      captain: builders[55],
      members: [
        { user: builders[55], role: builders[55].roles[0] },
        { user: builders[56], role: builders[56].roles[0] }
      ],
      maxSize: 4,
      openRoles: ['ML', 'DESIGN'],
      status: 'FORMING'
    },
    {
      event: event2,
      name: 'FinBridge',
      captain: builders[57],
      members: [
        { user: builders[57], role: builders[57].roles[0] },
        { user: builders[58], role: builders[58].roles[0] },
        { user: builders[59], role: builders[59].roles[0] }
      ],
      maxSize: 3,
      openRoles: [],
      status: 'FULL'
    },
    {
      event: event2,
      name: 'OpenCivic',
      captain: builders[60],
      members: [{ user: builders[60], role: builders[60].roles[0] }],
      maxSize: 4,
      openRoles: ['FRONTEND', 'BACKEND', 'DESIGN'],
      status: 'FORMING'
    },
    {
      event: event2,
      name: 'SolarPulse',
      captain: builders[61],
      members: [
        { user: builders[61], role: builders[61].roles[0] },
        { user: builders[62], role: builders[62].roles[0] }
      ],
      maxSize: 2,
      openRoles: [],
      status: 'LOCKED'
    },
    {
      event: event2,
      name: 'AccessLab',
      captain: builders[63],
      members: [
        { user: builders[63], role: builders[63].roles[0] },
        { user: builders[64], role: builders[64].roles[0] }
      ],
      maxSize: 4,
      openRoles: ['FRONTEND', 'PITCH/PM'],
      status: 'FORMING'
    }
  ];

  const createdTeams = [];
  for (const cfg of teamConfigs) {
    const t = await Team.create({
      eventId: cfg.event._id,
      name: cfg.name,
      description: `${cfg.name} competing in ${cfg.event.name}`,
      captainId: cfg.captain._id,
      members: cfg.members.map((m) => ({
        userId: m.user._id,
        role: m.role,
        joinedAt: new Date()
      })),
      maxSize: cfg.maxSize,
      openRoles: cfg.openRoles,
      status: cfg.status
    });
    createdTeams.push(t);
  }

  await Invite.create({
    teamId: createdTeams[0]._id,
    eventId: event1._id,
    inviterId: builders[2]._id,
    inviteeId: aman._id,
    role: 'FRONTEND',
    message: 'Hey Aman, would love to have you lead our React UI for HackNova!',
    status: 'PENDING'
  });

  await Report.create([
    {
      reporterId: builders[15]._id,
      reportedUserId: builders[45]._id,
      reason: 'SPAM',
      details: 'Sending unsolicited promotional links in match chat.',
      status: 'OPEN'
    },
    {
      reporterId: builders[16]._id,
      reportedUserId: builders[46]._id,
      reason: 'FAKE_PROFILE',
      details: 'Claims impossible credentials and copied bio.',
      status: 'OPEN'
    },
    {
      reporterId: builders[17]._id,
      reportedUserId: builders[47]._id,
      reason: 'HARASSMENT',
      details: 'Rude messages after declining team invitation.',
      status: 'REVIEWED',
      reviewedBy: admin._id,
      actionTaken: 'WARNING',
      resolutionNotes: 'Issued formal conduct warning.'
    }
  ]);

  return {
    skipped: false,
    skills: createdSkills.length,
    builders: builders.length,
    events: 2,
    matches: matchCount,
    teams: createdTeams.length,
    reports: 3,
    amanSaraScore: calculateCompatibility(aman, sara).totalScore
  };
}
