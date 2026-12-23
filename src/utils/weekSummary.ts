// src/utils/weekSummary.ts — turn the last 7 days of score-ledger docs into a weekly summary.
import type { WellnessCategoryKey } from '../types';

export type LedgerDay = {
  date: string;
  actions?: Record<string, { category: WellnessCategoryKey; points: number; extra?: { category: WellnessCategoryKey; points: number }[] }>;
  gained?: Partial<Record<WellnessCategoryKey, number>>;
} | null;

export type WeekSummary = {
  /** Oldest → newest, one entry per day of the last 7 (today last). */
  days: { date: string; active: boolean; actions: number }[];
  daysActive: number;
  actions: number;
  /** Score points earned this week across all areas (before decay). */
  totalGain: number;
  /** Area that gained the most this week, if any. */
  bestCategory: WellnessCategoryKey | null;
  bestGain: number;
};

/** Date keys (YYYY-MM-DD, local time) for the last `n` days, oldest first, today last. */
export function lastDateKeys(n = 7, today: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  return out;
}

export function summariseWeek(dates: string[], ledgers: LedgerDay[]): WeekSummary {
  const byDate = new Map<string, LedgerDay>();
  ledgers.forEach((l) => { if (l?.date) byDate.set(l.date, l); });
  const gained: Partial<Record<WellnessCategoryKey, number>> = {};
  let actions = 0;
  const days = dates.map((date) => {
    const l = byDate.get(date);
    const n = l?.actions ? Object.keys(l.actions).length : 0;
    actions += n;
    Object.entries(l?.gained ?? {}).forEach(([k, v]) => {
      gained[k as WellnessCategoryKey] = (gained[k as WellnessCategoryKey] ?? 0) + (v ?? 0);
    });
    return { date, active: n > 0, actions: n };
  });
  let bestCategory: WellnessCategoryKey | null = null;
  let bestGain = 0;
  (Object.entries(gained) as [WellnessCategoryKey, number][]).forEach(([k, v]) => {
    if (v > bestGain) { bestGain = v; bestCategory = k; }
  });
  const totalGain = Math.round(Object.values(gained).reduce((a, b) => a + (b ?? 0), 0) * 100) / 100;
  return {
    days,
    daysActive: days.filter((d) => d.active).length,
    actions,
    totalGain,
    bestCategory,
    bestGain: Math.round(bestGain * 100) / 100,
  };
}
