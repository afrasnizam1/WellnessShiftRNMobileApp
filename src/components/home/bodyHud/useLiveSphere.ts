/**
 * Live mode for the Wellness Orb: while you're moving, the dots show what's happening now
 * instead of the usual rotation of facts.
 *
 *  - Workout heart rate: a heart reading under 3 minutes old that's well above resting
 *    → dotted heart + live bpm, with the training zone in the caption.
 *  - Running: steps climbing fast since the last check → bolt + distance today, with pace.
 *  - Walking: steps climbing steadily → footprints + distance today.
 *  - Calories: during a high-heart-rate session the caption adds active kcal burned today.
 *  - Step goal reached: a burst of shooting stars and a "Goal!" moment.
 *
 * Reads Apple Health every 30 seconds while Home is on screen. Heart rate needs an Apple Watch;
 * steps and distance come from the iPhone too, but Apple Health can lag a minute or two.
 */
import { useEffect, useRef, useState } from 'react';
import { healthKitService, type LiveVitals } from '../../../services/healthkit';
import { DAILY_STEP_GOAL } from '../../../utils/activityHistoryHelpers';
import type { OrbFact } from './sphereFacts';

const POLL_MS = 15_000;
/** Ignore heart rate readings older than this. */
const HR_FRESH_MS = 3 * 60 * 1000;

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

/** Training zone from % of estimated max heart rate. */
function zoneFor(bpm: number, maxHr: number): { label: string; color: string } {
  const pct = bpm / maxHr;
  if (pct >= 0.9) return { label: 'Zone 5 · max effort', color: '#FF4D4D' };
  if (pct >= 0.8) return { label: 'Zone 4 · hard', color: '#FF7A45' };
  if (pct >= 0.7) return { label: 'Zone 3 · cardio', color: '#F0A04A' };
  if (pct >= 0.6) return { label: 'Zone 2 · fat burn', color: '#5BE3A8' };
  return { label: 'Zone 1 · easy', color: '#3DCCF5' };
}

export function buildLiveFact(
  now: LiveVitals,
  prev: { steps: number; at: number } | null,
  opts: { restingHr?: number; age?: number; nowMs?: number } = {},
): OrbFact | null {
  const nowMs = opts.nowMs ?? Date.now();
  const maxHr = 220 - (opts.age && opts.age > 10 && opts.age < 100 ? opts.age : 35);
  const resting = opts.restingHr ?? 65;

  // 1. Workout heart rate.
  const hrFresh = now.heartRate && now.heartRateAt && nowMs - now.heartRateAt < HR_FRESH_MS;
  // Training mode: heart rate clearly raised above resting.
  if (hrFresh && now.heartRate! >= Math.max(95, resting + 25)) {
    const zone = zoneFor(now.heartRate!, maxHr);
    const kcal = now.activeKcal > 0 ? ` · ${fmt(now.activeKcal)} kcal burned today` : '';
    return {
      key: 'live_heart',
      icon: 'heart',
      color: zone.color,
      label: String(now.heartRate),
      bpm: now.heartRate!,
      caption: `Training mode · ${now.heartRate} bpm live · ${zone.label}${kcal}`,
    };
  }

  // 2/3. Walking or running: steps climbing since the last check.
  if (prev && now.steps > prev.steps) {
    const minutes = Math.max(0.25, (nowMs - prev.at) / 60000);
    const perMin = (now.steps - prev.steps) / minutes;
    const km = now.distanceKm >= 10 ? now.distanceKm.toFixed(1) : now.distanceKm.toFixed(2);
    if (perMin >= 140) {
      return {
        key: 'live_run',
        icon: 'bolt',
        color: '#FFD166',
        label: `${km}km`,
        caption: `Training mode · Running · ${km} km today · ${Math.round(perMin)} steps a minute`,
      };
    }
    if (perMin >= 60) {
      return {
        key: 'live_walk',
        icon: 'steps',
        color: '#3DCCF5',
        label: `${km}km`,
        caption: `Active · Walking · ${km} km today · ${fmt(now.steps)} steps`,
      };
    }
  }
  return null;
}

export function useLiveSphere(focused: boolean, opts: { restingHr?: number; age?: number }) {
  const [live, setLive] = useState<OrbFact | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const prev = useRef<{ steps: number; at: number } | null>(null);
  const goalCelebrated = useRef(false);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    if (!focused) return;
    let cancelled = false;
    let goalTimer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      const v = await healthKitService.getLiveVitals();
      if (cancelled || !v) return;
      const nowMs = Date.now();
      const p = prev.current;

      // Step goal crossed since the last check: shooting stars + a "Goal!" moment.
      if (p && p.steps < DAILY_STEP_GOAL && v.steps >= DAILY_STEP_GOAL && !goalCelebrated.current) {
        goalCelebrated.current = true;
        setBurstKey((k) => k + 1);
        setLive({
          key: 'live_goal',
          icon: 'star',
          color: '#F7B267',
          label: 'Goal!',
          caption: `Daily step goal reached · ${fmt(v.steps)} steps. Brilliant!`,
        });
        goalTimer = setTimeout(() => setLive(null), 12_000);
      } else {
        setLive(buildLiveFact(v, p, { ...optsRef.current, nowMs }));
      }
      prev.current = { steps: v.steps, at: nowMs };
    };

    poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
      if (goalTimer) clearTimeout(goalTimer);
    };
  }, [focused]);

  return { live, burstKey };
}
