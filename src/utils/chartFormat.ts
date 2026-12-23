/** Y-axis labels for 0–10 score charts: "8" not "8.000". */
export function scoreAxisLabel(label: string): string {
  const n = Number(label);
  if (!Number.isFinite(n)) return label;
  return String(Math.round(n * 10) / 10);
}
