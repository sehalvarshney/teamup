import { z } from 'zod';
import { BUILDER_ROLES } from '../utils/constants.js';

export const createEventSchema = z
  .object({
    name: z.string().trim().min(3).max(140),
    description: z.string().trim().min(10).max(3000),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    teamFormationDeadline: z.coerce.date(),
    themes: z.array(z.string().trim().min(1).max(50)).min(1, 'Add at least one theme').max(12),
    minTeamSize: z.coerce.number().int().min(1).max(10),
    maxTeamSize: z.coerce.number().int().min(1).max(10),
    location: z.string().trim().max(120).optional().default('Hybrid / Online'),
    status: z.enum(['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED']).optional().default('UPCOMING')
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'End date must be after start date',
    path: ['endDate']
  })
  .refine((data) => data.maxTeamSize >= data.minTeamSize, {
    message: 'Maximum team size must be greater than or equal to minimum team size',
    path: ['maxTeamSize']
  });

export const updateEventSchema = z.object({
  name: z.string().trim().min(3).max(140).optional(),
  description: z.string().trim().min(10).max(3000).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  teamFormationDeadline: z.coerce.date().optional(),
  themes: z.array(z.string().trim().min(1).max(50)).min(1).max(12).optional(),
  minTeamSize: z.coerce.number().int().min(1).max(10).optional(),
  maxTeamSize: z.coerce.number().int().min(1).max(10).optional(),
  location: z.string().trim().max(120).optional(),
  status: z.enum(['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED']).optional()
});

export const joinEventSchema = z.object({
  requiredRoles: z.array(z.enum(BUILDER_ROLES)).max(8).optional().default([]),
  pitch: z.string().trim().max(300).optional().default('')
});
