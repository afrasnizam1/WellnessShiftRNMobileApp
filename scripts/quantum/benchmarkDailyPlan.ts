/**
 * Phase 2 benchmark: today's daily-plan generator vs. the same intent solved as an optimisation.
 *
 *   node scripts/quantum/run.mjs scripts/quantum/benchmarkDailyPlan.ts
 *
 * Synthetic users only (seeded, reproducible): no real user data is read. For each user we
 * simulate 7 days and compare three ways of choosing the plan:
 *   A. current      generateDailyPlan() from services/planGenerator.ts, unchanged
 *   B. exact        classical exact optimum of dailyPlanProblem.ts (all ≤4096 options checked)
 *   C. QAOA p=1/2   simulated quantum circuit + classical optimiser, on a subsample
 * Each policy remembers its own previous day (for the variety term).
 *
 * Output: a table on stdout + research/quantum/benchmark-daily-plan.json.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { generateDailyPlan } from '../../src/services/planGenerator';
import {
  buildPlanProblem, planMetrics, solveExact, runQaoa, PLAN_CATEGORIES,
  type PlanCandidate, type PlanInputs, type PlanMetrics,
} from '../../src/quantum';
import type { CarePlan, WellnessCategoryKey } from '../../src/types';

const USERS = Number(process.env.USERS ?? 200);
const DAYS = 7;
const QAOA_EVERY = Number(process.env.QAOA_EVERY ?? 5); // QAOA on every 5th user-day

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rng(4242);
const gauss = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];

const GOALS = ['sleep', 'stress', 'fitness', 'nutrition', 'mindfulness', 'social', undefined, undefined];

function syntheticUser(id: number): PlanInputs {
  const base = 6 + gauss() * 1.2;
  const categories = {} as Record<WellnessCategoryKey, number>;
  for (const c of PLAN_CATEGORIES) categories[c] = Math.round(Math.max(1, Math.min(10, base + gauss() * 1.6)) * 10) / 10;
  const level = pick(['beginner', 'intermediate', 'intermediate', 'advanced'] as const);
  const carePlan: CarePlan | null =
    r() < 0.25
      ? ({
          id: `cp${id}`, clinicianId: 'c', clinicianName: 'Synthetic',
          tasks: Array.from({ length: 1 + Math.floor(r() * 3) }, (_, k) => ({
            id: `t${k}`, title: `Care task ${k + 1}`, description: '', type: 'habit', isComplete: false,
          })),
        } as unknown as CarePlan)
      : null;
  const overall = PLAN_CATEGORIES.reduce((s, c) => s + categories[c], 0) / PLAN_CATEGORIES.length;
  return {
    wellnessScore: { overall, categories, date: '2026-12-20' },
    carePlan,
    primaryGoal: pick(GOALS),
    options: { experienceLevel: level, trainingDaysPerWeek: 2 + Math.floor(r() * 5) },
  };
}

/** Runs fn with `new Date()` fixed to the given day (the generator rotates by date). */
function onDay<T>(day: Date, fn: () => T): T {
  const Real = Date;
  class Fixed extends Real {
    constructor(...a: unknown[]) {
      if (a.length === 0) super(day.getTime());
      else super(...(a as [number]));
    }
    static now() { return day.getTime(); }
  }
  (globalThis as { Date: DateConstructor }).Date = Fixed as unknown as DateConstructor;
  try { return fn(); } finally { (globalThis as { Date: DateConstructor }).Date = Real; }
}

type Agg = { n: number; sums: Record<string, number>; weekDistinct: number[]; repeats: number; repeatDays: number };
const newAgg = (): Agg => ({ n: 0, sums: {}, weekDistinct: [], repeats: 0, repeatDays: 0 });
function add(a: Agg, m: PlanMetrics) {
  a.n++;
  const row: Record<string, number> = {
    modelScore: m.modelScore, needCovered: m.needCovered, includesLowest: +m.includesLowest,
    includesGoal: +m.includesGoal, overlaps: m.overlaps, minutes: m.minutes, tasks: m.tasks,
  };
  for (const [k, v] of Object.entries(row)) a.sums[k] = (a.sums[k] ?? 0) + v;
}
const mean = (a: Agg, k: string) => (a.sums[k] ?? 0) / Math.max(1, a.n);

