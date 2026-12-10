import mongoose from 'mongoose';
import { z } from 'zod';
import { Event } from '../models/Event.js';
import { Match } from '../models/Match.js';
import { Report } from '../models/Report.js';
import { Skill } from '../models/Skill.js';
import { Team } from '../models/Team.js';
import { User } from '../models/User.js';
import { emitToUser } from '../realtime/ioRegistry.js';
import { invalidateUserDecks } from '../services/deckCache.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { MAX_WARNINGS_BEFORE_BAN, USER_ROLES } from '../utils/constants.js';
import { escapeRegex } from '../utils/regex.js';

export const banUserSchema = z.object({
  isBanned: z.boolean(),
  banReason: z.string().trim().max(300).optional().default('')
});

export const approveOrganiserSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED'])
});

export const reviewReportSchema = z.object({
  status: z.enum(['REVIEWED', 'RESOLVED', 'DISMISSED']),
  actionTaken: z.enum(['NONE', 'WARNING', 'BANNED']).optional().default('NONE'),
  resolutionNotes: z.string().trim().max(1000).optional().default('')
});

export const getAdminStats = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    totalBuilders,
    pendingOrganisers,
    totalEvents,
    totalMatches,
    totalTeams,
    openReports,
    activeSkills
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'BUILDER' }),
    User.countDocuments({ role: 'ORGANISER', organiserStatus: 'PENDING' }),
    Event.countDocuments(),
    Match.countDocuments({ status: 'ACTIVE' }),
    Team.countDocuments({ status: { $ne: 'DISBANDED' } }),
    Report.countDocuments({ status: 'OPEN' }),
    Skill.countDocuments({ isActive: true })
  ]);

  return sendSuccess(
    res,
    {
      stats: {
        totalUsers,
        totalBuilders,
        pendingOrganisers,
        totalEvents,
        totalMatches,
        totalTeams,
        openReports,
        activeSkills
      }
    },
    'Admin stats fetched'
  );
});

export const listAdminUsers = asyncHandler(async (req, res) => {
  const { role, status, search, page = 1, limit = 30 } = req.query;
  const query = {};
  if (typeof role === 'string' && USER_ROLES.includes(role)) {
    query.role = role;
  }
  if (status === 'PENDING_ORGANISER') {
    query.role = 'ORGANISER';
    query.organiserStatus = 'PENDING';
  } else if (status === 'BANNED') {
    query.isBanned = true;
  }
  if (typeof search === 'string' && search.trim()) {
    const safePattern = escapeRegex(search);
    query.$or = [
      { name: { $regex: safePattern, $options: 'i' } },
      { email: { $regex: safePattern, $options: 'i' } },
      { username: { $regex: safePattern, $options: 'i' } }
    ];
  }

  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  const skip = (Math.max(1, Number(page) || 1) - 1) * safeLimit;

  const [users, total] = await Promise.all([
    User.find(query)
      .select('name username email role organiserStatus isBanned banReason warningCount college city createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    User.countDocuments(query)
  ]);

  return sendSuccess(res, { users, total }, 'Users fetched');
});

export const banOrUnbanUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid user ID');
  }
  if (String(id) === String(req.user._id)) {
    throw new AppError(400, 'SELF_BAN', 'Admins cannot ban themselves');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }
  if (user.role === 'ADMIN') {
    throw new AppError(403, 'CANNOT_BAN_ADMIN', 'Cannot ban another admin');
  }

  user.isBanned = req.body.isBanned;
  user.banReason = req.body.isBanned ? req.body.banReason || 'Violated community guidelines' : '';
  if (req.body.isBanned) {
    user.tokenVersion = (user.tokenVersion || 0) + 1;
  }
  await user.save();

  invalidateUserDecks(user._id);
  if (user.isBanned) {
    emitToUser(user._id, 'account:banned', { reason: user.banReason });
  }

  return sendSuccess(
    res,
    {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        isBanned: user.isBanned,
        banReason: user.banReason
      }
    },
    user.isBanned ? 'User banned' : 'User unbanned'
  );
});

