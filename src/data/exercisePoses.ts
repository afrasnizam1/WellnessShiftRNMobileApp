/**
 * Original animated demo figures for stretches and exercises. Each pose is two keyframes
 * (start → end) on a 100×100 board; the player loops between them like a short video.
 * Side views face right: "n" limbs are the near side (drawn solid), "f" the far side (faded).
 */
export type Pt = [number, number];
export type PoseFrame = {
  head: Pt;
  neck: Pt;
  /** Optional mid-back point so the spine can arch or round. */
  mid?: Pt;
  ns: Pt; ne: Pt; nh: Pt; // near shoulder, elbow, hand
  fs: Pt; fe: Pt; fh: Pt; // far shoulder, elbow, hand
  np: Pt; nk: Pt; nf: Pt; // near hip, knee, foot
  fp: Pt; fk: Pt; ff: Pt; // far hip, knee, foot
};
export type PoseProp = 'chair' | 'wall' | 'mat' | 'door';
export type ExercisePose = {
  id: string;
  label: string;
  frames: [PoseFrame, PoseFrame];
  /** Seconds for one start → end → start loop. */
  period: number;
  props?: PoseProp[];
  /** Ground line y (default 92). */
  ground?: number;
};

type Partial2 = Partial<PoseFrame>;
const f = (base: PoseFrame, patch: Partial2): PoseFrame => ({ ...base, ...patch });

// ── Bases ────────────────────────────────────────────────────────────────────
const FRONT: PoseFrame = {
  head: [50, 13], neck: [50, 22],
  ns: [41, 25], ne: [38, 39], nh: [36, 52],
  fs: [59, 25], fe: [62, 39], fh: [64, 52],
  np: [45, 54], nk: [44, 73], nf: [43, 92],
  fp: [55, 54], fk: [56, 73], ff: [57, 92],
};
const SIDE: PoseFrame = {
  head: [51, 12], neck: [50, 21],
  ns: [50, 24], ne: [50, 38], nh: [52, 50],
  fs: [50, 24], fe: [49, 38], fh: [51, 50],
  np: [50, 53], nk: [51, 72], nf: [50, 92],
  fp: [50, 53], fk: [49, 72], ff: [48, 92],
};
/** Hands and knees, facing right, ground at 82. */
const QUAD: PoseFrame = {
  head: [76, 50], neck: [69, 55], mid: [52, 56],
  ns: [66, 57], ne: [67, 69], nh: [68, 82],
  fs: [66, 57], fe: [66, 69], fh: [67, 82],
  np: [36, 58], nk: [36, 82], nf: [16, 82],
  fp: [36, 58], fk: [35, 82], ff: [15, 82],
};
/** Lying on the back, head to the left, ground at 88. */
const SUPINE: PoseFrame = {
  head: [12, 82], neck: [20, 86], mid: [33, 86],
  ns: [21, 86], ne: [31, 88], nh: [41, 88],
  fs: [21, 86], fe: [31, 87], fh: [41, 87],
  np: [46, 86], nk: [66, 86], nf: [86, 87],
  fp: [46, 86], fk: [66, 85], ff: [86, 86],
};
/** Sitting cross-legged, front view. */
const SEATED: PoseFrame = {
  head: [50, 38], neck: [50, 47],
  ns: [42, 50], ne: [36, 66], nh: [31, 82],
  fs: [58, 50], fe: [64, 66], fh: [69, 82],
  np: [44, 78], nk: [29, 85], nf: [55, 89],
  fp: [56, 78], fk: [71, 85], ff: [45, 89],
};

