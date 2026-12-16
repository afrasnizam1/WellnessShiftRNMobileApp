// src/services/scoreRules.ts
//
// Every number that decides how the wellness score moves lives here, so the
// balance of the app can be tuned in one place. Everything in this file is
// pure (no Firebase, no React) so it can be unit tested.

import type { WellnessCategoryKey, WellnessCategoryScores } from '../types';

export type ScoreActionSource =
  | 'module'      // finished a Fitness Hub module session
  | 'task'        // ticked off a daily plan task
  | 'gym'         // logged a gym visit
  | 'checkin';    // saved today's check-in

export const SCORE_RULES = {
  /** Base points before the "harder near 10" factor is applied. */
  points: {
    module: 0.15,
    gym: 0.2,
    checkin: 0.05,
    /** Daily plan tasks carry their own `scoreBoost`; this is the fallback. */
    taskDefault: 0.1,
  } as Record<Exclude<ScoreActionSource, 'task'> | 'taskDefault', number>,

  /**
   * Some modules also help an area other than their own (e.g. Loving-Kindness is a
   * mindfulness module recommended for Social). Those extra areas get this share.
   */
  secondaryFactor: 0.5,

  /** Most a single category can gain in one day, from all actions combined. */
  dailyCategoryCap: 0.5,

  /**
   * Gains shrink as a category gets close to 10. Below `fullPointsBelow` an
   * action earns full points; above it the points shrink linearly towards
   * `minFactor` at 10.
   */
  diminishing: {
    fullPointsBelow: 6,
    minFactor: 0.15,
  },

  /** Slow drift back towards the quiz baseline when a category is neglected. */
  decay: {
    /** Days with no activity in a category before decay starts. */
    graceDays: 3,
    /** Points lost per day after the grace period. Never drops below baseline. */
    perDay: 0.05,
    /** Safety limit on how many days are applied at once (e.g. after months away). */
    maxDaysPerRun: 30,
  },

  /** Reading-style modules need this long on screen before "Mark as done" unlocks. */
  minSecondsForContentModule: 45,
} as const;

/** Check-ins don't belong to one category, so they nudge these. */
export const CHECKIN_CATEGORIES: WellnessCategoryKey[] = ['mindfulness'];

export function roundScore(n: number): number {
  return Math.round(n * 100) / 100;
}

export function clampScore(n: number): number {
  return Math.max(0, Math.min(10, n));
}

/** 1 below `fullPointsBelow`, falling linearly to `minFactor` at 10. */
export function diminishingFactor(current: number): number {
  const { fullPointsBelow, minFactor } = SCORE_RULES.diminishing;
  if (current <= fullPointsBelow) return 1;
  const span = 10 - fullPointsBelow;
  const t = Math.min(1, (current - fullPointsBelow) / span);
  return 1 - t * (1 - minFactor);
}

export type AwardResult = {
  /** Points actually added to the category (0 when capped). */
  points: number;
  /** True when the daily cap stopped some or all of the points. */
  capped: boolean;
};

/**
 * How many points an action is worth right now.
 * @param basePoints  points before adjustments
 * @param current     the category's current value (0–10)
 * @param gainedToday points this category has already gained today
 */
export function computeAward(
  basePoints: number,
  current: number,
  gainedToday: number,
): AwardResult {
  if (basePoints <= 0 || current >= 10) return { points: 0, capped: false };
  const raw = basePoints * diminishingFactor(current);
  const remainingCap = Math.max(0, SCORE_RULES.dailyCategoryCap - gainedToday);
  const roomTo10 = 10 - current;
  const points = roundScore(Math.max(0, Math.min(raw, remainingCap, roomTo10)));
  return { points, capped: raw > remainingCap };
}

export function overallFromCategories(categories: WellnessCategoryScores): number {
  const values = Object.values(categories);
  if (values.length === 0) return 0;
  return Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10;
}

/** Local calendar date as YYYY-MM-DD (the user's day, not UTC). */
export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

export type DecayInput = {
  categories: WellnessCategoryScores;
  baseline: Partial<WellnessCategoryScores>;
  /** Last day each category earned points (YYYY-MM-DD). */
  lastActive: Partial<Record<WellnessCategoryKey, string>>;
  /** Last day decay was applied (YYYY-MM-DD), so days aren't counted twice. */
  lastDecayDate: string | null;
  today: string;
};

/**
 * Pulls neglected categories back towards their quiz baseline.
 * Returns the new categories and whether anything changed.
 */
export function computeDecay(input: DecayInput): {
  categories: WellnessCategoryScores;
  changed: boolean;
} {
  const { graceDays, perDay, maxDaysPerRun } = SCORE_RULES.decay;
  const next = { ...input.categories };
  let changed = false;

  (Object.keys(next) as WellnessCategoryKey[]).forEach((key) => {
    const base = input.baseline[key];
    const current = next[key];
    if (base == null || current <= base) return;

    // Decay may start the day after the grace period ends…
    const active = input.lastActive[key] ?? input.lastDecayDate ?? input.today;
    const inactiveDays = daysBetween(active, input.today);
    const decayableTotal = inactiveDays - graceDays;
    if (decayableTotal <= 0) return;

    // …but only for days not already handled by an earlier run.
    const alreadyApplied = input.lastDecayDate
      ? Math.max(0, daysBetween(active, input.lastDecayDate) - graceDays)
      : 0;
    const days = Math.min(maxDaysPerRun, decayableTotal - alreadyApplied);
    if (days <= 0) return;

    const decayed = roundScore(Math.max(base, current - perDay * days));
    if (decayed !== current) {
      next[key] = decayed;
      changed = true;
    }
  });

  return { categories: next, changed };
}
