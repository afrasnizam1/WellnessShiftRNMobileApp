/**
 * Form Coach engine: turns a stream of body poses into reps, form cues and range measurements.
 * Pure TypeScript (no React, no native) so it can be unit-tested with made-up poses.
 *
 * Coaching only: it measures joint angles from the camera. It does not diagnose anything.
 */
import { angle, bestSide, fromVertical, get, offsetBelowLine, sideJoints } from './geometry';
import { RANGE_STEPS, RANGE_STEP_MS } from './exercises';
import type { CoachEvent, CoachState, CueId, ExerciseId, Pose, RangeResult, RepResult, SessionSummary } from './types';

const SMOOTH = 0.5;
const LOST_MS = 1500;
const CUE_GAP_MS = 2500;
const SAME_CUE_GAP_MS = 6000;
const FAST_REP_MS = 900;

type RepCfg = {
  /** 'down': rep = metric drops then comes back up (squat, push-up). 'up': rises then falls (arm raise). */
  dir: 'down' | 'up';
  start: number;
  end: number;
  /** Ignore movements that never pass this (not a real attempt). */
  ignore: number;
};

const REP_CFG: Partial<Record<ExerciseId, RepCfg>> = {
  squat: { dir: 'down', start: 145, end: 160, ignore: 130 },
  pushup: { dir: 'down', start: 145, end: 155, ignore: 130 },
  armRaise: { dir: 'up', start: 60, end: 40, ignore: 100 },
};

type Frame = { metric: number | null; extra: Record<string, number> };

export class FormCoach {
  readonly exercise: ExerciseId;
  state: CoachState = {
    reps: [], holdMs: 0, inPosition: false, metric: null, visible: false,
    step: 0, stepBest: 0, ranges: [], finished: false,
  };

  private smoothed: number | null = null;
  private lastSeen = 0;
  private lastT = 0;
  private inRep = false;
  private repStart = 0;
  private peak = 0;
  private worst: Record<string, number> = {};
  private lastCueAt = -Infinity;
  private lastCueById: Partial<Record<CueId, number>> = {};
  private stepStartedAt: number | null = null;
  private plankOutSince: number | null = null;

  constructor(exercise: ExerciseId) {
    this.exercise = exercise;
  }

  update(pose: Pose): CoachEvent[] {
    const events: CoachEvent[] = [];
    if (this.state.finished) return events;
    const t = pose.t;
    const dt = this.lastT ? Math.min(250, Math.max(0, t - this.lastT)) : 0;
    this.lastT = t;

    const f = this.measure(pose);
    if (f.metric == null) {
      this.state.visible = false;
      this.state.metric = null;
      if (this.lastSeen && t - this.lastSeen > LOST_MS) this.cue('inFrame', t, events);
      if (!this.lastSeen && t - (this.firstT ??= t) > LOST_MS) this.cue('inFrame', t, events);
      if (this.exercise === 'plank') this.state.inPosition = false;
      return events;
    }
    this.lastSeen = t;
    this.state.visible = true;
    this.smoothed = this.smoothed == null ? f.metric : this.smoothed + SMOOTH * (f.metric - this.smoothed);
    const m = this.smoothed;
    this.state.metric = Math.round(m);

    if (this.exercise === 'plank') this.plank(f, t, dt, events);
    else if (this.exercise === 'rangeCheck') this.range(f, m, t, events);
    else this.reps(f, m, t, events);
    return events;
  }

  private firstT: number | undefined;

  // ─── Measuring ───────────────────────────────────────────────────────────────────────