export const approveOrganiser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid user ID');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }
  if (user.role !== 'ORGANISER') {
    throw new AppError(400, 'NOT_AN_ORGANISER', 'Target user does not have the ORGANISER role');
  }

  user.organiserStatus = req.body.status;
  await user.save();

  return sendSuccess(
    res,
    {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        organiserStatus: user.organiserStatus
      }
    },
    `Organiser ${req.body.status.toLowerCase()}`
  );
});

export const listAdminReports = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const allowedStatuses = ['OPEN', 'REVIEWED', 'RESOLVED', 'DISMISSED'];
  const query = typeof status === 'string' && allowedStatuses.includes(status) ? { status } : {};

  const reports = await Report.find(query)
    .populate('reporterId', 'name username email')
    .populate('reportedUserId', 'name username email isBanned banReason role warningCount')
    .populate('reviewedBy', 'name username')
    .sort({ status: 1, createdAt: -1 })
    .limit(100)
    .lean();

  return sendSuccess(res, { reports }, 'Reports fetched');
});

export const reviewReport = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid report ID');
  }

  const report = await Report.findById(id);
  if (!report) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
  }

  const previousAction = report.actionTaken;
  report.status = req.body.status;
  report.actionTaken = req.body.actionTaken;
  report.resolutionNotes = req.body.resolutionNotes || '';
  report.reviewedBy = req.user._id;

  let autoBanned = false;

  if (req.body.actionTaken === 'WARNING' && previousAction !== 'WARNING') {
    const targetUser = await User.findById(report.reportedUserId);
    if (targetUser && targetUser.role !== 'ADMIN') {
      const warningMessage =
        req.body.resolutionNotes?.trim() ||
        `Official warning issued for reported behavior (${report.reason}). Reaching ${MAX_WARNINGS_BEFORE_BAN} warnings results in automatic suspension.`;

      targetUser.warningCount = (targetUser.warningCount || 0) + 1;
      targetUser.warnings.push({
        reportId: report._id,
        reason: report.reason,
        message: warningMessage,
        issuedBy: req.user._id,
        issuedAt: new Date(),
        acknowledged: false
      });

      if (targetUser.warningCount >= MAX_WARNINGS_BEFORE_BAN) {
        autoBanned = true;
        targetUser.isBanned = true;
        targetUser.banReason = `Automatically suspended after ${targetUser.warningCount} community warnings (latest: ${report.reason})`;
        targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
        report.actionTaken = 'BANNED';
        report.resolutionNotes = `${report.resolutionNotes ? `${report.resolutionNotes} · ` : ''}Auto-banned on warning ${targetUser.warningCount}/${MAX_WARNINGS_BEFORE_BAN}`;
        await targetUser.save();
        invalidateUserDecks(targetUser._id);
        emitToUser(targetUser._id, 'notify', {
          type: 'ACCOUNT_BANNED',
          title: 'Account Suspended',
          body: targetUser.banReason,
          warningCount: targetUser.warningCount
        });
        emitToUser(targetUser._id, 'account:banned', { reason: targetUser.banReason });
      } else {
        await targetUser.save();
        emitToUser(targetUser._id, 'notify', {
          type: 'MODERATION_WARNING',
          title: `Community Warning (${targetUser.warningCount}/${MAX_WARNINGS_BEFORE_BAN})`,
          body: `Reason: ${report.reason}. ${warningMessage}`,
          warningCount: targetUser.warningCount,
          maxWarnings: MAX_WARNINGS_BEFORE_BAN,
          reason: report.reason
        });
      }
    }
  } else if (req.body.actionTaken === 'BANNED') {
    const targetUser = await User.findById(report.reportedUserId);
    if (targetUser && targetUser.role !== 'ADMIN') {
      targetUser.isBanned = true;
      targetUser.banReason = req.body.resolutionNotes || `Suspended following report (${report.reason})`;
      targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
      await targetUser.save();
      invalidateUserDecks(targetUser._id);
      emitToUser(targetUser._id, 'account:banned', { reason: targetUser.banReason });
    }
  }

  await report.save();

  await report.populate('reporterId', 'name username email');
  await report.populate('reportedUserId', 'name username email isBanned banReason role warningCount');
  await report.populate('reviewedBy', 'name username');

  return sendSuccess(
    res,
    { report, autoBanned },
    autoBanned ? '3rd warning issued — user automatically banned' : 'Report updated'
  );
});
