import { z } from 'zod';
import { BUILDER_ROLES } from '../utils/constants.js';

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    'URL must start with http:// or https://'
  )
  .optional()
  .default('');

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and hyphens')
    .optional(),
  avatarUrl: optionalUrl,
  headline: z.string().trim().max(140).optional(),
  skills: z
    .array(
      z.object({
        skill: z.string().optional(),
        name: z.string().trim().min(1).max(60),
        level: z.coerce.number().int().min(1).max(5)
      })
    )
    .max(25)
    .optional(),
  roles: z.array(z.enum(BUILDER_ROLES)).max(8).optional(),
  requiredRoles: z.array(z.enum(BUILDER_ROLES)).max(8).optional(),
  interests: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  availability: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  experienceLevel: z.coerce.number().int().min(1).max(4).optional(),
  college: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  githubUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  buildingGoal: z.string().trim().max(500).optional(),
  onboardingCompleted: z.boolean().optional()
});