  private measure(p: Pose): Frame {
    switch (this.exercise) {
      case 'squat': {
        const s = bestSide(p, ['Shoulder', 'Hip', 'Knee', 'Ankle']);
        const j = s && sideJoints(p, s, ['Shoulder', 'Hip', 'Knee', 'Ankle']);
        if (!j) return { metric: null, extra: {} };
        const [sh, hip, knee, ankle] = j;
        return { metric: angle(hip, knee, ankle), extra: { lean: fromVertical(hip, sh) } };
      }
      case 'pushup':
      case 'plank': {
        const s = bestSide(p, ['Shoulder', 'Elbow', 'Wrist', 'Hip', 'Ankle']);
        let j = s && sideJoints(p, s, ['Shoulder', 'Elbow', 'Wrist', 'Hip', 'Ankle']);
        // Knee push-ups / planks: use the knee as the end of the body line.
        if (!j && s) {
          const k = sideJoints(p, s, ['Shoulder', 'Elbow', 'Wrist', 'Hip', 'Knee']);
          if (k) j = k;
        }
        if (!j) return { metric: null, extra: {} };
        const [sh, el, wr, hip, foot] = j;
        const bodyLen = Math.hypot(foot.x - sh.x, foot.y - sh.y) || 1;
        const sag = offsetBelowLine(sh, foot, hip) / bodyLen;
        const horizontal = fromVertical(sh, foot);
        const line = angle(sh, hip, foot);
        if (this.exercise === 'plank') return { metric: line, extra: { sag, horizontal } };
        return { metric: angle(sh, el, wr), extra: { sag, horizontal, line } };
      }
      case 'armRaise': {
        const arm = (s: 'left' | 'right') => {
          const hip = get(p, `${s}Hip`) ?? null;
          const sh = get(p, `${s}Shoulder`);
          const el = get(p, `${s}Elbow`);
          const wr = get(p, `${s}Wrist`);
          if (!sh || !el) return null;
          // No hip in frame: use straight down from the shoulder.
          const down = hip ?? { x: sh.x, y: sh.y + 100, c: 1 };
          return { raise: angle(down, sh, wr ?? el), elbow: wr ? angle(sh, el, wr) : 180 };
        };
        const l = arm('left'), r = arm('right');
        if (!l && !r) return { metric: null, extra: {} };
        const vals = [l, r].filter(Boolean) as { raise: number; elbow: number }[];
        const metric = vals.reduce((a, v) => a + v.raise, 0) / vals.length;
        return {
          metric,
          extra: {
            diff: l && r ? Math.abs(l.raise - r.raise) : 0,
            elbow: Math.min(...vals.map((v) => v.elbow)),
          },
        };
      }
      case 'rangeCheck': {
        const step = RANGE_STEPS[this.state.step];
        if (!step) return { metric: null, extra: {} };
        if (step.key === 'leftShoulder' || step.key === 'rightShoulder') {
          const s = step.key === 'leftShoulder' ? 'left' : 'right';
          const sh = get(p, `${s}Shoulder`);
          const el = get(p, `${s}Elbow`);
          const wr = get(p, `${s}Wrist`);
          if (!sh || !(wr || el)) return { metric: null, extra: {} };
          const hip = get(p, `${s}Hip`) ?? { x: sh.x, y: sh.y + 100, c: 1 };
          return { metric: angle(hip, sh, (wr ?? el)!), extra: {} };
        }
        const le = get(p, 'leftEar') ?? get(p, 'leftEye');
        const re = get(p, 'rightEar') ?? get(p, 'rightEye');
        const ls = get(p, 'leftShoulder');
        const rs = get(p, 'rightShoulder');
        if (!le || !re) return { metric: null, extra: {} };
        const headTilt = (Math.atan2(le.y - re.y, Math.abs(le.x - re.x)) * 180) / Math.PI;
        const shoulderTilt = ls && rs ? (Math.atan2(ls.y - rs.y, Math.abs(ls.x - rs.x)) * 180) / Math.PI : 0;
        const leftward = headTilt - shoulderTilt; // + = head tilted to the person's left
        return { metric: step.key === 'neckLeft' ? leftward : -leftward, extra: {} };
      }
    }
  }

  // ─── Reps ────────────────────────────────────────────────────────────────────────────

