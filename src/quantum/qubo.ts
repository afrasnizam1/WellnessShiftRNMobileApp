/**
 * QUBO (quadratic unconstrained binary optimisation) problems, the common language that both
 * the exact classical solver and QAOA work on.
 *
 *   C(x) = offset + Σ_i linear[i]·x_i + Σ_{i<j} Q_ij·x_i·x_j,   x_i ∈ {0, 1}
 *
 * A one-hot or "pick exactly k" rule is added as a penalty P·(Σx_i − k)².
 */
import { MAX_QUBITS } from './statevector';

export type QuadTerm = { i: number; j: number; w: number };

export type Qubo = {
  n: number;
  linear: number[];
  quadratic: QuadTerm[];
  offset: number;
};

export type Ising = {
  n: number;
  /** Coefficient of Z_i. */
  h: number[];
  /** Coefficients of Z_i Z_j (i < j). */
  J: QuadTerm[];
  offset: number;
};

export function emptyQubo(n: number): Qubo {
  return { n, linear: new Array(n).fill(0), quadratic: [], offset: 0 };
}

/** Adds w·x_i·x_j (merging duplicates; i ≠ j). */
export function addQuadratic(qubo: Qubo, i: number, j: number, w: number): void {
  if (i === j) {
    qubo.linear[i] += w; // x² = x for binaries
    return;
  }
  const a = Math.min(i, j), b = Math.max(i, j);
  const t = qubo.quadratic.find((q) => q.i === a && q.j === b);
  if (t) t.w += w;
  else qubo.quadratic.push({ i: a, j: b, w });
}

/** Adds P·(Σ_{i∈vars} x_i − k)². */
export function addCardinalityPenalty(qubo: Qubo, vars: readonly number[], k: number, P: number): void {
  for (const i of vars) qubo.linear[i] += P * (1 - 2 * k);
  for (let a = 0; a < vars.length; a++) {
    for (let b = a + 1; b < vars.length; b++) addQuadratic(qubo, vars[a], vars[b], 2 * P);
  }
  qubo.offset += P * k * k;
}

export function quboEnergy(qubo: Qubo, x: readonly number[]): number {
  let e = qubo.offset;
  for (let i = 0; i < qubo.n; i++) if (x[i]) e += qubo.linear[i];
  for (const { i, j, w } of qubo.quadratic) if (x[i] && x[j]) e += w;
  return e;
}

/** C(x) for every basis index (bit q of the index = x_q). Exact, 2^n values. */
export function quboDiagonal(qubo: Qubo): Float64Array {
  if (qubo.n > MAX_QUBITS) throw new RangeError(`at most ${MAX_QUBITS} variables`);
  const size = 1 << qubo.n;
  const d = new Float64Array(size);
  for (let k = 0; k < size; k++) {
    let e = qubo.offset;
    for (let i = 0; i < qubo.n; i++) if ((k >> i) & 1) e += qubo.linear[i];
    for (const { i, j, w } of qubo.quadratic) if ((k >> i) & 1 && (k >> j) & 1) e += w;
    d[k] = e;
  }
  return d;
}

/**
 * x_i = (1 − z_i)/2, with z_i = +1 for |0⟩ and −1 for |1⟩ (the eigenvalues of Z).
 * Gives C = offset + Σ h_i z_i + Σ J_ij z_i z_j, which maps to RZ / RZZ gates.
 */
export function quboToIsing(qubo: Qubo): Ising {
  const h = qubo.linear.map((a) => -a / 2);
  let offset = qubo.offset + qubo.linear.reduce((s, a) => s + a / 2, 0);
  const J: QuadTerm[] = [];
  for (const { i, j, w } of qubo.quadratic) {
    h[i] -= w / 4;
    h[j] -= w / 4;
    J.push({ i, j, w: w / 4 });
    offset += w / 4;
  }
  return { n: qubo.n, h, J, offset };
}

/** Largest absolute coefficient, used to scale problems so QAOA angles stay well behaved. */
export function quboScale(qubo: Qubo): number {
  let m = 0;
  for (const a of qubo.linear) m = Math.max(m, Math.abs(a));
  for (const { w } of qubo.quadratic) m = Math.max(m, Math.abs(w));
  return m || 1;
}

export type ExactResult = {
  /** Index of the best basis state (bit q = x_q). */
  bestIndex: number;
  bestX: number[];
  minEnergy: number;
  maxEnergy: number;
  /** How many states share the minimum (ties). */
  ties: number;
  evaluated: number;
  ms: number;
};

/**
 * Exact classical solver: checks all 2^n assignments. At ≤12 variables that is ≤4096
 * evaluations, so this is the guaranteed optimum and the baseline every QAOA run is judged by.
 */
export function solveExact(qubo: Qubo, diag?: Float64Array): ExactResult {
  const t0 = now();
  const d = diag ?? quboDiagonal(qubo);
  let best = 0, min = Infinity, max = -Infinity, ties = 0;
  for (let k = 0; k < d.length; k++) {
    const e = d[k];
    if (e < min - 1e-12) { min = e; best = k; ties = 1; }
    else if (Math.abs(e - min) <= 1e-12) ties++;
    if (e > max) max = e;
  }
  const bestX = new Array<number>(qubo.n);
  for (let q = 0; q < qubo.n; q++) bestX[q] = (best >> q) & 1;
  return { bestIndex: best, bestX, minEnergy: min, maxEnergy: max, ties, evaluated: d.length, ms: now() - t0 };
}

export function now(): number {
  const p = (globalThis as { performance?: { now(): number } }).performance;
  return p ? p.now() : Date.now();
}