// ── Poses ────────────────────────────────────────────────────────────────────
export const EXERCISE_POSES: Record<string, ExercisePose> = {
  neckTilt: {
    id: 'neckTilt', label: 'Ear to shoulder', period: 5,
    frames: [FRONT, f(FRONT, { head: [57, 16], neck: [51, 22] })],
  },
  shoulderRolls: {
    id: 'shoulderRolls', label: 'Shoulder rolls', period: 2.4,
    frames: [FRONT, f(FRONT, { ns: [41, 20], fs: [59, 20], ne: [38, 35], fe: [62, 35], nh: [36, 48], fh: [64, 48] })],
  },
  sideBend: {
    id: 'sideBend', label: 'Side bend', period: 5,
    frames: [
      f(FRONT, { fe: [62, 12], fh: [60, 2] }),
      f(FRONT, { neck: [45, 23], head: [40, 15], ns: [37, 28], ne: [36, 41], nh: [38, 53], fs: [54, 24], fe: [50, 10], fh: [40, 4] }),
    ],
  },
  jumpingJack: {
    id: 'jumpingJack', label: 'Jumping jacks', period: 1.2,
    frames: [
      FRONT,
      f(FRONT, { ne: [33, 14], nh: [30, 3], fe: [67, 14], fh: [70, 3], nk: [38, 73], nf: [32, 92], fk: [62, 73], ff: [68, 92] }),
    ],
  },
  warrior: {
    id: 'warrior', label: 'Warrior II', period: 5,
    frames: [
      f(FRONT, { nk: [39, 73], nf: [30, 92], fk: [61, 73], ff: [70, 92] }),
      f(FRONT, {
        head: [50, 17], neck: [50, 26], ns: [41, 29], ne: [28, 29], nh: [15, 29], fs: [59, 29], fe: [72, 29], fh: [85, 29],
        np: [45, 58], nk: [31, 72], nf: [28, 92], fp: [55, 58], fk: [66, 75], ff: [76, 92],
      }),
    ],
  },
  tricepsStretch: {
    id: 'tricepsStretch', label: 'Triceps stretch', period: 5,
    frames: [
      f(FRONT, { fe: [62, 10], fh: [60, 1] }),
      f(FRONT, { fe: [61, 7], fh: [54, 21], ne: [45, 13], nh: [57, 8] }),
    ],
  },
  balance: {
    id: 'balance', label: 'Single-leg balance', period: 4,
    frames: [
      f(FRONT, { ne: [32, 32], nh: [23, 37], fe: [68, 32], fh: [77, 37] }),
      f(FRONT, { ne: [32, 32], nh: [23, 37], fe: [68, 32], fh: [77, 37], fk: [60, 64], ff: [58, 80] }),
    ],
  },
  shoulderSqueeze: {
    id: 'shoulderSqueeze', label: 'Shoulder blade squeeze', period: 3,
    frames: [
      f(FRONT, { ne: [39, 40], nh: [41, 49], fe: [61, 40], fh: [59, 49] }),
      f(FRONT, { ns: [42, 26], fs: [58, 26], ne: [32, 37], nh: [27, 46], fe: [68, 37], fh: [73, 46] }),
    ],
  },
  seatedBreath: {
    id: 'seatedBreath', label: 'Seated breathing', period: 6,
    frames: [SEATED, f(SEATED, { head: [50, 36], neck: [50, 45], ns: [41, 48], fs: [59, 48] })],
  },
  seatedTwist: {
    id: 'seatedTwist', label: 'Seated twist', period: 6,
    frames: [
      SEATED,
      f(SEATED, { head: [44, 38], neck: [48, 47], ns: [44, 50], fs: [57, 49], fe: [46, 66], fh: [33, 82], ne: [40, 63], nh: [52, 78] }),
    ],
  },
  chestOpener: {
    id: 'chestOpener', label: 'Doorway chest opener', period: 5, props: ['door'],
    frames: [
      f(SIDE, { ne: [42, 25], nh: [42, 12], fe: [41, 25], fh: [41, 12] }),
      f(SIDE, { head: [57, 12], neck: [55, 21], ns: [54, 25], fs: [54, 25], ne: [42, 25], nh: [42, 12], fe: [41, 25], fh: [41, 12], np: [52, 53] }),
    ],
  },
  catCow: {
    id: 'catCow', label: 'Cat–cow', period: 5, ground: 82, props: ['mat'],
    frames: [
      f(QUAD, { mid: [52, 63], head: [78, 45], neck: [70, 53] }),
      f(QUAD, { mid: [52, 46], head: [75, 66], neck: [69, 59] }),
    ],
  },
  childPose: {
    id: 'childPose', label: "Child's pose", period: 6, ground: 82, props: ['mat'],
    frames: [
      QUAD,
      f(QUAD, {
        np: [22, 72], fp: [22, 72], mid: [40, 68], neck: [56, 75], head: [63, 79],
        ns: [56, 76], fs: [56, 76], ne: [70, 80], fe: [70, 79], nh: [85, 82], fh: [85, 81],
      }),
    ],
  },
  downwardDog: {
    id: 'downwardDog', label: 'Downward dog', period: 5, ground: 82, props: ['mat'],
    frames: [
      QUAD,
      f(QUAD, {
        np: [46, 32], fp: [46, 32], mid: [56, 46], neck: [64, 63], head: [69, 71],
        ns: [65, 62], fs: [65, 62], ne: [69, 72], fe: [68, 72],
        nk: [34, 57], fk: [33, 57], nf: [22, 82], ff: [21, 82],
      }),
    ],
  },
  thoracicRotation: {
    id: 'thoracicRotation', label: 'Thoracic rotation', period: 5, ground: 82, props: ['mat'],
    frames: [QUAD, f(QUAD, { ne: [66, 42], nh: [64, 28], head: [73, 47] })],
  },
  birdDog: {
    id: 'birdDog', label: 'Bird dog', period: 4, ground: 82, props: ['mat'],
    frames: [QUAD, f(QUAD, { ne: [79, 55], nh: [91, 53], fk: [22, 57], ff: [7, 56] })],
  },
  cobra: {
    id: 'cobra', label: 'Cobra', period: 5, ground: 88, props: ['mat'],
    frames: [
      {
        head: [80, 83], neck: [71, 86], mid: [58, 86],
        ns: [69, 86], ne: [62, 80], nh: [69, 88], fs: [69, 86], fe: [62, 79], fh: [69, 87],
        np: [46, 86], nk: [30, 87], nf: [13, 87], fp: [46, 86], fk: [30, 86], ff: [13, 86],
      },
      {
        head: [77, 50], neck: [71, 58], mid: [59, 75],
        ns: [69, 61], ne: [70, 74], nh: [70, 88], fs: [69, 61], fe: [69, 74], fh: [69, 87],
        np: [46, 85], nk: [30, 87], nf: [13, 87], fp: [46, 85], fk: [30, 86], ff: [13, 86],
      },
    ],
  },
  gluteBridge: {
    id: 'gluteBridge', label: 'Glute bridge', period: 3.5, ground: 88, props: ['mat'],
    frames: [
      f(SUPINE, { nk: [60, 68], nf: [68, 88], fk: [59, 68], ff: [67, 87] }),
      f(SUPINE, { np: [46, 66], fp: [46, 66], mid: [33, 76], nk: [62, 62], nf: [68, 88], fk: [61, 62], ff: [67, 87] }),
    ],
  },
  lieDown: {
    id: 'lieDown', label: 'Lying relaxation', period: 6, ground: 88, props: ['mat'],
    frames: [SUPINE, f(SUPINE, { mid: [33, 83], neck: [20, 85] })],
  },
  sideLegLift: {
    id: 'sideLegLift', label: 'Side-lying leg lift', period: 3, ground: 88, props: ['mat'],
    frames: [
      f(SUPINE, { head: [12, 74], neck: [20, 80], ns: [21, 81], fs: [21, 81], ne: [25, 88], nh: [35, 88], fe: [30, 80], fh: [40, 82], nk: [66, 86], fk: [66, 83], ff: [86, 83] }),
      f(SUPINE, { head: [12, 74], neck: [20, 80], ns: [21, 81], fs: [21, 81], ne: [25, 88], nh: [35, 88], fe: [30, 80], fh: [40, 82], nk: [66, 86], fk: [65, 74], ff: [84, 64] }),
    ],
  },
  plank: {
    id: 'plank', label: 'Plank', period: 3, ground: 82, props: ['mat'],
    frames: [
      {
        head: [79, 57], neck: [70, 60], mid: [55, 64],
        ns: [67, 62], ne: [67, 82], nh: [79, 82], fs: [67, 62], fe: [66, 82], fh: [78, 81],
        np: [42, 66], nk: [28, 73], nf: [12, 82], fp: [42, 66], fk: [27, 73], ff: [11, 82],
      },
      {
        head: [79, 58], neck: [70, 61], mid: [55, 65],
        ns: [67, 63], ne: [67, 82], nh: [79, 82], fs: [67, 63], fe: [66, 82], fh: [78, 81],
        np: [42, 67], nk: [28, 74], nf: [12, 82], fp: [42, 67], fk: [27, 74], ff: [11, 82],
      },
    ],
  },
  pushUp: {
    id: 'pushUp', label: 'Push-up', period: 2.2, ground: 82, props: ['mat'],
    frames: [
      {
        head: [80, 54], neck: [71, 58], mid: [56, 62],
        ns: [68, 60], ne: [70, 71], nh: [72, 82], fs: [68, 60], fe: [69, 71], fh: [71, 81],
        np: [42, 66], nk: [28, 74], nf: [12, 82], fp: [42, 66], fk: [27, 74], ff: [11, 82],
      },
      {
        head: [80, 69], neck: [71, 72], mid: [56, 74],
        ns: [68, 74], ne: [61, 77], nh: [72, 82], fs: [68, 74], fe: [60, 77], fh: [71, 81],
        np: [42, 76], nk: [28, 79], nf: [12, 82], fp: [42, 76], fk: [27, 79], ff: [11, 82],
      },
    ],
  },
  squat: {
    id: 'squat', label: 'Squat', period: 3,
    frames: [
      f(SIDE, { ne: [58, 30], nh: [68, 30], fe: [57, 30], fh: [67, 30] }),
      {
        head: [57, 30], neck: [53, 38],
        ns: [52, 41], ne: [63, 43], nh: [74, 43], fs: [52, 41], fe: [62, 43], fh: [73, 43],
        np: [36, 66], nk: [57, 71], nf: [50, 92], fp: [36, 66], fk: [56, 71], ff: [49, 92],
      },
    ],
  },
  lunge: {
    id: 'lunge', label: 'Lunge', period: 3.2,
    frames: [
      f(SIDE, { ne: [44, 40], nh: [49, 52], fe: [44, 40], fh: [49, 52] }),
      {
        head: [48, 26], neck: [48, 35],
        ns: [48, 38], ne: [42, 50], nh: [47, 62], fs: [48, 38], fe: [42, 50], fh: [47, 62],
        np: [47, 65], nk: [64, 74], nf: [64, 92], fp: [47, 65], fk: [37, 86], ff: [22, 90],
      },
    ],
  },
  hipFlexor: {
    id: 'hipFlexor', label: 'Hip flexor stretch', period: 5, props: ['mat'],
    frames: [
      {
        head: [48, 31], neck: [48, 40],
        ns: [48, 43], ne: [47, 56], nh: [49, 67], fs: [48, 43], fe: [47, 56], fh: [49, 67],
        np: [48, 70], nk: [66, 72], nf: [66, 92], fp: [48, 70], fk: [36, 91], ff: [20, 92],
      },
      {
        head: [54, 18], neck: [53, 38],
        ns: [53, 41], ne: [54, 26], nh: [56, 13], fs: [53, 41], fe: [53, 26], fh: [55, 13],
        np: [54, 72], nk: [70, 72], nf: [69, 92], fp: [54, 72], fk: [36, 91], ff: [20, 92],
      },
    ],
  },
  calfStretch: {
    id: 'calfStretch', label: 'Calf stretch', period: 5, props: ['wall'],
    frames: [
      {
        head: [64, 25], neck: [60, 32],
        ns: [59, 35], ne: [70, 37], nh: [80, 36], fs: [59, 35], fe: [70, 38], fh: [80, 38],
        np: [50, 60], nk: [63, 76], nf: [65, 92], fp: [50, 60], fk: [39, 76], ff: [28, 92],
      },
      {
        head: [68, 27], neck: [63, 34],
        ns: [62, 37], ne: [72, 40], nh: [80, 36], fs: [62, 37], fe: [72, 41], fh: [80, 38],
        np: [54, 62], nk: [67, 75], nf: [65, 92], fp: [54, 62], fk: [41, 77], ff: [28, 92],
      },
    ],
  },
  quadStretch: {
    id: 'quadStretch', label: 'Quad stretch', period: 5,
    frames: [
      f(SIDE, { ne: [60, 34], nh: [70, 32] }),
      f(SIDE, { ne: [60, 34], nh: [70, 32], fe: [44, 44], fh: [41, 57], fk: [48, 73], ff: [40, 57] }),
    ],
  },
  hamstring: {
    id: 'hamstring', label: 'Hamstring stretch', period: 5,
    frames: [
      SIDE,
      {
        head: [68, 70], neck: [64, 62], mid: [55, 55],
        ns: [62, 62], ne: [60, 72], nh: [58, 82], fs: [62, 62], fe: [59, 72], fh: [57, 82],
        np: [46, 52], nk: [48, 72], nf: [50, 92], fp: [46, 52], fk: [47, 72], ff: [48, 92],
      },
    ],
  },
  calfRaise: {
    id: 'calfRaise', label: 'Calf raises', period: 2,
    frames: [
      SIDE,
      f(SIDE, { head: [51, 8], neck: [50, 17], ns: [50, 20], fs: [50, 20], ne: [50, 34], fe: [49, 34], nh: [52, 46], fh: [51, 46], np: [50, 49], fp: [50, 49], nk: [51, 69], fk: [49, 69], nf: [52, 89], ff: [50, 89] }),
    ],
  },
  sitToStand: {
    id: 'sitToStand', label: 'Sit to stand', period: 3.6, props: ['chair'],
    frames: [
      {
        head: [46, 34], neck: [44, 43],
        ns: [44, 46], ne: [52, 52], nh: [60, 48], fs: [44, 46], fe: [52, 53], fh: [60, 49],
        np: [38, 66], nk: [56, 66], nf: [57, 92], fp: [38, 66], fk: [55, 66], ff: [56, 92],
      },
      f(SIDE, {
        head: [53, 12], neck: [52, 21], ns: [52, 24], fs: [52, 24], ne: [58, 32], nh: [62, 28], fe: [58, 33], fh: [62, 29],
        np: [52, 53], fp: [52, 53], nk: [56, 72], fk: [55, 72], nf: [57, 92], ff: [56, 92],
      }),
    ],
  },
};

