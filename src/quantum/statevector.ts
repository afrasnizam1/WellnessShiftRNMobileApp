/**
 * Exact state-vector simulator for small quantum circuits (Wellness Labs).
 *
 * This simulates genuine quantum gates by tracking all 2^n complex amplitudes. Nothing here is
 * random: probabilities come straight from |amplitude|^2. It runs on the phone, so no health
 * data leaves the device.
 *
 * Qubit order matches Qiskit (little-endian): qubit q is bit q of the basis index, so the
 * basis state |x_{n-1} … x_1 x_0⟩ has index Σ x_q·2^q.
 *
 * Gate conventions (same as Qiskit):
 *   H        = 1/√2 [[1, 1], [1, -1]]
 *   RX(θ)    = exp(-iθX/2) = [[cos θ/2, -i sin θ/2], [-i sin θ/2, cos θ/2]]
 *   RZ(θ)    = exp(-iθZ/2) = diag(e^{-iθ/2}, e^{iθ/2})
 *   RZZ(θ)   = exp(-iθ Z⊗Z/2): phase e^{-iθ/2} when the two bits are equal, e^{iθ/2} otherwise
 */

/** Hard cap so a Labs run can never use more than ~64 KB per state on a phone. */
export const MAX_QUBITS = 12;

export class StateVector {
  readonly n: number;
  readonly size: number;
  readonly re: Float64Array;
  readonly im: Float64Array;

  constructor(n: number) {
    if (!Number.isInteger(n) || n < 1 || n > MAX_QUBITS) {
      throw new RangeError(`StateVector supports 1–${MAX_QUBITS} qubits, got ${n}`);
    }
    this.n = n;
    this.size = 1 << n;
    this.re = new Float64Array(this.size);
    this.im = new Float64Array(this.size);
    this.re[0] = 1; // |00…0⟩
  }

  reset(): void {
    this.re.fill(0);
    this.im.fill(0);
    this.re[0] = 1;
  }

  /** Uniform superposition |+⟩^n, i.e. H on every qubit applied to |0…0⟩. */
  setUniform(): void {
    const a = 1 / Math.sqrt(this.size);
    this.re.fill(a);
    this.im.fill(0);
  }

  h(q: number): void {
    this.check(q);
    const bit = 1 << q;
    const s = Math.SQRT1_2;
    const { re, im } = this;
    for (let i = 0; i < this.size; i++) {
      if (i & bit) continue;
      const j = i | bit;
      const ar = re[i], ai = im[i], br = re[j], bi = im[j];
      re[i] = s * (ar + br); im[i] = s * (ai + bi);
      re[j] = s * (ar - br); im[j] = s * (ai - bi);
    }
  }

  rx(q: number, theta: number): void {
    this.check(q);
    const bit = 1 << q;
    const c = Math.cos(theta / 2);
    const s = Math.sin(theta / 2);
    const { re, im } = this;
    for (let i = 0; i < this.size; i++) {
      if (i & bit) continue;
      const j = i | bit;
      const ar = re[i], ai = im[i], br = re[j], bi = im[j];
      // a' = c·a − i·s·b ; b' = −i·s·a + c·b
      re[i] = c * ar + s * bi; im[i] = c * ai - s * br;
      re[j] = s * ai + c * br; im[j] = -s * ar + c * bi;
    }
  }

  rz(q: number, theta: number): void {
    this.check(q);
    const bit = 1 << q;
    const c = Math.cos(theta / 2);
    const s = Math.sin(theta / 2);
    const { re, im } = this;
    for (let i = 0; i < this.size; i++) {
      // bit 0 → e^{-iθ/2}, bit 1 → e^{+iθ/2}
      const sg = i & bit ? s : -s;
      const r = re[i], m = im[i];
      re[i] = r * c - m * sg;
      im[i] = r * sg + m * c;
    }
  }

  rzz(q1: number, q2: number, theta: number): void {
    this.check(q1);
    this.check(q2);
    if (q1 === q2) throw new RangeError('rzz needs two different qubits');
    const b1 = 1 << q1, b2 = 1 << q2;
    const c = Math.cos(theta / 2);
    const s = Math.sin(theta / 2);
    const { re, im } = this;
    for (let i = 0; i < this.size; i++) {
      const same = ((i & b1) !== 0) === ((i & b2) !== 0);
      const sg = same ? -s : s;
      const r = re[i], m = im[i];
      re[i] = r * c - m * sg;
      im[i] = r * sg + m * c;
    }
  }

  /** Multiply amplitude k by e^{-i·γ·diag[k]}: the exact cost unitary for a diagonal cost. */
  applyDiagonalPhase(diag: Float64Array, gamma: number): void {
    if (diag.length !== this.size) throw new RangeError('diagonal length must be 2^n');
    const { re, im } = this;
    for (let k = 0; k < this.size; k++) {
      const a = -gamma * diag[k];
      const c = Math.cos(a), s = Math.sin(a);
      const r = re[k], m = im[k];
      re[k] = r * c - m * s;
      im[k] = r * s + m * c;
    }
  }

  probabilities(): Float64Array {
    const p = new Float64Array(this.size);
    for (let k = 0; k < this.size; k++) p[k] = this.re[k] * this.re[k] + this.im[k] * this.im[k];
    return p;
  }

  /** ⟨ψ| D |ψ⟩ for a diagonal observable D. */
  expectationDiagonal(diag: Float64Array): number {
    let e = 0;
    for (let k = 0; k < this.size; k++) e += (this.re[k] * this.re[k] + this.im[k] * this.im[k]) * diag[k];
    return e;
  }

  norm(): number {
    let t = 0;
    for (let k = 0; k < this.size; k++) t += this.re[k] * this.re[k] + this.im[k] * this.im[k];
    return t;
  }

  private check(q: number): void {
    if (!Number.isInteger(q) || q < 0 || q >= this.n) throw new RangeError(`qubit ${q} out of range`);
  }
}

/** Basis index → bit array x (x[q] = bit q). */
export function indexToBits(index: number, n: number): number[] {
  const x = new Array<number>(n);
  for (let q = 0; q < n; q++) x[q] = (index >> q) & 1;
  return x;
}

/** Bit array → Qiskit-style label, highest qubit first (e.g. x = [1,0,0] → "001"). */
export function bitsToLabel(x: readonly number[]): string {
  let s = '';
  for (let q = x.length - 1; q >= 0; q--) s += x[q] ? '1' : '0';
  return s;
}