function heuristicChosen(input: PlanInputs, cands: PlanCandidate[], day: Date): PlanCandidate[] {
  const plan = onDay(day, () => generateDailyPlan(input.wellnessScore, input.carePlan, input.primaryGoal, input.options));
  return plan.tasks.map((t) => {
    if (t.isFromClinicianPlan) {
      const taskId = t.id.split('_').slice(2).join('_');
      return cands.find((c) => c.kind === 'carePlan' && c.taskId === taskId)!;
    }
    return cands.find((c) => c.kind === 'quick' && c.category === t.category)!;
  }).filter(Boolean);
}

const current = newAgg(), exact = newAgg();
const qaoaRows: { p: number; n: number; ratio: number; pOpt: number; pFeas: number; topIsOptimal: boolean; ms: number; evals: number; gates: number; twoQ: number; depth: number }[] = [];
let exactMs = 0, exactRuns = 0, userDay = 0;

for (let u = 0; u < USERS; u++) {
  const input = syntheticUser(u);
  let prevA: WellnessCategoryKey[] = [], prevB: WellnessCategoryKey[] = [];
  const seenA = new Set<string>(), seenB = new Set<string>();
  for (let d = 0; d < DAYS; d++) {
    const day = new Date(Date.UTC(2027, 0, 4 + d, 9));
    userDay++;

    // A. current generator (its own rotation provides variety; recency term only for scoring)
    const probA = buildPlanProblem({ ...input, recentCategories: prevA });
    const chosenA = heuristicChosen(input, probA.candidates, day);
    add(current, planMetrics(probA, input, chosenA));
    const catsA = chosenA.filter((c) => c.kind === 'quick').map((c) => c.category);
    if (d > 0 && catsA.some((c) => prevA.includes(c))) current.repeats++;
    chosenA.forEach((c) => seenA.add(c.kind + c.category + (c.taskId ?? '')));
    prevA = catsA;

    // B. exact optimiser
    const probB = buildPlanProblem({ ...input, recentCategories: prevB });
    const ex = solveExact(probB.qubo);
    exactMs += ex.ms; exactRuns++;
    const chosenB = probB.decode(ex.bestIndex);
    add(exact, planMetrics(probB, input, chosenB));
    const catsB = chosenB.filter((c) => c.kind === 'quick').map((c) => c.category);
    if (d > 0 && catsB.some((c) => prevB.includes(c))) exact.repeats++;
    chosenB.forEach((c) => seenB.add(c.kind + c.category + (c.taskId ?? '')));
    prevB = catsB;

    // C. QAOA on the same problem as B
    if (userDay % QAOA_EVERY === 0) {
      for (const p of [1, 2]) {
        const q = runQaoa(probB.qubo, { p, isFeasible: probB.isFeasible, timeBudgetMs: 5000 });
        qaoaRows.push({
          p, n: probB.qubo.n, ratio: q.approximationRatio, pOpt: q.probOptimal, pFeas: q.probFeasible,
          topIsOptimal: Math.abs(q.mostLikely.energy - q.exact.minEnergy) < 1e-9,
          ms: q.ms, evals: q.evaluations, gates: q.stats.gates, twoQ: q.stats.twoQubitGates, depth: q.stats.depth,
        });
      }
    }
  }
  current.weekDistinct.push(seenA.size);
  exact.weekDistinct.push(seenB.size);
  current.repeatDays += DAYS - 1;
  exact.repeatDays += DAYS - 1;
}

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const f2 = (x: number) => x.toFixed(2);

