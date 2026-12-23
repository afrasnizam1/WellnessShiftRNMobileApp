/**
 * QAOA (Quantum Approximate Optimisation Algorithm), simulated exactly on the phone.
 *
 * Hybrid loop: a classical optimiser (Nelder–Mead) picks angles γ, β → the simulated quantum
 * circuit prepares |ψ(γ,β)⟩ → we read the exact expected cost ⟨ψ|C|ψ⟩ → repeat.
 *
 * Simulation path: the cost layer e^{-iγC} is diagonal, so it is applied as an exact phase per
 * basis state (identical to the RZ/RZZ gates in circuit.ts up to a global phase, which the
 * tests check). The mixer is real RX gates. There is no sampling noise and no randomness.
 *
 * What this is NOT: it is not real quantum hardware and offers no quantum advantage at this
 * size. solveExact() always finds the true optimum faster. QAOA results are reported against
 * that exact answer.
 */
import { StateVector } from './statevector';
import { buildQaoaCircuit, circuitStats, type Circuit, type CircuitStats } from './circuit';
import { nelderMead } from './nelderMead';
import { now, quboDiagonal, quboScale, quboToIsing, solveExact, type ExactResult, type Qubo } from './qubo';

export type QaoaOptions = {
  /** Number of QAOA layers (1–3). */
  p?: number;
  /** Stop optimising after this many ms and return the best angles so far. */
  timeBudgetMs?: number;
  /** Max energy evaluations per Nelder–Mead run. */
  maxEvalsPerRun?: number;
  /** Optional: which assignments satisfy the hard rules (e.g. "exactly 3 tasks"). */
  isFeasible?: (index: number) => boolean;
};

export type StateProb = { index: number; prob: number; energy: number };

export type QaoaResult = {
  p: number;
  /** Angles in the problem's own units (what the circuit uses). */
  gammas: number[];
  betas: number[];
  /** ⟨C⟩ of the final state. */
  expectedEnergy: number;
  /** (C_max − ⟨C⟩)/(C_max − C_min): 1 = always optimal, 0 = always worst. */
  approximationRatio: number;
  /** Probability of measuring an optimal assignment. */
  probOptimal: number;
  /** Probability of measuring an assignment that obeys the hard rules (1 if no rule given). */
  probFeasible: number;
  mostLikely: StateProb;
  /** Highest-probability states, best first. */
  top: StateProb[];
  probabilities: Float64Array;
  evaluations: number;
  ms: number;
  timedOut: boolean;
  circuit: Circuit;
  stats: CircuitStats;
  exact: ExactResult;
};

/** Prepares |ψ(γ,β)⟩ for a (scaled) diagonal cost. */
export function prepareQaoaState(
  sv: StateVector,
  diag: Float64Array,
  gammas: readonly number[],
  betas: readonly number[],
): StateVector {
  sv.setUniform();
  for (let l = 0; l < gammas.length; l++) {
    sv.applyDiagonalPhase(diag, gammas[l]);
    const t = 2 * betas[l];
    for (let q = 0; q < sv.n; q++) sv.rx(q, t);
  }
  return sv;
}

