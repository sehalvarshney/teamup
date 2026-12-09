import mongoose from 'mongoose';
import { z } from 'zod';
import { Skill } from '../models/Skill.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/regex.js';

export const skillBodySchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: z
    .enum(['Frontend', 'Backend', 'Database', 'AI/ML', 'Design', 'Mobile', 'Cloud/DevOps', 'Tools', 'Language', 'Other'])
    .optional()
    .default('Other'),
  isActive: z.boolean().optional().default(true)
});

function toSlug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const listSkills = asyncHandler(async (req, res) => {
  const showAll = req.query.all === 'true' && req.user?.role === 'ADMIN';
  const filter = showAll ? {} : { isActive: true };
  const skills = await Skill.find(filter).sort({ category: 1, name: 1 }).lean();
  return sendSuccess(res, { skills }, 'Skills fetched');
});

export const createSkill = asyncHandler(async (req, res) => {
  const { name, category, isActive } = req.body;
  const slug = toSlug(name);

  const existing = await Skill.findOne({
    $or: [{ slug }, { name: new RegExp(`^${escapeRegex(name)}$`, 'i') }]
  });
  if (existing) {
    throw new AppError(409, 'SKILL_EXISTS', 'Skill already exists');
  }

  const skill = await Skill.create({ name, slug, category, isActive });
  return sendSuccess(res, { skill }, 'Skill created', 201);
});

export const updateSkill = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid skill ID');
  }
  const updates = {};
  if (req.body.name !== undefined) {
    updates.name = req.body.name;
    updates.slug = toSlug(req.body.name);
  }
  if (req.body.category !== undefined) updates.category = req.body.category;
  if (req.body.isActive !== undefined) updates.isActive = req.body.isActive;

  const skill = await Skill.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true });
  if (!skill) {
    throw new AppError(404, 'SKILL_NOT_FOUND', 'Skill not found');
  }
  return sendSuccess(res, { skill }, 'Skill updated');
});

export const deleteSkill = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid skill ID');
  }
  const skill = await Skill.findByIdAndDelete(req.params.id);
  if (!skill) {
    throw new AppError(404, 'SKILL_NOT_FOUND', 'Skill not found');
  }
  return sendSuccess(res, {}, 'Skill deleted');
});