const summary = (a: Agg) => ({
  plans: a.n,
  modelScore: mean(a, 'modelScore'),
  needCovered: mean(a, 'needCovered'),
  includesLowestArea: mean(a, 'includesLowest'),
  includesGoalArea: mean(a, 'includesGoal'),
  overlappingPairs: mean(a, 'overlaps'),
  minutes: mean(a, 'minutes'),
  distinctTasksPerWeek: avg(a.weekDistinct),
  daysRepeatingAnArea: a.repeats / Math.max(1, a.repeatDays),
});
const sA = summary(current), sB = summary(exact);

const qa = (p: number) => {
  const rows = qaoaRows.filter((x) => x.p === p);
  return {
    runs: rows.length,
    meanApproxRatio: avg(rows.map((x) => x.ratio)),
    minApproxRatio: Math.min(...rows.map((x) => x.ratio)),
    meanProbOptimal: avg(rows.map((x) => x.pOpt)),
    meanProbFeasible: avg(rows.map((x) => x.pFeas)),
    mostLikelyIsOptimal: avg(rows.map((x) => +x.topIsOptimal)),
    meanMs: avg(rows.map((x) => x.ms)),
    maxMs: Math.max(...rows.map((x) => x.ms)),
    meanEvaluations: avg(rows.map((x) => x.evals)),
    qubits: [...new Set(rows.map((x) => x.n))].sort(),
    meanGates: avg(rows.map((x) => x.gates)),
    meanTwoQubitGates: avg(rows.map((x) => x.twoQ)),
    meanDepth: avg(rows.map((x) => x.depth)),
  };
};
const q1 = qa(1), q2 = qa(2);

console.log(`\nDaily plan benchmark: ${USERS} synthetic users × ${DAYS} days (seeded)\n`);
console.log(`${'metric'.padEnd(34)}${'current'.padStart(12)}${'exact'.padStart(12)}`);
const line = (k: string, a: string, b: string) => console.log(`${k.padEnd(34)}${a.padStart(12)}${b.padStart(12)}`);
line('model score (higher = better)', f2(sA.modelScore), f2(sB.modelScore));
line('need covered (Σ area gaps)', f2(sA.needCovered), f2(sB.needCovered));
line('includes lowest area', pct(sA.includesLowestArea), pct(sB.includesLowestArea));
line('includes goal area', pct(sA.includesGoalArea), pct(sB.includesGoalArea));
line('overlapping pairs / plan', f2(sA.overlappingPairs), f2(sB.overlappingPairs));
line('minutes / plan', f2(sA.minutes), f2(sB.minutes));
line('distinct tasks / week', f2(sA.distinctTasksPerWeek), f2(sB.distinctTasksPerWeek));
line('days repeating an area', pct(sA.daysRepeatingAnArea), pct(sB.daysRepeatingAnArea));
console.log(`\nexact solver: mean ${(exactMs / exactRuns).toFixed(2)} ms per plan\n`);
for (const [name, q] of [['QAOA p=1', q1], ['QAOA p=2', q2]] as const) {
  console.log(`${name}: ${q.runs} runs, qubits ${q.qubits.join('/')}, ~${q.meanGates.toFixed(0)} gates (${q.meanTwoQubitGates.toFixed(0)} two-qubit), depth ~${q.meanDepth.toFixed(0)}`);
  console.log(`  approximation ratio mean ${f2(q.meanApproxRatio)} (min ${f2(q.minApproxRatio)}) · P(optimal) ${pct(q.meanProbOptimal)} · P(exactly k tasks) ${pct(q.meanProbFeasible)}`);
  console.log(`  most likely answer is the optimum ${pct(q.mostLikelyIsOptimal)} · ${q.meanMs.toFixed(0)} ms mean (max ${q.maxMs.toFixed(0)}), ${q.meanEvaluations.toFixed(0)} circuit evaluations`);
}

writeFileSync(
  resolve(process.cwd(), 'research/quantum/benchmark-daily-plan.json'),
  JSON.stringify({ generatedBy: 'scripts/quantum/benchmarkDailyPlan.ts', users: USERS, days: DAYS, seed: 4242, node: process.version, current: sA, exact: { ...sB, meanMs: exactMs / exactRuns }, qaoa: { p1: q1, p2: q2 } }, null, 2),
);
