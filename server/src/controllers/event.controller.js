import mongoose from 'mongoose';
import { Event } from '../models/Event.js';
import { Team } from '../models/Team.js';
import { invalidateEventDecks, invalidateUserDecks } from '../services/deckCache.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/regex.js';

async function generateEventSlug(name) {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'hackathon';
  let candidate = base;
  let i = 1;
  while (await Event.exists({ slug: candidate })) {
    candidate = `${base}-${i}`;
    i += 1;
  }
  return candidate;
}

function formatEventSummary(ev, currentUserId) {
  const participants = ev.participants || [];
  const participantEntry = currentUserId
    ? participants.find((p) => String(p.user?._id || p.user) === String(currentUserId))
    : null;

  return {
    _id: ev._id,
    name: ev.name,
    slug: ev.slug,
    description: ev.description,
    organiser: ev.organiser,
    startDate: ev.startDate,
    endDate: ev.endDate,
    themes: ev.themes,
    minTeamSize: ev.minTeamSize,
    maxTeamSize: ev.maxTeamSize,
    teamFormationDeadline: ev.teamFormationDeadline,
    location: ev.location,
    status: ev.status,
    participantCount: participants.length,
    isJoined: Boolean(participantEntry),
    myRequirements: participantEntry
      ? {
          requiredRoles: participantEntry.requiredRoles || [],
          pitch: participantEntry.pitch || '',
          joinedAt: participantEntry.joinedAt
        }
      : null,
    createdAt: ev.createdAt
  };
}

export const listEvents = asyncHandler(async (req, res) => {
  const { joined, search, organiser } = req.query;
  const query = {};

  if (typeof search === 'string' && search.trim()) {
    const safePattern = escapeRegex(search);
    query.$or = [
      { name: { $regex: safePattern, $options: 'i' } },
      { themes: { $regex: safePattern, $options: 'i' } },
      { location: { $regex: safePattern, $options: 'i' } }
    ];
  }

  if (joined === 'true' && req.user) {
    query['participants.user'] = req.user._id;
  }

  if (organiser === 'me' && req.user) {
    if (req.user.role !== 'ADMIN') {
      query.organiser = req.user._id;
    }
  }

  const events = await Event.find(query)
    .populate('organiser', 'name username college city')
    .sort({ startDate: 1, createdAt: -1 })
    .limit(100)
    .lean();

  const formatted = events.map((ev) => formatEventSummary(ev, req.user?._id));
  return sendSuccess(res, { events: formatted }, 'Events fetched');
});

export const createEvent = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    startDate,
    endDate,
    teamFormationDeadline,
    themes,
    minTeamSize,
    maxTeamSize,
    location,
    status
  } = req.body;
  const slug = await generateEventSlug(name);
  const event = await Event.create({
    name,
    description,
    startDate,
    endDate,
    teamFormationDeadline,
    themes,
    minTeamSize,
    maxTeamSize,
    location,
    status,
    slug,
    organiser: req.user._id
  });

  await event.populate('organiser', 'name username college city');

  return sendSuccess(
    res,
    { event: formatEventSummary(event.toObject(), req.user._id) },
    'Hackathon event created',
    201
  );
});

export const getEventById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event ID');
  }

  const event = await Event.findById(id)
    .populate('organiser', 'name username college city')
    .lean();

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Hackathon event not found');
  }

  let myTeam = null;
  if (req.user) {
    myTeam = await Team.findOne({
      eventId: event._id,
      'members.userId': req.user._id,
      status: { $in: ['FORMING', 'FULL', 'LOCKED'] }
    })
      .select('name status maxSize members captainId openRoles')
      .lean();
  }

  return sendSuccess(
    res,
    {
      event: formatEventSummary(event, req.user?._id),
      myTeam
    },
    'Event details fetched'
  );
});