/** Poses drawn facing the viewer: both sides solid, with a pelvis. */
export const FRONT_POSES = new Set([
  'neckTilt', 'shoulderRolls', 'sideBend', 'jumpingJack', 'warrior', 'tricepsStretch',
  'balance', 'shoulderSqueeze', 'seatedBreath', 'seatedTwist',
]);

/** Keyword → pose. Earlier rules win, so put specific phrases first. */
const RULES: [RegExp, string][] = [
  [/cat.?cow|cat and cow/, 'catCow'],
  [/child'?s pose|child pose/, 'childPose'],
  [/downward|down dog|sun salutation/, 'downwardDog'],
  [/cobra|press.?up stretch|prone/, 'cobra'],
  [/bridge/, 'gluteBridge'],
  [/plank|mountain climber/, 'plank'],
  [/burpee/, 'pushUp'],
  [/push.?up|press.?up/, 'pushUp'],
  [/sit.?to.?stand|chair stand|chair squat|supported squat/, 'sitToStand'],
  [/squat/, 'squat'],
  [/hip flexor|kneeling lunge/, 'hipFlexor'],
  [/lunge/, 'lunge'],
  [/calf raise|heel raise|tiptoe/, 'calfRaise'],
  [/calf|achilles|calves/, 'calfStretch'],
  [/quad/, 'quadStretch'],
  [/hamstring|forward fold|toe touch/, 'hamstring'],
  [/bird.?dog/, 'birdDog'],
  [/side.?lying|leg lift|clam/, 'sideLegLift'],
  [/thoracic|thread the needle/, 'thoracicRotation'],
  [/twist/, 'seatedTwist'],
  [/side bend|lateral|side stretch/, 'sideBend'],
  [/jumping jack|star jump/, 'jumpingJack'],
  [/high knee|marching|march on the spot/, 'balance'],
  [/warrior|triangle/, 'warrior'],
  [/tricep|overhead arm/, 'tricepsStretch'],
  [/balance|single.?leg|heel.?to.?toe|proprioception/, 'balance'],
  [/shoulder blade|squeeze|retraction|row\b/, 'shoulderSqueeze'],
  [/shoulder roll|shrug/, 'shoulderRolls'],
  [/doorway|chest opener|chest stretch|pec/, 'chestOpener'],
  [/ear to shoulder|neck|chin|skull/, 'neckTilt'],
  [/savasana|body scan|lie down|lying|progressive|pmr/, 'lieDown'],
  [/breath|breathing|meditat|sigh|4-7-8|box breathing/, 'seatedBreath'],
  [/shoulder/, 'shoulderRolls'],
];

/** The demo pose that best fits a step / exercise, or null if none applies. */
export function poseFor(...texts: (string | undefined | null)[]): ExercisePose | null {
  // Title first: it names the move; the description only breaks ties.
  for (const t of texts) {
    const s = (t ?? '').toLowerCase();
    if (!s) continue;
    for (const [re, id] of RULES) if (re.test(s)) return EXERCISE_POSES[id];
  }
  return null;
}

/** A YouTube search for a real-person demo of the move. */
export function videoSearchUrl(name: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercise how to`)}`;
}

/** Action words that show a card is telling you to do a move (not just explaining one). */
const DO_IT = /\bstretch|exercise|\bhold\b|\brepeat|\breps?\b|\d+\s?(s|sec|seconds)\b|breathe in|roll your|squeeze|lift your|raise your|tilt your|try\b/;

/** Demo pose for a learning-guide card, only when the card is an instruction to move. */
export function demoPoseForCard(title?: string, body?: string): ExercisePose | null {
  const text = `${title ?? ''} ${body ?? ''}`.toLowerCase();
  if (!DO_IT.test(text)) return null;
  // The title must name the move, or say the card is a set of stretches / exercises;
  // a passing mention in the body ("makes stretching work better") is not enough.
  const byTitle = poseFor(title);
  if (byTitle) return byTitle;
  if (/stretch|exercise|reset|routine|mobility|moves?\b|workout/.test((title ?? '').toLowerCase())) return poseFor(body);
  return null;
}
