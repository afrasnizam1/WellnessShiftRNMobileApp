/** One point per calendar day (the last score saved that day), oldest first. */
export function latestPerDay<T extends { date: string | Date }>(oldestFirst: T[]): T[] {
  const byDay = new Map<string, T>();
  for (const s of oldestFirst) {
    const d = new Date(s.date);
    const key = Number.isNaN(d.getTime()) ? String(s.date) : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    byDay.delete(key);
    byDay.set(key, s);
  }
  return [...byDay.values()];
}