export const updateEvent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event ID');
  }

  const event = await Event.findById(id);
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Hackathon event not found');
  }

  const isOwner = String(event.organiser) === String(req.user._id);
  if (!isOwner && req.user.role !== 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'Only the owning organiser or admin can edit this event');
  }

  const nextStart = req.body.startDate || event.startDate;
  const nextEnd = req.body.endDate || event.endDate;
  if (new Date(nextEnd) <= new Date(nextStart)) {
    throw new AppError(400, 'INVALID_DATES', 'End date must be after start date');
  }

  const nextMin = req.body.minTeamSize ?? event.minTeamSize;
  const nextMax = req.body.maxTeamSize ?? event.maxTeamSize;
  if (nextMax < nextMin) {
    throw new AppError(400, 'INVALID_TEAM_SIZE', 'Maximum team size must be >= minimum team size');
  }

  const allowedUpdates = {};
  const allowedFields = [
    'name',
    'description',
    'startDate',
    'endDate',
    'teamFormationDeadline',
    'themes',
    'minTeamSize',
    'maxTeamSize',
    'location',
    'status'
  ];
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      allowedUpdates[field] = req.body[field];
    }
  }

  Object.assign(event, allowedUpdates);
  await event.save();
  await event.populate('organiser', 'name username college city');

  return sendSuccess(
    res,
    { event: formatEventSummary(event.toObject(), req.user._id) },
    'Hackathon event updated'
  );
});

export const joinEvent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event ID');
  }

  if (req.user.role !== 'BUILDER') {
    throw new AppError(403, 'BUILDER_ONLY', 'Only builders can join hackathon participant decks');
  }

  const event = await Event.findById(id);
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Hackathon event not found');
  }

  if (['COMPLETED', 'CANCELLED'].includes(event.status)) {
    throw new AppError(400, 'EVENT_CLOSED', 'This hackathon is no longer accepting participants');
  }

  const alreadyJoined = event.participants.some((p) => String(p.user) === String(req.user._id));
  if (alreadyJoined) {
    throw new AppError(409, 'ALREADY_JOINED', 'You have already joined this hackathon');
  }

  const requiredRoles =
    req.body.requiredRoles?.length > 0 ? req.body.requiredRoles : req.user.requiredRoles || [];

  event.participants.push({
    user: req.user._id,
    requiredRoles,
    pitch: req.body.pitch || '',
    joinedAt: new Date()
  });

  await event.save();
  invalidateEventDecks(event._id);

  await event.populate('organiser', 'name username college city');

  return sendSuccess(
    res,
    { event: formatEventSummary(event.toObject(), req.user._id) },
    'Joined hackathon successfully',
    201
  );
});

export const leaveEvent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event ID');
  }

  const event = await Event.findById(id);
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Hackathon event not found');
  }

  const idx = event.participants.findIndex((p) => String(p.user) === String(req.user._id));
  if (idx === -1) {
    throw new AppError(404, 'NOT_PARTICIPATING', 'You are not participating in this hackathon');
  }

  const activeTeam = await Team.exists({
    eventId: event._id,
    'members.userId': req.user._id,
    status: { $in: ['FORMING', 'FULL', 'LOCKED'] }
  });

  if (activeTeam) {
    throw new AppError(
      409,
      'IN_ACTIVE_TEAM',
      'Leave your active team in this event before leaving the hackathon'
    );
  }

  event.participants.splice(idx, 1);
  await event.save();
  invalidateEventDecks(event._id);
  invalidateUserDecks(req.user._id);

  return sendSuccess(res, {}, 'Left hackathon successfully');
});

export const updateEventRequirements = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event ID');
  }

  const event = await Event.findById(id);
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Hackathon event not found');
  }

  const participant = event.participants.find((p) => String(p.user) === String(req.user._id));
  if (!participant) {
    throw new AppError(403, 'NOT_PARTICIPATING', 'Join this hackathon before setting requirements');
  }

  participant.requiredRoles = req.body.requiredRoles || [];
  if (req.body.pitch !== undefined) {
    participant.pitch = req.body.pitch;
  }

  await event.save();
  invalidateEventDecks(event._id);

  return sendSuccess(
    res,
    {
      requiredRoles: participant.requiredRoles,
      pitch: participant.pitch
    },
    'Event teammate requirements updated'
  );
});
