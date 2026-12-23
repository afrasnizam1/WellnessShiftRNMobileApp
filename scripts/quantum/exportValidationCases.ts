/**
 * Writes QAOA circuits + the probabilities our TypeScript simulator gives for them to
 * research/quantum/cases.json, so research/quantum/validate_qiskit.py can rebuild the same
 * circuits in Qiskit and check that Qiskit / Qiskit Aer get the same probabilities.
 *
 * The test problems are synthetic (seeded), never user data.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  addQuadratic, buildQaoaCircuit, emptyQubo, quboToIsing, simulateCircuit, StateVector,
  prepareQaoaState, quboDiagonal, buildPlanProblem, runQaoa, type Qubo,
} from '../../src/quantum';
import type { WellnessCategoryKey } from '../../src/types';

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomQubo(n: number, r: () => number): Qubo {
  const q = emptyQubo(n);
  for (let i = 0; i < n; i++) q.linear[i] = r() * 2 - 1;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (r() < 0.5) addQuadratic(q, i, j, r() * 2 - 1);
  q.offset = r();
  return q;
}

const r = rng(20261220);
const cases: unknown[] = [];

// Random problems, 2–10 qubits, 1–3 layers, random angles.
for (const n of [2, 3, 4, 5, 6, 8, 10]) {
  const qubo = randomQubo(n, r);
  const p = 1 + (n % 3);
  const gammas = Array.from({ length: p }, () => r() * Math.PI);
  const betas = Array.from({ length: p }, () => r() * Math.PI / 2);
  const ising = quboToIsing(qubo);
  const circuit = buildQaoaCircuit(ising, gammas, betas);
  const gate = simulateCircuit(circuit).probabilities();
  const fast = prepareQaoaState(new StateVector(n), quboDiagonal(qubo), gammas, betas).probabilities();
  cases.push({ name: `random_n${n}_p${p}`, n, circuit, probabilities: Array.from(gate), fastProbabilities: Array.from(fast) });
}

// The real daily-plan problem for one synthetic user (12 qubits with 2 care-plan tasks), with
// the angles QAOA actually found.
const cats: Record<WellnessCategoryKey, number> = {
  physical: 6.1, nutrition: 4.2, mental: 5.5, social: 3.8, environment: 7.4,
  fitness: 4.6, sleep: 4.0, mindfulness: 6.8, stress: 5.1, workLife: 6.3,
};
const problem = buildPlanProblem({
  wellnessScore: { overall: 5.4, categories: cats, date: '2026-12-20' },
  primaryGoal: 'sleep',
  carePlan: {
    id: 'cp1', clinicianId: 'c', clinicianName: 'Synthetic', createdAt: '', updatedAt: '',
    tasks: [
      { id: 't1', title: 'Shoulder mobility', description: '', type: 'workout', isComplete: false },
      { id: 't2', title: 'Evening walk', description: '', type: 'habit', isComplete: false },
    ],
  } as never,
});
const res = runQaoa(problem.qubo, { p: 2, isFeasible: problem.isFeasible });
cases.push({
  name: 'daily_plan_synthetic_n12_p2',
  n: problem.qubo.n,
  circuit: res.circuit,
  probabilities: Array.from(simulateCircuit(res.circuit).probabilities()),
  fastProbabilities: Array.from(res.probabilities),
});

const out = resolve(process.cwd(), 'research/quantum/cases.json');
writeFileSync(out, JSON.stringify({ generatedBy: 'scripts/quantum/exportValidationCases.ts', convention: 'little-endian (Qiskit): index bit q = qubit q', cases }, null, 0));
console.log(`wrote ${cases.length} cases → ${out}`);
