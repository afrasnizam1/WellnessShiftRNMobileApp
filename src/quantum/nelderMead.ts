/**
 * Nelder–Mead simplex minimiser (classical, derivative-free). This is the "classical" half of
 * the hybrid quantum–classical loop: it tunes the QAOA angles from measured energies.
 * Deterministic: same start → same result.
 */
export type NMOptions = { maxEvals?: number; tol?: number; step?: number };

export type NMResult = { x: number[]; f: number; evals: number };

export function nelderMead(f: (x: number[]) => number, x0: readonly number[], opts: NMOptions = {}): NMResult {
  const maxEvals = opts.maxEvals ?? 200;
  const tol = opts.tol ?? 1e-6;
  const step = opts.step ?? 0.15;
  const n = x0.length;
  let evals = 0;
  const F = (x: number[]) => { evals++; return f(x); };

  let simplex: { x: number[]; f: number }[] = [{ x: [...x0], f: F([...x0]) }];
  for (let i = 0; i < n; i++) {
    const x = [...x0];
    x[i] += step;
    simplex.push({ x, f: F(x) });
  }

  while (evals < maxEvals) {
    simplex.sort((a, b) => a.f - b.f);
    const best = simplex[0], worst = simplex[n], second = simplex[n - 1];
    if (Math.abs(worst.f - best.f) < tol) break;

    const centroid = new Array<number>(n).fill(0);
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) centroid[i] += simplex[k].x[i] / n;
    const along = (t: number) => centroid.map((c, i) => c + t * (worst.x[i] - c));

    const xr = along(-1);
    const fr = F(xr);
    if (fr < best.f) {
      const xe = along(-2);
      const fe = F(xe);
      simplex[n] = fe < fr ? { x: xe, f: fe } : { x: xr, f: fr };
    } else if (fr < second.f) {
      simplex[n] = { x: xr, f: fr };
    } else {
      const xc = fr < worst.f ? along(-0.5) : along(0.5);
      const fc = F(xc);
      if (fc < Math.min(fr, worst.f)) {
        simplex[n] = { x: xc, f: fc };
      } else {
        // shrink towards the best point
        simplex = simplex.map((p, k) => {
          if (k === 0) return p;
          const x = p.x.map((v, i) => best.x[i] + 0.5 * (v - best.x[i]));
          return { x, f: F(x) };
        });
      }
    }
  }
  simplex.sort((a, b) => a.f - b.f);
  return { x: simplex[0].x, f: simplex[0].f, evals };
}
