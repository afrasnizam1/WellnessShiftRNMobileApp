/**
 * The daily plan as an explicit optimisation problem.
 *
 * Today generateDailyPlan() (services/planGenerator.ts) picks tasks with fixed rules: rotate
 * through the categories by date, force in the lowest area and the primary goal, put care-plan
 * tasks first. This file writes the same intent down as one cost function over the same
 * candidates, so it can be solved exactly (classical) or approximately (QAOA) and compared.
 *
 * Candidates (≤12 → ≤12 qubits): the 10 category quick actions from planGenerator, plus up to
 * 2 open care-plan tasks. Pick exactly k (2 or 3, same rule as today's generator).
 *
 * Cost to minimise (all weights are modelling choices, documented here, not clinical claims):
 *   − Σ value_i·x_i                 value = need of the area × task strength (+ goal, care plan)
 *   + Σ time_i·x_i                  a small nudge towards shorter tasks
 *   + Σ overlap_ij·x_i·x_j          two tasks working on the same or closely related area
 *   + Σ recent_i·x_i                optional: area already done yesterday (keeps variety)
 *   + P·(Σ x_i − k)²                hard rule: exactly k tasks
 *
 * Production is unchanged: nothing in the app calls this yet.
 */
import type { CarePlan, WellnessCategoryKey, WellnessScore } from '../types';
import { getQuickAction } from '../services/planGenerator';
import { goalToWellnessCategory } from '../data/onboardingGoals';
import { addCardinalityPenalty, addQuadratic, emptyQubo, type Qubo } from './qubo';

export const PLAN_CATEGORIES: WellnessCategoryKey[] = [
  'physical', 'nutrition', 'mental', 'social', 'environment',
  'fitness', 'sleep', 'mindfulness', 'stress', 'workLife',
];

/** Areas whose quick actions largely work on the same thing (symmetric pairs). */
export const RELATED_AREAS: [WellnessCategoryKey, WellnessCategoryKey][] = [
  ['stress', 'mindfulness'],
  ['mindfulness', 'mental'],
  ['stress', 'mental'],
  ['physical', 'fitness'],
  ['sleep', 'stress'],
  ['workLife', 'stress'],
];

export const PLAN_WEIGHTS = {
  /** Value multiplier for the user's primary goal area. */
  goal: 1.5,
  /** Care-plan tasks outrank any self-guided task (today's generator always keeps them). */
  carePlanValue: 1.5,
  /** Cost per 30 minutes of task time. */
  timePer30Min: 0.1,
  /** Overlap cost as a share of the smaller value: same area 1.0, related areas 0.5. */
  sameArea: 1.0,
  relatedArea: 0.5,
  /** Share of value lost if the area was already in yesterday's plan. */
  recent: 0.35,
} as const;

export type PlanCandidate = {
  /** Variable / qubit index. */
  index: number;
  kind: 'quick' | 'carePlan';
  category: WellnessCategoryKey;
  title: string;
  minutes: number;
  /** 0–1: how far below 10 the area scores. */
  need: number;
  value: number;
  /** Care-plan task id, when kind = carePlan. */
  taskId?: string;
};

export type PlanInputs = {
  wellnessScore: WellnessScore;
  carePlan?: CarePlan | null;
  primaryGoal?: string;
  options?: { experienceLevel?: 'beginner' | 'intermediate' | 'advanced'; trainingDaysPerWeek?: number };
  /** Areas in yesterday's plan (adds the variety term). */
  recentCategories?: readonly WellnessCategoryKey[];
};

export type PlanProblem = {
  candidates: PlanCandidate[];
  k: number;
  qubo: Qubo;
  /** Same cost without the "exactly k" penalty: the plan's score under this model. */
  modelCost: (x: readonly number[]) => number;
  isFeasible: (index: number) => boolean;
  decode: (index: number) => PlanCandidate[];
};

/** Same task-count rule as generateDailyPlan. */
export function planTaskLimit(options?: PlanInputs['options']): number {
  if (options?.experienceLevel === 'beginner') return 2;
  if (options?.trainingDaysPerWeek && options.trainingDaysPerWeek <= 3) return 2;
  return 3;
}

function durationScale(options?: PlanInputs['options']): number {
  return options?.experienceLevel === 'beginner' ? 0.75 : options?.experienceLevel === 'advanced' ? 1.15 : 1;
}

export function needFor(score: number | undefined): number {
  const s = typeof score === 'number' && Number.isFinite(score) ? score : 5;
  return Math.max(0, Math.min(1, (10 - s) / 10));
}

