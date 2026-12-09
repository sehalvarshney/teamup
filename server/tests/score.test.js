import { describe, expect, it } from 'vitest';
import {
  calculateCompatibility,
  calculateComplementarity,
  calculateExperienceBalance,
  calculateJaccard,
  calculateProximity
} from '../src/services/score.js';

describe('Compatibility Scoring Engine', () => {
  it('computes Aman & Sara worked example accurately (~64)', () => {
    const aman = {
      roles: ['FRONTEND'],
      requiredRoles: ['BACKEND', 'DESIGN'],
      interests: ['AI', 'EdTech'],
      availability: ['evenings', 'weekends'],
      experienceLevel: 2,
      college: 'GLA University',
      city: 'Mathura'
    };

    const sara = {
      roles: ['BACKEND'],
      requiredRoles: ['FRONTEND'],
      interests: ['AI', 'HealthTech'],
      availability: ['evenings'],
      experienceLevel: 3,
      college: 'GLA University',
      city: 'Mathura'
    };

    const result = calculateCompatibility(aman, sara);

    expect(result.breakdown.complementarity).toBeCloseTo(0.75, 2);
    expect(result.breakdown.interests).toBeCloseTo(0.333, 2);
    expect(result.breakdown.availability).toBeCloseTo(0.5, 2);
    expect(result.breakdown.experience).toBeCloseTo(0.75, 2);
    expect(result.breakdown.proximity).toBe(1.0);
    expect(result.totalScore).toBe(64);
    expect(result.reasons).toContain('Covers your BACKEND requirement');
    expect(result.reasons).toContain('You cover their FRONTEND requirement');
    expect(result.reasons.some((r) => r.includes('AI'))).toBe(true);
    expect(result.reasons.some((r) => r.includes('availability overlaps'))).toBe(true);
  });

  it('ranks complementary roles higher than identical non-complementary roles', () => {
    const frontendBuilder = {
      roles: ['FRONTEND'],
      requiredRoles: ['BACKEND'],
      interests: ['AI', 'FinTech'],
      availability: ['weekends'],
      experienceLevel: 2,
      college: 'MIT',
      city: 'Boston'
    };

    const complementaryBackend = {
      roles: ['BACKEND'],
      requiredRoles: ['FRONTEND'],
      interests: ['AI'],
      availability: ['weekends'],
      experienceLevel: 2,
      college: 'Harvard',
      city: 'Cambridge'
    };

    const duplicateFrontend = {
      roles: ['FRONTEND'],
      requiredRoles: ['ML'],
      interests: ['AI', 'FinTech'],
      availability: ['weekends'],
      experienceLevel: 2,
      college: 'MIT',
      city: 'Boston'
    };

    const compScore = calculateCompatibility(frontendBuilder, complementaryBackend);
    const sameRoleScore = calculateCompatibility(frontendBuilder, duplicateFrontend);

    expect(compScore.totalScore).toBeGreaterThan(sameRoleScore.totalScore);
    expect(compScore.breakdown.complementarity).toBe(1);
    expect(sameRoleScore.breakdown.complementarity).toBe(0);
  });

  it('handles edge cases cleanly', () => {
    expect(calculateComplementarity({ roles: [], requiredRoles: [] }, { roles: ['ML'], requiredRoles: [] })).toBe(0);
    expect(calculateJaccard([], [])).toBe(0);
    expect(calculateExperienceBalance(1, 4)).toBe(0.25);
    expect(calculateProximity({ college: 'A', city: 'X' }, { college: 'B', city: 'X' })).toEqual({
      score: 0.6,
      type: 'SAME_CITY'
    });
    expect(calculateProximity({ college: 'A', city: 'X' }, { college: 'B', city: 'Y' })).toEqual({
      score: 0.3,
      type: 'REMOTE'
    });
  });
});