export function runQaoa(qubo: Qubo, opts: QaoaOptions = {}): QaoaResult {
  const t0 = now();
  const p = Math.max(1, Math.min(3, Math.round(opts.p ?? 1)));
  const budget = opts.timeBudgetMs ?? 2000;
  const maxEvals = opts.maxEvalsPerRun ?? 150;

  const diag = quboDiagonal(qubo);
  const exact = solveExact(qubo, diag);
  const scale = quboScale(qubo);
  const scaled = new Float64Array(diag.length);
  for (let k = 0; k < diag.length; k++) scaled[k] = (diag[k] - qubo.offset) / scale;

  const sv = new StateVector(qubo.n);
  let evaluations = 0;
  let timedOut = false;
  const energy = (g: readonly number[], b: readonly number[]) => {
    evaluations++;
    prepareQaoaState(sv, scaled, g, b);
    return sv.expectationDiagonal(scaled);
  };
  const outOfTime = () => {
    if (now() - t0 > budget) timedOut = true;
    return timedOut;
  };

  // Layer 1: coarse grid over (γ, β), then refine the two best points with Nelder–Mead.
  const grid: { g: number; b: number; f: number }[] = [];
  const G = 14, B = 8;
  for (let a = 0; a < G && !outOfTime(); a++) {
    for (let c = 0; c < B; c++) {
      const g = ((a + 0.5) / G) * Math.PI;
      const b = ((c + 0.5) / B) * (Math.PI / 2);
      grid.push({ g, b, f: energy([g], [b]) });
    }
  }
  grid.sort((x, y) => x.f - y.f);
  let bestG: number[] = [grid[0]?.g ?? 0.4];
  let bestB: number[] = [grid[0]?.b ?? 0.4];
  let bestF = grid[0]?.f ?? energy(bestG, bestB);
  for (const s of grid.slice(0, 2)) {
    if (outOfTime()) break;
    const r = nelderMead((v) => energy([v[0]], [v[1]]), [s.g, s.b], { maxEvals });
    if (r.f < bestF) { bestF = r.f; bestG = [r.x[0]]; bestB = [r.x[1]]; }
  }

  // Deeper layers: extend the previous angles (linear interpolation start), then refine.
  for (let layer = 2; layer <= p && !outOfTime(); layer++) {
    const g0 = interp(bestG), b0 = interp(bestB);
    const r = nelderMead(
      (v) => energy(v.slice(0, layer), v.slice(layer)),
      [...g0, ...b0],
      { maxEvals: maxEvals * layer },
    );
    // A deeper circuit can always match a shallower one, so keep it only if it is no worse.
    if (r.f <= bestF + 1e-12) { bestF = r.f; bestG = r.x.slice(0, layer); bestB = r.x.slice(layer); }
    else { bestG = [...bestG, 0]; bestB = [...bestB, 0]; }
  }

  // Final state and read-outs (energies back in real units).
  prepareQaoaState(sv, scaled, bestG, bestB);
  const probs = sv.probabilities();
  const expectedEnergy = sv.expectationDiagonal(diag);
  const range = exact.maxEnergy - exact.minEnergy;
  let probOptimal = 0, probFeasible = 0;
  for (let k = 0; k < probs.length; k++) {
    if (Math.abs(diag[k] - exact.minEnergy) <= 1e-9) probOptimal += probs[k];
    if (!opts.isFeasible || opts.isFeasible(k)) probFeasible += probs[k];
  }
  const order = Array.from(probs.keys()).sort((a, b) => probs[b] - probs[a]);
  const top = order.slice(0, 8).map((index) => ({ index, prob: probs[index], energy: diag[index] }));

  // Angles in real units for the drawn / exported circuit: e^{-iγ'C} with γ' = γ/scale.
  const gammas = bestG.map((g) => g / scale);
  const circuit = buildQaoaCircuit(quboToIsing(qubo), gammas, bestB);

  return {
    p: bestG.length,
    gammas,
    betas: bestB,
    expectedEnergy,
    approximationRatio: range > 0 ? (exact.maxEnergy - expectedEnergy) / range : 1,
    probOptimal,
    probFeasible,
    mostLikely: top[0],
    top,
    probabilities: probs,
    evaluations,
    ms: now() - t0,
    timedOut,
    circuit,
    stats: circuitStats(circuit),
    exact,
  };
}

/** INTERP start for layer p+1 from layer p angles (Zhou et al., 2020). */
function interp(a: readonly number[]): number[] {
  const p = a.length;
  const out: number[] = [];
  for (let i = 0; i <= p; i++) {
    const left = i - 1 >= 0 ? a[i - 1] : 0;
    const right = i < p ? a[i] : 0;
    out.push((i / p) * left + ((p - i) / p) * right);
  }
  return out;
}