  private reps(f: Frame, m: number, t: number, events: CoachEvent[]) {
    const cfg = REP_CFG[this.exercise]!;
    const past = (v: number, edge: number) => (cfg.dir === 'down' ? v < edge : v > edge);
    const back = (v: number, edge: number) => (cfg.dir === 'down' ? v > edge : v < edge);

    if (!this.inRep) {
      if (past(m, cfg.start)) {
        this.inRep = true;
        this.repStart = t;
        this.peak = m;
        this.worst = {};
      }
      return;
    }

    this.peak = cfg.dir === 'down' ? Math.min(this.peak, m) : Math.max(this.peak, m);
    for (const [k, v] of Object.entries(f.extra)) {
      this.worst[k] = k === 'elbow' ? Math.min(this.worst[k] ?? 180, v) : Math.max(this.worst[k] ?? -Infinity, v);
    }
    if (this.exercise === 'pushup') {
      this.worst.minSag = Math.min(this.worst.minSag ?? Infinity, f.extra.sag ?? 0);
    }

    if (!back(m, cfg.end)) return;
    this.inRep = false;
    const durationMs = t - this.repStart;
    const peak = Math.round(this.peak);
    const issues: CueId[] = [];
    let counted = true;

    if (this.exercise === 'squat') {
      if (this.peak > cfg.ignore) return;
      if (this.peak > 100) issues.push('deeper');
      if ((this.worst.lean ?? 0) > 50) issues.push('chestUp');
    } else if (this.exercise === 'pushup') {
      if (this.peak > cfg.ignore) return;
      if (this.peak > 100) {
        issues.push('halfRep');
        counted = false;
      }
      if ((this.worst.sag ?? 0) > 0.08) issues.push('hipsUp');
      else if ((this.worst.minSag ?? 0) < -0.1) issues.push('hipsDown');
    } else if (this.exercise === 'armRaise') {
      if (this.peak < cfg.ignore) return;
      if (this.peak < 150) issues.push('higher');
      if ((this.worst.elbow ?? 180) < 140) issues.push('elbowsStraight');
      if ((this.worst.diff ?? 0) > 20) issues.push('evenArms');
    }
    if (durationMs < FAST_REP_MS) issues.push('slowDown');

    if (counted) {
      const rep: RepResult = {
        index: this.state.reps.length + 1,
        good: issues.length === 0,
        issues,
        peak,
        durationMs,
      };
      this.state.reps.push(rep);
      events.push({ type: 'rep', rep });
    }
    if (issues[0]) this.cue(issues[0], t, events, true);
  }

  // ─── Plank ───────────────────────────────────────────────────────────────────────────

  private plank(f: Frame, t: number, dt: number, events: CoachEvent[]) {
    const horizontal = (f.extra.horizontal ?? 0) > 55;
    const sag = f.extra.sag ?? 0;
    const straight = (f.metric ?? 0) >= 160 && Math.abs(sag) < 0.08;
    const good = horizontal && straight;
    this.state.inPosition = good;
    if (good) {
      this.state.holdMs += dt;
      this.plankOutSince = null;
      return;
    }
    if (!horizontal) return;
    this.plankOutSince ??= t;
    if (t - this.plankOutSince > 700) this.cue(sag > 0 ? 'hipsUp' : 'hipsDown', t, events);
  }

  // ─── Range check ─────────────────────────────────────────────────────────────────────

  private range(f: Frame, m: number, t: number, events: CoachEvent[]) {
    const step = RANGE_STEPS[this.state.step];
    if (!step) return;
    if (this.stepStartedAt == null) {
      this.stepStartedAt = t;
      this.state.stepBest = 0;
      events.push({ type: 'step', step: this.state.step });
    }
    this.state.stepBest = Math.max(this.state.stepBest, Math.round(m));
    if (t - this.stepStartedAt < RANGE_STEP_MS) return;

    const result: RangeResult = { key: step.key, label: step.label, degrees: Math.max(0, this.state.stepBest) };
    this.state.ranges.push(result);
    events.push({ type: 'range', result });
    this.state.step += 1;
    this.stepStartedAt = null;
    this.smoothed = null;
    if (this.state.step >= RANGE_STEPS.length) {
      this.state.finished = true;
      events.push({ type: 'done' });
    }
  }

  // ─── Cues ────────────────────────────────────────────────────────────────────────────

  private cue(id: CueId, t: number, events: CoachEvent[], afterRep = false) {
    const last = this.lastCueById[id] ?? -Infinity;
    if (!afterRep && t - this.lastCueAt < CUE_GAP_MS) return;
    if (t - last < SAME_CUE_GAP_MS) return;
    this.lastCueAt = t;
    this.lastCueById[id] = t;
    events.push({ type: 'cue', cue: id });
  }
}

export function summarize(coach: FormCoach, startedAt: Date, endedAt: Date): SessionSummary {
  const s = coach.state;
  const counts = new Map<CueId, number>();
  for (const r of s.reps) for (const i of r.issues) counts.set(i, (counts.get(i) ?? 0) + 1);
  const topIssues = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 3);
  return {
    exercise: coach.exercise,
    startedAt: startedAt.toISOString(),
    durationSec: Math.round((endedAt.getTime() - startedAt.getTime()) / 1000),
    reps: s.reps.length,
    goodReps: s.reps.filter((r) => r.good).length,
    holdSec: Math.round(s.holdMs / 1000),
    repsDetail: s.reps,
    ranges: s.ranges,
    topIssues,
  };
}
