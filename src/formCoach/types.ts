export type JointName =
  | 'nose' | 'leftEye' | 'rightEye' | 'leftEar' | 'rightEar' | 'neck'
  | 'leftShoulder' | 'rightShoulder' | 'leftElbow' | 'rightElbow' | 'leftWrist' | 'rightWrist'
  | 'root' | 'leftHip' | 'rightHip' | 'leftKnee' | 'rightKnee' | 'leftAnkle' | 'rightAnkle';

/** x, y in screen points (y grows downwards); c = confidence 0–1. */
export type Joint = { x: number; y: number; c: number };
export type Pose = { joints: Partial<Record<JointName, Joint>>; t: number };

export type ExerciseId = 'squat' | 'pushup' | 'plank' | 'armRaise' | 'rangeCheck';

export type CueId =
  | 'deeper' | 'chestUp' | 'lower' | 'halfRep' | 'hipsUp' | 'hipsDown'
  | 'elbowsStraight' | 'evenArms' | 'higher' | 'inFrame' | 'slowDown';

export type RepResult = {
  index: number;
  good: boolean;
  issues: CueId[];
  /** Exercise-specific depth/height: knee or elbow angle at the bottom, arm angle at the top. */
  peak: number;
  durationMs: number;
};

export type RangeResult = { key: RangeKey; label: string; degrees: number };
export type RangeKey = 'leftShoulder' | 'rightShoulder' | 'neckLeft' | 'neckRight';

export type CoachEvent =
  | { type: 'rep'; rep: RepResult }
  | { type: 'cue'; cue: CueId }
  | { type: 'step'; step: number }
  | { type: 'range'; result: RangeResult }
  | { type: 'done' };

export type CoachState = {
  reps: RepResult[];
  /** Plank: seconds held in good position. */
  holdMs: number;
  /** True while the body is in good position (plank) or a rep is in progress. */
  inPosition: boolean;
  /** Live metric for the gauge (angle in degrees), null when the body isn't visible. */
  metric: number | null;
  visible: boolean;
  /** Range check progress. */
  step: number;
  stepBest: number;
  ranges: RangeResult[];
  finished: boolean;
};

export type SessionSummary = {
  exercise: ExerciseId;
  startedAt: string;
  durationSec: number;
  reps: number;
  goodReps: number;
  holdSec: number;
  repsDetail: RepResult[];
  ranges: RangeResult[];
  topIssues: CueId[];
};
