import type { CueId, ExerciseId, RangeKey } from './types';

export type ExerciseInfo = {
  id: ExerciseId;
  name: string;
  subtitle: string;
  icon: string;
  /** Which way the person should face the phone. */
  view: 'side' | 'front';
  setup: string[];
  /** What is counted. */
  unit: 'reps' | 'seconds' | 'degrees';
};

export const EXERCISES: ExerciseInfo[] = [
  {
    id: 'squat',
    name: 'Squat',
    subtitle: 'Depth, chest position and tempo',
    icon: 'body-outline',
    view: 'side',
    unit: 'reps',
    setup: [
      'Prop your phone up at hip height, 2–3 metres away.',
      'Stand side-on so the camera sees you from the side.',
      'Make sure your whole body, head to feet, is in the frame.',
    ],
  },
  {
    id: 'pushup',
    name: 'Push-up',
    subtitle: 'Full range and a straight body line',
    icon: 'barbell-outline',
    view: 'side',
    unit: 'reps',
    setup: [
      'Put your phone on the floor, 2 metres away, side-on to you.',
      'Your head, hips and feet all need to be in the frame.',
      'Knees on the floor is fine. Keep a straight line from knees or feet to shoulders.',
    ],
  },
  {
    id: 'plank',
    name: 'Plank',
    subtitle: 'The timer only runs while your body is straight',
    icon: 'remove-outline',
    view: 'side',
    unit: 'seconds',
    setup: [
      'Put your phone on the floor, 2 metres away, side-on to you.',
      'Elbows under your shoulders, body in one straight line.',
      'The timer pauses if your hips sag or lift.',
    ],
  },
  {
    id: 'armRaise',
    name: 'Arm raise',
    subtitle: 'Shoulder mobility: both arms up overhead',
    icon: 'hand-right-outline',
    view: 'front',
    unit: 'reps',
    setup: [
      'Stand facing the phone, 2 metres away, upper body in frame.',
      'Keep your elbows straight and raise both arms out and up as high as is comfortable.',
      'Stop if anything hurts.',
    ],
  },
  {
    id: 'rangeCheck',
    name: 'Shoulder & neck range',
    subtitle: 'Measure how far you can move, in degrees',
    icon: 'speedometer-outline',
    view: 'front',
    unit: 'degrees',
    setup: [
      'Stand facing the phone, 2 metres away, upper body in frame.',
      'Follow the four steps. Move slowly and only as far as is comfortable.',
      'Do it every week or two to see your range improve.',
    ],
  },
];

export const EXERCISE_BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e])) as Record<ExerciseId, ExerciseInfo>;

export const CUE_TEXT: Record<CueId, { short: string; spoken: string }> = {
  deeper: { short: 'Go a little deeper', spoken: 'Go a little deeper' },
  chestUp: { short: 'Chest up', spoken: 'Chest up, keep your back straighter' },
  lower: { short: 'Go lower', spoken: 'Go lower' },
  halfRep: { short: 'Half rep, not counted', spoken: 'Go lower. That one didn’t count' },
  hipsUp: { short: 'Lift your hips', spoken: 'Lift your hips, keep a straight line' },
  hipsDown: { short: 'Lower your hips', spoken: 'Lower your hips into a straight line' },
  elbowsStraight: { short: 'Keep elbows straight', spoken: 'Keep your elbows straight' },
  evenArms: { short: 'Raise both arms evenly', spoken: 'Raise both arms evenly' },
  higher: { short: 'Reach a little higher', spoken: 'Reach a little higher if it’s comfortable' },
  inFrame: { short: 'Step back so your whole body is in view', spoken: 'Step back so I can see all of you' },
  slowDown: { short: 'Slow down', spoken: 'Slow down, control the movement' },
};

export const RANGE_STEPS: { key: RangeKey; label: string; instruction: string; normal: number }[] = [
  { key: 'leftShoulder', label: 'Left shoulder', instruction: 'Raise your LEFT arm out to the side and up as high as is comfortable', normal: 170 },
  { key: 'rightShoulder', label: 'Right shoulder', instruction: 'Now your RIGHT arm, out to the side and up', normal: 170 },
  { key: 'neckLeft', label: 'Neck, tilt left', instruction: 'Tilt your head, LEFT ear towards your left shoulder', normal: 40 },
  { key: 'neckRight', label: 'Neck, tilt right', instruction: 'Now tilt your head, RIGHT ear towards your right shoulder', normal: 40 },
];

export const RANGE_STEP_MS = 7000;
