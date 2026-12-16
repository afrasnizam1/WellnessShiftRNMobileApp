/**
 * One type scale for the whole app (the theme's sizes, plus 10 for tiny badge labels).
 * Any other font size snaps to the nearest step, so screens can't drift to 14.5 / 19 / 26.
 * Display numbers of 40 and up are left alone.
 */
const TYPE_SCALE = [10, 11, 13, 15, 17, 20, 22, 28, 34];
export function snapFontSize(size: number): number {
  if (!Number.isFinite(size) || size >= 38) return size;
  let best = TYPE_SCALE[0];
  for (const step of TYPE_SCALE) if (Math.abs(step - size) <= Math.abs(best - size)) best = step;
  return best;
}
