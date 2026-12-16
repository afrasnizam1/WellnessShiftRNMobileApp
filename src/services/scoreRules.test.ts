import {
  SCORE_RULES,
  computeAward,
  computeDecay,
  daysBetween,
  diminishingFactor,
  overallFromCategories,
} from './scoreRules';
import type { WellnessCategoryScores } from '../types';

const cats = (v: number): WellnessCategoryScores => ({
  physical: v, nutrition: v, mental: v, social: v, environment: v,
  fitness: v, sleep: v, mindfulness: v, stress: v, workLife: v,
});

describe('computeAward', () => {
  it('gives full points to a low category', () => {
    expect(computeAward(0.15, 4, 0)).toEqual({ points: 0.15, capped: false });
  });

  it('gives fewer points close to 10', () => {
    const near10 = computeAward(0.15, 9, 0).points;
    expect(near10).toBeGreaterThan(0);
    expect(near10).toBeLessThan(0.15);
  });

  it('stops at the daily category cap', () => {
    const cap = SCORE_RULES.dailyCategoryCap;
    expect(computeAward(0.15, 4, cap - 0.05)).toEqual({ points: 0.05, capped: true });
    expect(computeAward(0.15, 4, cap)).toEqual({ points: 0, capped: true });
  });

  it('never goes past 10', () => {
    expect(computeAward(0.5, 9.99, 0).points).toBeLessThanOrEqual(0.01);
    expect(computeAward(0.5, 10, 0).points).toBe(0);
  });
});

describe('diminishingFactor', () => {
  it('is 1 at or below the threshold and falls to the minimum at 10', () => {
    expect(diminishingFactor(3)).toBe(1);
    expect(diminishingFactor(SCORE_RULES.diminishing.fullPointsBelow)).toBe(1);
    expect(diminishingFactor(10)).toBeCloseTo(SCORE_RULES.diminishing.minFactor);
  });
});

describe('overallFromCategories', () => {
  it('averages to one decimal place', () => {
    expect(overallFromCategories({ ...cats(5), sleep: 6 })).toBe(5.1);
  });
});

describe('daysBetween', () => {
  it('counts calendar days across months', () => {
    expect(daysBetween('2026-11-30', '2026-12-02')).toBe(2);
  });
});

describe('computeDecay', () => {
  const baseline = cats(5);

  it('does nothing inside the grace period', () => {
    const r = computeDecay({
      categories: { ...cats(5), sleep: 6 },
      baseline,
      lastActive: { sleep: '2026-12-13' },
      lastDecayDate: '2026-12-14',
      today: '2026-12-15',
    });
    expect(r.changed).toBe(false);
  });

  it('drifts down after the grace period but never below baseline', () => {
    // Active on the 1st, grace 3 days → 11 decay days by the 15th.
    const r = computeDecay({
      categories: { ...cats(5), sleep: 6 },
      baseline,
      lastActive: { sleep: '2026-12-01' },
      lastDecayDate: null,
      today: '2026-12-15',
    });
    expect(r.changed).toBe(true);
    expect(r.categories.sleep).toBeCloseTo(6 - 11 * SCORE_RULES.decay.perDay);

    const floor = computeDecay({
      categories: { ...cats(5), sleep: 5.1 },
      baseline,
      lastActive: { sleep: '2026-11-01' },
      lastDecayDate: null,
      today: '2026-12-15',
    });
    expect(floor.categories.sleep).toBe(5);
  });

  it('does not apply the same days twice', () => {
    // Already decayed up to the 14th; only the 15th is new.
    const r = computeDecay({
      categories: { ...cats(5), sleep: 6 },
      baseline,
      lastActive: { sleep: '2026-12-01' },
      lastDecayDate: '2026-12-14',
      today: '2026-12-15',
    });
    expect(r.categories.sleep).toBeCloseTo(6 - SCORE_RULES.decay.perDay);
  });

  it('leaves categories at or below baseline alone', () => {
    const r = computeDecay({
      categories: cats(5),
      baseline,
      lastActive: {},
      lastDecayDate: '2026-11-01',
      today: '2026-12-15',
    });
    expect(r.changed).toBe(false);
  });
});
