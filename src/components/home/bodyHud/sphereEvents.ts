/**
 * Lets any screen ask the Home sphere to celebrate (score went up, check-in done, …).
 * If Home isn't on screen yet, the celebration waits and plays the next time it is.
 */
import type { OrbFact } from './sphereFacts';

export type SphereCelebration = Pick<OrbFact, 'label' | 'caption' | 'icon' | 'color'>;

let pending: SphereCelebration | null = null;
const listeners = new Set<(c: SphereCelebration) => void>();

export const sphereEvents = {
  celebrate(c: SphereCelebration) {
    pending = c;
    listeners.forEach((fn) => fn(c));
  },
  /** Takes (and clears) a celebration that is waiting to be shown. */
  take(): SphereCelebration | null {
    const c = pending;
    pending = null;
    return c;
  },
  subscribe(fn: (c: SphereCelebration) => void): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};
