// src/utils/formatScore.ts — the one rule for showing a wellness score.
//
// Scores are stored to 0.01 (the score engine adds small amounts like +0.05), but people
// always see one decimal place, rounded half up, within 0–10. Use this everywhere a
// score is shown so the same number never reads 7.99 on one card and 8.0 on another.

/** A 0–10 score as people see it: one decimal place, e.g. 7.99 → "8.0", 7.06 → "7.1". */
export function formatScore(score: number | null | undefined): string {
  if (score == null || !Number.isFinite(score)) return '—';
  const clamped = Math.min(10, Math.max(0, score));
  // Work in tenths with an epsilon so float noise (7.05 → 7.0499…) still rounds up.
  return (Math.round(clamped * 10 + 1e-9) / 10).toFixed(1);
}

/** The same score as a number (for charts, sorting and comparisons people can see). */
export function roundScore(score: number): number {
  return Number(formatScore(score));
}
