import { FormCoach, summarize } from './coach';
import { angle } from './geometry';
import { RANGE_STEP_MS } from './exercises';
import type { CoachEvent, Joint, Pose } from './types';

const J = (x: number, y: number): Joint => ({ x, y, c: 0.9 });
const rad = (d: number) => (d * Math.PI) / 180;

/** Side-on squat stick figure with a given knee angle and torso lean (degrees from vertical). */
function squatPose(t: number, knee: number, lean = 20): Pose {
  const ankle = J(200, 600);
  const kneeJ = J(200, 450);
  const hip = J(kneeJ.x + 150 * Math.sin(rad(knee)), kneeJ.y + 150 * Math.cos(rad(knee)));
  const sh = J(hip.x - 200 * Math.sin(rad(lean)), hip.y - 200 * Math.cos(rad(lean)));
  return { t, joints: { leftAnkle: ankle, leftKnee: kneeJ, leftHip: hip, leftShoulder: sh } };
}

/** Side-on push-up: elbow angle, and hips sagging (+) or piking (−) in px. */
function pushupPose(t: number, elbow: number, sag = 0): Pose {
  const sh = J(100, 400);
  const ankle = J(500, 400);
  const hip = J(300, 400 + sag);
  const el = J(100, 470);
  // wrist: rotate (elbow→shoulder) by `elbow` degrees around the elbow
  const ux = 0, uy = -1;
  const a = rad(elbow);
  const wr = J(el.x + 70 * (ux * Math.cos(a) - uy * Math.sin(a)), el.y + 70 * (ux * Math.sin(a) + uy * Math.cos(a)));
  return { t, joints: { leftShoulder: sh, leftElbow: el, leftWrist: wr, leftHip: hip, leftAnkle: ankle } };
}

/** Facing the camera, both arms raised to `left`/`right` degrees from the body. */
function armPose(t: number, left: number, right = left, elbowBend = 0): Pose {
  const ls = J(250, 300), rs = J(150, 300);
  const arm = (s: Joint, deg: number, sign: number) => {
    const dir = { x: sign * Math.sin(rad(deg)), y: Math.cos(rad(deg)) };
    const el = J(s.x + 60 * dir.x, s.y + 60 * dir.y);
    const d2 = { x: sign * Math.sin(rad(deg + elbowBend)), y: Math.cos(rad(deg + elbowBend)) };
    return { el, wr: J(el.x + 60 * d2.x, el.y + 60 * d2.y) };
  };
  const l = arm(ls, left, 1), r = arm(rs, right, -1);
  return {
    t,
    joints: {
      leftShoulder: ls, rightShoulder: rs, leftHip: J(240, 450), rightHip: J(160, 450),
      leftElbow: l.el, leftWrist: l.wr, rightElbow: r.el, rightWrist: r.wr,
      leftEar: J(215, 220), rightEar: J(185, 220),
    },
  };
}

function run(coach: FormCoach, frames: Pose[]): CoachEvent[] {
  return frames.flatMap((p) => coach.update(p));
}

/** Smooth movement from a to b to a over `ms`, sampled at 15 fps. */
function cycle(start: number, a: number, b: number, ms: number, make: (t: number, v: number) => Pose): Pose[] {
  const out: Pose[] = [];
  const n = Math.round(ms / 66);
  for (let i = 0; i <= n; i++) {
    const phase = i / n;
    const v = a + (b - a) * Math.sin(Math.PI * phase);
    out.push(make(start + i * 66, v));
  }
  return out;
}

describe('geometry', () => {
  it('measures angles', () => {
    expect(Math.round(angle(J(0, 0), J(1, 0), J(1, 1)))).toBe(90);
    expect(Math.round(angle(J(0, 0), J(1, 0), J(2, 0)))).toBe(180);
  });
  it('builds squat poses with the requested knee angle', () => {
    const p = squatPose(0, 95);
    expect(Math.round(angle(p.joints.leftHip!, p.joints.leftKnee!, p.joints.leftAnkle!))).toBe(95);
  });
});

describe('squat', () => {
  it('counts deep reps as good', () => {
    const c = new FormCoach('squat');
    let t = 0;
    const frames: Pose[] = [];
    for (let i = 0; i < 3; i++) {
      frames.push(...cycle(t, 175, 85, 2000, (tt, v) => squatPose(tt, v)));
      t += 2100;
    }
    run(c, frames);
    expect(c.state.reps).toHaveLength(3);
    expect(c.state.reps.every((r) => r.good)).toBe(true);
  });

  it('flags shallow reps and forward lean', () => {
    const c = new FormCoach('squat');
    const ev = run(c, cycle(0, 175, 115, 2000, (t, v) => squatPose(t, v, 60)));
    expect(c.state.reps).toHaveLength(1);
    expect(c.state.reps[0].issues).toEqual(expect.arrayContaining(['deeper', 'chestUp']));
    expect(ev.some((e) => e.type === 'cue')).toBe(true);
  });

  it('ignores small bobs', () => {
    const c = new FormCoach('squat');
    run(c, cycle(0, 175, 140, 1500, (t, v) => squatPose(t, v)));
    expect(c.state.reps).toHaveLength(0);
  });

  it('flags reps that are too fast', () => {
    const c = new FormCoach('squat');
    const stand = Array.from({ length: 6 }, (_, i) => squatPose(760 + i * 66, 175));
    run(c, [...cycle(0, 175, 85, 700, (t, v) => squatPose(t, v)), ...stand]);
    expect(c.state.reps[0]?.issues).toContain('slowDown');
  });
});

