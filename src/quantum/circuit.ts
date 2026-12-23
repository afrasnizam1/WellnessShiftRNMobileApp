/**
 * Gate-level QAOA circuits. These are what Wellness Labs draws, what the Qiskit cross-check
 * rebuilds in Python, and a second, independent way to simulate the same QAOA state
 * (qaoa.ts uses a faster but mathematically identical diagonal-phase path).
 *
 * One QAOA layer for the Ising cost C = Σ h_i Z_i + Σ J_ij Z_i Z_j:
 *   cost   e^{-iγC}     = Π RZ_i(2γ h_i) · Π RZZ_ij(2γ J_ij)   (terms commute)
 *   mixer  e^{-iβΣX_i}  = Π RX_i(2β)
 * starting from H on every qubit.
 */
import { StateVector } from './statevector';
import type { Ising } from './qubo';

export type Gate =
  | { op: 'h'; q: number }
  | { op: 'rx'; q: number; theta: number }
  | { op: 'rz'; q: number; theta: number }
  | { op: 'rzz'; q: [number, number]; theta: number };

export type Circuit = { n: number; gates: Gate[] };

/** Coefficients below this are skipped (they would be identity gates). */
const EPS = 1e-12;

export function buildQaoaCircuit(ising: Ising, gammas: readonly number[], betas: readonly number[]): Circuit {
  if (gammas.length !== betas.length) throw new RangeError('need one γ and one β per layer');
  const gates: Gate[] = [];
  for (let q = 0; q < ising.n; q++) gates.push({ op: 'h', q });
  for (let l = 0; l < gammas.length; l++) {
    const g = gammas[l];
    for (let q = 0; q < ising.n; q++) {
      if (Math.abs(ising.h[q]) > EPS) gates.push({ op: 'rz', q, theta: 2 * g * ising.h[q] });
    }
    for (const { i, j, w } of ising.J) {
      if (Math.abs(w) > EPS) gates.push({ op: 'rzz', q: [i, j], theta: 2 * g * w });
    }
    for (let q = 0; q < ising.n; q++) gates.push({ op: 'rx', q, theta: 2 * betas[l] });
  }
  return { n: ising.n, gates };
}

export function simulateCircuit(circuit: Circuit, sv = new StateVector(circuit.n)): StateVector {
  sv.reset();
  for (const g of circuit.gates) {
    switch (g.op) {
      case 'h': sv.h(g.q); break;
      case 'rx': sv.rx(g.q, g.theta); break;
      case 'rz': sv.rz(g.q, g.theta); break;
      case 'rzz': sv.rzz(g.q[0], g.q[1], g.theta); break;
    }
  }
  return sv;
}

export type CircuitStats = {
  qubits: number;
  gates: number;
  twoQubitGates: number;
  /** Circuit depth if gates on different qubits run in parallel (simple greedy layering). */
  depth: number;
};

export function circuitStats(c: Circuit): CircuitStats {
  const level = new Array<number>(c.n).fill(0);
  let two = 0;
  for (const g of c.gates) {
    if (g.op === 'rzz') {
      two++;
      const [a, b] = g.q;
      const d = Math.max(level[a], level[b]) + 1;
      level[a] = d;
      level[b] = d;
    } else {
      level[g.q] += 1;
    }
  }
  return { qubits: c.n, gates: c.gates.length, twoQubitGates: two, depth: Math.max(0, ...level) };
}
