import type { Joint, JointName, Pose } from './types';

export const MIN_CONF = 0.3;

export function get(p: Pose, name: JointName): Joint | null {
  const j = p.joints[name];
  return j && j.c >= MIN_CONF ? j : null;
}

/** Angle ABC at B, in degrees (0–180). */
export function angle(a: Joint, b: Joint, c: Joint): number {
  const v1x = a.x - b.x, v1y = a.y - b.y;
  const v2x = c.x - b.x, v2y = c.y - b.y;
  const d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (d === 0) return 180;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Angle of the line from a to b away from straight up/down, in degrees (0 = vertical). */
export function fromVertical(a: Joint, b: Joint): number {
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  return (Math.atan2(dx, dy) * 180) / Math.PI;
}

/** Signed tilt of the line a→b from horizontal, degrees. Positive = b lower on screen. */
export function tilt(a: Joint, b: Joint): number {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

export type Side = 'left' | 'right';

/** The side (for side-on exercises) whose joints are seen most clearly. */
export function bestSide(p: Pose, parts: ('Shoulder' | 'Elbow' | 'Wrist' | 'Hip' | 'Knee' | 'Ankle')[]): Side | null {
  const score = (s: Side) =>
    parts.reduce((sum, part) => sum + (p.joints[`${s}${part}` as JointName]?.c ?? 0), 0);
  const l = score('left'), r = score('right');
  const need = parts.length * MIN_CONF;
  if (l < need && r < need) return null;
  return l >= r ? 'left' : 'right';
}

export function sideJoints(p: Pose, s: Side, parts: ('Shoulder' | 'Elbow' | 'Wrist' | 'Hip' | 'Knee' | 'Ankle')[]): Joint[] | null {
  const out: Joint[] = [];
  for (const part of parts) {
    const j = get(p, `${s}${part}` as JointName);
    if (!j) return null;
    out.push(j);
  }
  return out;
}

/** Perpendicular offset of p from the line a→c, positive when p is below the line on screen. */
export function offsetBelowLine(a: Joint, c: Joint, p: Joint): number {
  if (c.x === a.x) return 0;
  const t = (p.x - a.x) / (c.x - a.x);
  const lineY = a.y + t * (c.y - a.y);
  return p.y - lineY;
}