describe('push-up', () => {
  it('counts full reps and does not count half reps', () => {
    const c = new FormCoach('pushup');
    run(c, [
      ...cycle(0, 170, 80, 1800, (t, v) => pushupPose(t, v)),
      ...cycle(2000, 170, 115, 1800, (t, v) => pushupPose(t, v)),
    ]);
    expect(c.state.reps).toHaveLength(1);
    expect(c.state.reps[0].good).toBe(true);
  });

  it('spots sagging hips', () => {
    const c = new FormCoach('pushup');
    run(c, cycle(0, 170, 80, 1800, (t, v) => pushupPose(t, v, 60)));
    expect(c.state.reps[0].issues).toContain('hipsUp');
  });
});

describe('plank', () => {
  it('only counts time with a straight body', () => {
    const c = new FormCoach('plank');
    const straight = Array.from({ length: 31 }, (_, i) => pushupPose(i * 100, 90, 0));
    run(c, straight);
    const held = c.state.holdMs;
    expect(held).toBeGreaterThan(2500);
    const sag = Array.from({ length: 31 }, (_, i) => pushupPose(3100 + i * 100, 90, 80));
    const ev = run(c, sag);
    expect(c.state.holdMs).toBeLessThan(held + 400);
    expect(ev).toContainEqual({ type: 'cue', cue: 'hipsUp' });
  });
});

describe('arm raise', () => {
  it('counts overhead raises and flags uneven arms', () => {
    const c = new FormCoach('armRaise');
    run(c, cycle(0, 15, 165, 2500, (t, v) => armPose(t, v)));
    run(c, cycle(2600, 15, 165, 2500, (t, v) => armPose(t, v, v * 0.7)));
    expect(c.state.reps).toHaveLength(2);
    expect(c.state.reps[0].good).toBe(true);
    expect(c.state.reps[1].issues).toContain('evenArms');
  });
});

describe('range check', () => {
  it('records the best angle for each step', () => {
    const c = new FormCoach('rangeCheck');
    let t = 0;
    const frames: Pose[] = [];
    // left shoulder to 140°, right to 160° (measured from the hip, which sits slightly inside the shoulder)
    for (const [l, r] of [[140, 20], [20, 160]]) {
      for (let i = 0; i * 100 <= RANGE_STEP_MS + 200; i++) frames.push(armPose(t + i * 100, l, r));
      t += RANGE_STEP_MS + 300;
    }
    // neck: tilt left 30° then right 25°
    const neck = (tt: number, deg: number) => {
      const p = armPose(tt, 15);
      const cx = 200, cy = 220, r = 15;
      p.joints.leftEar = J(cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg)));
      p.joints.rightEar = J(cx - r * Math.cos(rad(deg)), cy - r * Math.sin(rad(deg)));
      return p;
    };
    for (const d of [30, -25]) {
      for (let i = 0; i * 100 <= RANGE_STEP_MS + 200; i++) frames.push(neck(t + i * 100, d));
      t += RANGE_STEP_MS + 300;
    }
    const ev = run(c, frames);
    expect(c.state.finished).toBe(true);
    const got = Object.fromEntries(c.state.ranges.map((r) => [r.key, r.degrees]));
    expect(got.leftShoulder).toBeGreaterThanOrEqual(137);
    expect(got.leftShoulder).toBeLessThanOrEqual(147);
    expect(got.rightShoulder).toBeGreaterThanOrEqual(158);
    expect(got.neckLeft).toBeGreaterThanOrEqual(28);
    expect(got.neckRight).toBeGreaterThanOrEqual(23);
    expect(ev.at(-1)).toEqual({ type: 'done' });
  });
});

describe('visibility', () => {
  it('asks the person to step back when the body is not visible', () => {
    const c = new FormCoach('squat');
    const ev = run(c, Array.from({ length: 30 }, (_, i) => ({ t: i * 100, joints: {} })));
    expect(ev).toContainEqual({ type: 'cue', cue: 'inFrame' });
  });
});

describe('summary', () => {
  it('summarises a session', () => {
    const c = new FormCoach('squat');
    run(c, cycle(0, 175, 115, 2000, (t, v) => squatPose(t, v)));
    const s = summarize(c, new Date(0), new Date(30000));
    expect(s.reps).toBe(1);
    expect(s.goodReps).toBe(0);
    expect(s.topIssues[0]).toBe('deeper');
    expect(s.durationSec).toBe(30);
  });
});
