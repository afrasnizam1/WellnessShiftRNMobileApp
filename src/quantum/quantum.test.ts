import {
  StateVector, MAX_QUBITS, emptyQubo, addQuadratic, addCardinalityPenalty, quboEnergy, quboDiagonal,
  quboToIsing, solveExact, buildQaoaCircuit, simulateCircuit, prepareQaoaState, runQaoa,
  indexToBits, buildPlanProblem, planTaskLimit, type Qubo,
} from './index';
import type { WellnessCategoryKey } from '../types';

jest.mock('../services/firebase', () => ({ planService: {} }));
jest.mock('../services/firebaseReady', () => ({ isFirebaseReady: () => false }));

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomQubo(n: number, seed: number): Qubo {
  const r = rng(seed);
  const q = emptyQubo(n);
  for (let i = 0; i < n; i++) q.linear[i] = r() * 2 - 1;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (r() < 0.6) addQuadratic(q, i, j, r() * 2 - 1);
  q.offset = r();
  return q;
}

const close = (a: number, b: number, eps = 1e-10) => expect(Math.abs(a - b)).toBeLessThan(eps);

describe('StateVector gates', () => {
  it('H on |0⟩ gives an equal superposition', () => {
    const sv = new StateVector(1);
    sv.h(0);
    const p = sv.probabilities();
    close(p[0], 0.5);
    close(p[1], 0.5);
  });

  it('RX(π) flips |0⟩ to |1⟩ (up to phase)', () => {
    const sv = new StateVector(1);
    sv.rx(0, Math.PI);
    close(sv.probabilities()[1], 1);
  });

  it('RZ only changes phase, and RZZ matches its definition', () => {
    const sv = new StateVector(2);
    sv.h(0); sv.h(1);
    sv.rz(0, 0.7);
    sv.rzz(0, 1, 1.3);
    sv.probabilities().forEach((p) => close(p, 0.25));
    // |00⟩ picks up e^{-i·0.35} (RZ) · e^{-i·0.65} (RZZ, bits equal) = e^{-i}
    close(Math.atan2(sv.im[0], sv.re[0]), -1);
  });

  it('keeps the state normalised through a long random circuit', () => {
    const r = rng(7);
    const sv = new StateVector(6);
    for (let k = 0; k < 200; k++) {
      const q = Math.floor(r() * 6);
      const op = Math.floor(r() * 4);
      if (op === 0) sv.h(q);
      else if (op === 1) sv.rx(q, r() * 6);
      else if (op === 2) sv.rz(q, r() * 6);
      else sv.rzz(q, (q + 1) % 6, r() * 6);
    }
    close(sv.norm(), 1, 1e-12);
  });

  it(`refuses more than ${MAX_QUBITS} qubits`, () => {
    expect(() => new StateVector(MAX_QUBITS + 1)).toThrow(RangeError);
  });

  it('uses Qiskit bit order (qubit q = bit q)', () => {
    const sv = new StateVector(3);
    sv.rx(0, Math.PI); // flip qubit 0 → |001⟩ → index 1
    close(sv.probabilities()[1], 1);
    expect(indexToBits(1, 3)).toEqual([1, 0, 0]);
  });
});

describe('QUBO', () => {
  it('Ising form gives the same energy for every assignment', () => {
    const q = randomQubo(6, 11);
    const ising = quboToIsing(q);
    for (let k = 0; k < 64; k++) {
      const x = indexToBits(k, 6);
      const z = x.map((b) => (b ? -1 : 1));
      let e = ising.offset;
      for (let i = 0; i < 6; i++) e += ising.h[i] * z[i];
      for (const { i, j, w } of ising.J) e += w * z[i] * z[j];
      close(e, quboEnergy(q, x));
    }
  });

  it('exact solver finds the true minimum', () => {
    const q = randomQubo(8, 3);
    const d = quboDiagonal(q);
    const res = solveExact(q);
    close(res.minEnergy, Math.min(...d));
    close(quboEnergy(q, res.bestX), res.minEnergy);
  });

  it('a big enough cardinality penalty makes every optimum pick exactly k', () => {
    const q = randomQubo(7, 5);
    addCardinalityPenalty(q, [0, 1, 2, 3, 4, 5, 6], 3, 20);
    const res = solveExact(q);
    expect(res.bestX.reduce((s, b) => s + b, 0)).toBe(3);
  });
});

describe('QAOA', () => {
  it('gate-level circuit and fast diagonal path give identical probabilities', () => {
    const q = randomQubo(7, 21);
    const g = [0.4, 1.1], b = [0.9, 0.3];
    const gate = simulateCircuit(buildQaoaCircuit(quboToIsing(q), g, b)).probabilities();
    const fast = prepareQaoaState(new StateVector(7), quboDiagonal(q), g, b).probabilities();
    for (let k = 0; k < gate.length; k++) close(gate[k], fast[k], 1e-12);
  });

  it('is deterministic and reports sane numbers', () => {
    const q = randomQubo(6, 9);
    const a = runQaoa(q, { p: 1 });
    const b = runQaoa(q, { p: 1 });
    expect(a.gammas).toEqual(b.gammas);
    // Better than guessing uniformly at random (the average cost over all assignments).
    const d = quboDiagonal(q);
    const mean = d.reduce((s, e) => s + e, 0) / d.length;
    expect(a.expectedEnergy).toBeLessThan(mean);
    expect(a.approximationRatio).toBeLessThanOrEqual(1 + 1e-12);
    close(a.probabilities.reduce((s, p) => s + p, 0), 1, 1e-9);
  });

  it('a second layer is never worse than one', () => {
    const q = randomQubo(6, 13);
    const p1 = runQaoa(q, { p: 1 });
    const p2 = runQaoa(q, { p: 2 });
    expect(p2.expectedEnergy).toBeLessThanOrEqual(p1.expectedEnergy + 1e-9);
  });
});

describe('daily plan problem', () => {
  const cats: Record<WellnessCategoryKey, number> = {
    physical: 6, nutrition: 4, mental: 5.5, social: 3, environment: 8,
    fitness: 4.5, sleep: 4, mindfulness: 7, stress: 5, workLife: 6.5,
  };
  const score = { overall: 5.4, categories: cats, date: '2026-12-20' };

  it('has one candidate per area and uses the same task-count rule as the generator', () => {
    const p = buildPlanProblem({ wellnessScore: score });
    expect(p.candidates).toHaveLength(10);
    expect(p.k).toBe(3);
    expect(planTaskLimit({ experienceLevel: 'beginner' })).toBe(2);
  });

  it('exact optimum picks k tasks, favours the lowest areas and avoids overlaps', () => {
    const p = buildPlanProblem({ wellnessScore: score });
    const best = p.decode(solveExact(p.qubo).bestIndex);
    expect(best).toHaveLength(3);
    expect(best.map((c) => c.category)).toContain('social'); // lowest area (3/10)
  });

  it('keeps open care-plan tasks, like the current generator', () => {
    const p = buildPlanProblem({
      wellnessScore: score,
      carePlan: { tasks: [{ id: 'a', title: 'Mobility', description: '', type: 'workout', isComplete: false }] } as never,
    });
    expect(p.candidates).toHaveLength(11);
    const best = p.decode(solveExact(p.qubo).bestIndex);
    expect(best.some((c) => c.kind === 'carePlan')).toBe(true);
  });
});
