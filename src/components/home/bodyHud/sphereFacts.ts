/**
 * Facts from the person's own data that the Wellness Orb spells in dots between scores:
 * a dotted icon + a short value in the sphere, and the full sentence under it.
 * Facts with no data are left out, so a new account only sees what it has.
 */
import type { ActivitySnapshot } from '../../../types';
import type { TodayPulse } from '../../../utils/todayPulse';
import { DAILY_STEP_GOAL } from '../../../utils/activityHistoryHelpers';
import type { SphereFact } from './WellnessSphereView';

export type OrbFact = SphereFact & {
  /** Stable id, for analytics and tests. */
  key: string;
  /** Sentence shown under the sphere while the fact is on. */
  caption: string;
};

type Ring = { name: string; color: string; hasData: boolean; pct: number; valueLabel: string };

const C = {
  heart: '#FF4D8D',
  steps: '#3DCCF5',
  sleep: '#A78BFA',
  energy: '#F0A04A',
  exercise: '#FFD166',
  distance: '#5BE3A8',
  oxygen: '#5B8CFF',
  star: '#F7B267',
};

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

/** 8412 → "8.4k", 950 → "950". */
export function shortCount(n: number): string {
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(n));
}

/** "just now", "30 min ago", "2 hr ago", or '' when unknown. */
export function timeAgo(iso: string | undefined, now = Date.now()): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const min = Math.max(0, Math.round((now - t) / 60000));
  if (min < 2) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  return hr < 24 ? `${hr} hr ago` : 'earlier';
}

export function buildOrbFacts({
  activity,
  streakDays,
  todayPulse,
  rings,
  now = Date.now(),
}: {
  activity: ActivitySnapshot | null | undefined;
  streakDays: number;
  todayPulse?: TodayPulse | null;
  rings: Ring[];
  now?: number;
}): OrbFact[] {
  const out: OrbFact[] = [];
  const a = activity;

  if (a?.steps) {
    const left = DAILY_STEP_GOAL - a.steps;
    out.push({
      key: 'steps',
      icon: 'steps',
      color: C.steps,
      label: shortCount(a.steps),
      caption:
        left > 0
          ? `${fmt(a.steps)} steps today. Aim for ${fmt(DAILY_STEP_GOAL)} a day, ${fmt(left)} to go.`
          : `${fmt(a.steps)} steps today. Daily goal of ${fmt(DAILY_STEP_GOAL)} reached!`,
    });
  }
  if (a?.heartRate) {
    const ago = timeAgo(a.heartRateAt, now);
    out.push({
      key: 'heart_rate',
      icon: 'heart',
      color: C.heart,
      label: String(a.heartRate),
      caption: `Heart rate ${a.heartRate} bpm${ago ? `, ${ago}` : ''}. 60–100 bpm at rest is typical.`,
    });
  }
  if (a?.restingHeartRate) {
    out.push({
      key: 'resting_hr',
      icon: 'heart',
      color: '#FF7AA8',
      label: String(a.restingHeartRate),
      caption: `Resting heart rate ${a.restingHeartRate} bpm. Lower usually means a fitter heart.`,
    });
  }
  if (a?.hrvMs) {
    out.push({
      key: 'hrv',
      icon: 'heart',
      color: C.sleep,
      label: `${a.hrvMs}ms`,
      caption: `Heart rate variability ${a.hrvMs} ms. Higher than your usual means you're well recovered.`,
    });
  }
  if (a?.sleepHours) {
    const h = a.sleepHours;
    out.push({
      key: 'sleep',
      icon: 'moon',
      color: C.sleep,
      label: `${h.toFixed(1).replace(/\.0$/, '')}h`,
      caption:
        h < 7
          ? `${h.toFixed(1)} hours of sleep last night. Adults need 7–9 hours, try an earlier night.`
          : `${h.toFixed(1)} hours of sleep last night. Right in the 7–9 hours adults need.`,
    });
  }
  if (a?.exerciseMinutes) {
    const m = a.exerciseMinutes;
    out.push({
      key: 'exercise',
      icon: 'bolt',
      color: C.exercise,
      label: `${m}m`,
      caption:
        m < 30
          ? `${m} active minutes today. Aim for 30 a day (150 a week), ${30 - m} to go.`
          : `${m} active minutes today. You've hit the 30 a day target.`,
    });
  }
  if (a?.calories) {
    out.push({
      key: 'active_energy',
      icon: 'flame',
      color: C.energy,
      label: shortCount(a.calories),
      caption: `${fmt(a.calories)} kcal burned moving today. Every walk adds to it.`,
    });
  }
  if (a?.distanceKm) {
    out.push({
      key: 'distance',
      icon: 'pin',
      color: C.distance,
      label: `${a.distanceKm}km`,
      caption: `${a.distanceKm} km walked or run today.`,
    });
  }
  if (a?.flightsClimbed) {
    out.push({
      key: 'flights',
      icon: 'steps',
      color: C.distance,
      label: `${a.flightsClimbed}fl`,
      caption: `${a.flightsClimbed} flights of stairs today. Taking the stairs is an easy heart workout.`,
    });
  }
  if (a?.bloodOxygenPct) {
    out.push({
      key: 'blood_oxygen',
      icon: 'drop',
      color: C.oxygen,
      label: `${a.bloodOxygenPct}%`,
      caption: `Blood oxygen ${a.bloodOxygenPct}%. 95–100% is typical.`,
    });
  }
  if (streakDays > 0) {
    out.push({
      key: 'streak',
      icon: 'star',
      color: C.star,
      label: `${streakDays}d`,
      caption: `${streakDays}-day streak. Check in today to keep it going.`,
    });
  }
  if (todayPulse && todayPulse.total > 0) {
    out.push({
      key: 'today_pulse',
      icon: 'target',
      color: '#5BE3A8',
      label: `${todayPulse.done}/${todayPulse.total}`,
      caption: todayPulse.complete
        ? `All ${todayPulse.total} healthy actions done today. Great work!`
        : `${todayPulse.done} of ${todayPulse.total} healthy actions done today.`,
    });
  }
  const scored = rings.filter((r) => r.hasData);
  if (scored.length >= 2) {
    const low = scored.reduce((m, r) => (r.pct < m.pct ? r : m));
    const high = scored.reduce((m, r) => (r.pct > m.pct ? r : m));
    if (low !== high) {
      out.push({
        key: 'focus_category',
        icon: 'target',
        color: low.color,
        label: low.valueLabel,
        caption: `Focus area: ${low.name} ${low.valueLabel} / 10. Small steps here lift your score the most.`,
      });
      out.push({
        key: 'best_category',
        icon: 'star',
        color: high.color,
        label: high.valueLabel,
        caption: `Your strongest area: ${high.name} ${high.valueLabel} / 10. Keep it up.`,
      });
    }
  }
  return out;
}
