/**
 * The Pulse — the beating core of the Wellness Sphere — shows how *today* is going,
 * while the sphere's shell shows overall wellness. It is built from things the app
 * already tracks: today's check-in, steps toward the daily goal, and daily plan tasks.
 */
import type { DailyTask } from '../types';
import { DAILY_STEP_GOAL } from './activityHistoryHelpers';

export type PulseItem = {
  key: string;
  label: string;
  done: boolean;
  /** 0–1; steps can be part-way. */
  fraction: number;
};

export type TodayPulse = {
  /** 0–1: how lit and strong the core is. */
  level: number;
  done: number;
  total: number;
  complete: boolean;
  items: PulseItem[];
};

type Input = {
  checkedIn: boolean;
  tasks?: DailyTask[] | null;
  steps?: number | null;
  stepGoal?: number;
};

export function buildTodayPulse({ checkedIn, tasks, steps, stepGoal = DAILY_STEP_GOAL }: Input): TodayPulse {
  const stepFraction = steps && stepGoal > 0 ? Math.min(1, Math.max(0, steps / stepGoal)) : 0;
  const items: PulseItem[] = [
    { key: 'checkIn', label: 'Daily check-in', done: checkedIn, fraction: checkedIn ? 1 : 0 },
    {
      key: 'steps',
      label: `${stepGoal.toLocaleString('en-GB')} steps`,
      done: stepFraction >= 1,
      fraction: stepFraction,
    },
    // Skipped tasks don't count toward the total — skipping isn't failing.
    ...(tasks ?? [])
      .filter((t) => t.status !== 'skipped')
      .map((t) => ({
        key: `task:${t.id}`,
        label: t.title,
        done: t.status === 'complete',
        fraction: t.status === 'complete' ? 1 : 0,
      })),
  ];
  const total = items.length;
  const done = items.filter((i) => i.done).length;
  const level = total ? items.reduce((s, i) => s + i.fraction, 0) / total : 0;
  return { level, done, total, complete: total > 0 && done === total, items };
}

/** One short line for the summary, e.g. "3 of 5 done today". */
export function pulseHeadline(p: TodayPulse): string {
  if (p.complete) return 'All done today';
  if (p.done === 0) return 'Nothing logged yet today';
  return `${p.done} of ${p.total} done today`;
}