export function buildPlanCandidates(input: PlanInputs): PlanCandidate[] {
  const goal = goalToWellnessCategory(input.primaryGoal);
  const scale = durationScale(input.options);
  const out: PlanCandidate[] = [];

  for (const category of PLAN_CATEGORIES) {
    const a = getQuickAction(category);
    const need = needFor(input.wellnessScore.categories[category]);
    // scoreBoost is 0.2–0.4 in the app; 0.3 is "standard strength".
    let value = need * (a.scoreBoost / 0.3);
    if (goal === category) value *= PLAN_WEIGHTS.goal;
    out.push({
      index: out.length,
      kind: 'quick',
      category,
      title: a.title,
      minutes: Math.max(2, Math.round(a.durationMinutes * scale)),
      need,
      value,
    });
  }

  // Mirrors planGenerator: up to 2 open care-plan tasks, counted as the physical area, 10 min.
  const open = (input.carePlan?.tasks ?? []).filter((t) => !t.isComplete).slice(0, 2);
  for (const t of open) {
    out.push({
      index: out.length,
      kind: 'carePlan',
      category: 'physical',
      title: t.title,
      minutes: 10,
      need: needFor(input.wellnessScore.categories.physical),
      value: PLAN_WEIGHTS.carePlanValue,
      taskId: t.id,
    });
  }
  return out;
}

function related(a: WellnessCategoryKey, b: WellnessCategoryKey): number {
  if (a === b) return PLAN_WEIGHTS.sameArea;
  return RELATED_AREAS.some(([x, y]) => (x === a && y === b) || (x === b && y === a)) ? PLAN_WEIGHTS.relatedArea : 0;
}

export function buildPlanProblem(input: PlanInputs): PlanProblem {
  const candidates = buildPlanCandidates(input);
  const n = candidates.length;
  const k = Math.min(planTaskLimit(input.options), n);
  const recent = new Set(input.recentCategories ?? []);

  const model = emptyQubo(n);
  for (const c of candidates) {
    let cost = -c.value + PLAN_WEIGHTS.timePer30Min * (c.minutes / 30);
    if (c.kind === 'quick' && recent.has(c.category)) cost += PLAN_WEIGHTS.recent * c.value;
    model.linear[c.index] += cost;
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const r = related(candidates[i].category, candidates[j].category);
      if (r > 0) addQuadratic(model, i, j, r * Math.min(candidates[i].value, candidates[j].value));
    }
  }

  // Penalty big enough that breaking "exactly k" never pays: adding a task gains at most
  // max value; dropping one saves at most its overlaps and time.
  const vmax = Math.max(...candidates.map((c) => c.value), 0.1);
  const P = 2 * vmax * Math.max(k, 1) + 1;
  const qubo: Qubo = { n, linear: [...model.linear], quadratic: model.quadratic.map((t) => ({ ...t })), offset: model.offset };
  addCardinalityPenalty(qubo, candidates.map((c) => c.index), k, P);

  const modelCost = (x: readonly number[]) => {
    let e = model.offset;
    for (let i = 0; i < n; i++) if (x[i]) e += model.linear[i];
    for (const { i, j, w } of model.quadratic) if (x[i] && x[j]) e += w;
    return e;
  };
  const popcount = (v: number) => { let c = 0; while (v) { c += v & 1; v >>= 1; } return c; };

  return {
    candidates,
    k,
    qubo,
    modelCost,
    isFeasible: (index) => popcount(index) === k,
    decode: (index) => candidates.filter((c) => (index >> c.index) & 1),
  };
}

/** Plain-language read-outs used by the benchmark and Labs. */
export type PlanMetrics = {
  tasks: number;
  minutes: number;
  /** Σ need of the chosen self-guided areas (0–k). */
  needCovered: number;
  includesLowest: boolean;
  includesGoal: boolean;
  /** Chosen pairs in the same or related area. */
  overlaps: number;
  carePlanTasks: number;
  /** −modelCost: higher is better under the stated model. */
  modelScore: number;
};

export function planMetrics(problem: PlanProblem, input: PlanInputs, chosen: readonly PlanCandidate[]): PlanMetrics {
  const x = new Array(problem.candidates.length).fill(0);
  for (const c of chosen) x[c.index] = 1;
  const cats = input.wellnessScore.categories;
  const lowest = [...PLAN_CATEGORIES].sort((a, b) => (cats[a] ?? 5) - (cats[b] ?? 5))[0];
  const goal = goalToWellnessCategory(input.primaryGoal);
  let overlaps = 0;
  for (let i = 0; i < chosen.length; i++) for (let j = i + 1; j < chosen.length; j++) {
    if (related(chosen[i].category, chosen[j].category) > 0) overlaps++;
  }
  const quick = chosen.filter((c) => c.kind === 'quick');
  return {
    tasks: chosen.length,
    minutes: chosen.reduce((s, c) => s + c.minutes, 0),
    needCovered: quick.reduce((s, c) => s + c.need, 0),
    includesLowest: quick.some((c) => c.category === lowest),
    includesGoal: !goal || quick.some((c) => c.category === goal),
    overlaps,
    carePlanTasks: chosen.length - quick.length,
    modelScore: -problem.modelCost(x),
  };
}
