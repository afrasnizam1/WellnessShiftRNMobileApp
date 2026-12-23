// src/services/scoreEngine.ts
//
// The single place that changes the wellness score in response to something
// the user did in the app. Screens call `recordWellnessAction`; the rules for
// how many points each action is worth live in ./scoreRules.ts.
//
// Firestore layout (rules in firestore.rules):
//   users/{uid}                     field `scoreEngine`: baseline, lastActive, lastDecayDate
//   users/{uid}/scoreLedger/{date}  one doc per day: actions awarded + points gained per category

import firestore from '@react-native-firebase/firestore';
import type { WellnessCategoryKey, WellnessScore } from '../types';
import { wellnessService } from './firebase';
import { ensureAuthReadyForUid, isFirebaseReady } from './firebaseReady';
import {
  SCORE_RULES,
  type ScoreActionSource,
  clampScore,
  computeAward,
  computeDecay,
  dateKey,
  overallFromCategories,
  roundScore,
} from './scoreRules';
import { lastDateKeys, summariseWeek, type LedgerDay, type WeekSummary } from '../utils/weekSummary';

export type WellnessAction = {
  source: ScoreActionSource;
  /** Stable id within its source, e.g. a module id or a daily task id. */
  sourceId: string;
  category: WellnessCategoryKey;
  /** Overrides the default points for this source (daily tasks use their scoreBoost). */
  basePoints?: number;
  /** Other areas this action also helps; they get SCORE_RULES.secondaryFactor of the points. */
  alsoCategories?: WellnessCategoryKey[];
};

export type CategoryGain = { category: WellnessCategoryKey; points: number };

export type AwardStatus =
  | 'awarded'        // points added (possibly fewer because of the daily limit)
  | 'capped'         // counted, but earned nothing: today's limit already reached
  | 'already'        // this exact action already counted today
  | 'no-score'       // user has no wellness score yet (quiz not done)
  | 'unavailable';   // Firebase not configured / failed

export type ScoreAward = {
  status: AwardStatus;
  actionKey: string;
  category: WellnessCategoryKey;
  /** Points added to the main category. */
  points: number;
  /** Points added to secondary categories (only those that gained something). */
  extra: CategoryGain[];
  score: WellnessScore | null;
};

type LedgerDoc = {
  date: string;
  actions?: Record<string, {
    source: ScoreActionSource;
    sourceId: string;
    category: WellnessCategoryKey;
    points: number;
    extra?: CategoryGain[];
    at: string;
  }>;
  gained?: Partial<Record<WellnessCategoryKey, number>>;
};

type EngineMeta = {
  baseline?: Partial<Record<WellnessCategoryKey, number>>;
  lastActive?: Partial<Record<WellnessCategoryKey, string>>;
  lastDecayDate?: string | null;
};

export function actionKeyFor(action: Pick<WellnessAction, 'source' | 'sourceId'>): string {
  // Firestore map keys can't contain dots or slashes.
  return `${action.source}:${action.sourceId}`.replace(/[./]/g, '_');
}

function userRef(uid: string) {
  return firestore().collection('users').doc(uid);
}

function ledgerRef(uid: string, day: string) {
  return userRef(uid).collection('scoreLedger').doc(day);
}

async function readMeta(uid: string): Promise<EngineMeta> {
  const snap = await userRef(uid).get();
  return ((snap.data() as { scoreEngine?: EngineMeta } | undefined)?.scoreEngine) ?? {};
}

// Score writes read-modify-write the latest score, so run them one at a time
// to stop two quick completions from overwriting each other.
let queue: Promise<unknown> = Promise.resolve();
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

/** Stops the same action firing twice from one screen while the first write is in flight. */
const inFlight = new Set<string>();

export const scoreEngine = {
  /**
   * Award points for something the user did. Safe to call more than once:
   * each action counts at most once per day.
   */
  recordWellnessAction(uid: string, action: WellnessAction): Promise<ScoreAward> {
    const actionKey = actionKeyFor(action);
    const base: Omit<ScoreAward, 'status'> = {
      actionKey,
      category: action.category,
      points: 0,
      extra: [],
      score: null,
    };
    if (!isFirebaseReady()) return Promise.resolve({ ...base, status: 'unavailable' });

    const day = dateKey();
    const flightKey = `${uid}|${day}|${actionKey}`;
    if (inFlight.has(flightKey)) return Promise.resolve({ ...base, status: 'already' });
    inFlight.add(flightKey);

    return serialize(async (): Promise<ScoreAward> => {
      try {
        await ensureAuthReadyForUid(uid);
        const latest = await wellnessService.getLatestScore(uid);
        if (!latest) return { ...base, status: 'no-score' };

        const ref = ledgerRef(uid, day);
        const snap = await ref.get();
        const ledger: LedgerDoc = (snap.data() as LedgerDoc | undefined) ?? { date: day };
        if (ledger.actions?.[actionKey]) {
          return { ...base, status: 'already', score: latest };
        }

        const basePoints =
          action.basePoints ??
          (action.source === 'task' ? SCORE_RULES.points.taskDefault : SCORE_RULES.points[action.source]);

        const categories = { ...latest.categories };
        const gained: Partial<Record<WellnessCategoryKey, number>> = {};
        const lastActive: Partial<Record<WellnessCategoryKey, string>> = {};
        let anyCapped = false;

        const applyTo = (category: WellnessCategoryKey, pts: number): number => {
          const current = categories[category] ?? latest.overall;
          const already = ledger.gained?.[category] ?? 0;
          const { points, capped } = computeAward(pts, current, already);
          anyCapped = anyCapped || capped;
          gained[category] = roundScore(already + points);
          lastActive[category] = day;
          if (points > 0) categories[category] = roundScore(clampScore(current + points));
          return points;
        };

        const points = applyTo(action.category, basePoints);
        const extra: CategoryGain[] = [];
        (action.alsoCategories ?? [])
          .filter((c) => c !== action.category)
          .forEach((category) => {
            const p = applyTo(category, basePoints * SCORE_RULES.secondaryFactor);
            if (p > 0) extra.push({ category, points: p });
          });

        // Record the action even when it earns 0, so it isn't retried all day.
        await ref.set(
          {
            date: day,
            actions: {
              [actionKey]: {
                source: action.source,
                sourceId: action.sourceId,
                category: action.category,
                points,
                extra,
                at: new Date().toISOString(),
              },
            },
            gained,
          },
          { merge: true },
        );

        await userRef(uid).set({ scoreEngine: { lastActive } }, { merge: true });

        const total = points + extra.reduce((sum, e) => sum + e.points, 0);
        if (total <= 0) {
          return { ...base, status: anyCapped ? 'capped' : 'already', score: latest };
        }

        const updated: WellnessScore = {
          ...latest,
          categories,
          overall: overallFromCategories(categories),
          date: new Date().toISOString(),
        };
        await wellnessService.saveScore(uid, updated);
        return {
          ...base,
          status: 'awarded',
          points,
          extra,
          score: updated,
        };
      } catch (error) {
        console.warn('[scoreEngine] recordWellnessAction failed:', error);
        return { ...base, status: 'unavailable' };
      } finally {
        inFlight.delete(flightKey);
      }
    });
  },

  /** The last 7 days of ledger docs, summarised for the weekly summary card. */
  async getWeekSummary(uid: string): Promise<WeekSummary | null> {
    if (!isFirebaseReady()) return null;
    try {
      await ensureAuthReadyForUid(uid);
      const dates = lastDateKeys(7);
      const snaps = await Promise.all(dates.map((d) => ledgerRef(uid, d).get().catch(() => null)));
      return summariseWeek(dates, snaps.map((snap) => (snap?.data() as LedgerDay | undefined) ?? null));
    } catch (error) {
      console.warn('[scoreEngine] getWeekSummary failed:', error);
      return null;
    }
  },

  /** Action keys already counted today, e.g. to tick off recommended modules. */
  async getTodaysActionKeys(uid: string): Promise<string[]> {
    if (!isFirebaseReady()) return [];
    try {
      const snap = await ledgerRef(uid, dateKey()).get();
      return Object.keys((snap.data() as LedgerDoc | undefined)?.actions ?? {});
    } catch {
      return [];
    }
  },

  /**
   * Remember the quiz result as the floor that decay drifts back to.
   * Call whenever the user (re)takes the quiz.
   */
  async setBaseline(uid: string, score: WellnessScore): Promise<void> {
    if (!isFirebaseReady()) return;
    try {
      await userRef(uid).set(
        { scoreEngine: { baseline: score.categories, lastDecayDate: dateKey() } },
        { merge: true },
      );
    } catch (error) {
      console.warn('[scoreEngine] setBaseline failed:', error);
    }
  },

  /**
   * Gently pull neglected categories back towards the quiz baseline.
   * Runs at most once a day; call it when the app opens.
   */
  runDailyDecay(uid: string): Promise<WellnessScore | null> {
    if (!isFirebaseReady()) return Promise.resolve(null);
    return serialize(async () => {
      try {
        const today = dateKey();
        const meta = await readMeta(uid);
        if (meta.lastDecayDate === today) return null;

        const latest = await wellnessService.getLatestScore(uid);
        if (!latest) return null;

        // Users from before the engine existed: start their baseline from today.
        if (!meta.baseline) {
          await scoreEngine.setBaseline(uid, latest);
          return null;
        }

        const { categories, changed } = computeDecay({
          categories: latest.categories,
          baseline: meta.baseline,
          lastActive: meta.lastActive ?? {},
          lastDecayDate: meta.lastDecayDate ?? null,
          today,
        });

        await userRef(uid).set({ scoreEngine: { lastDecayDate: today } }, { merge: true });
        if (!changed) return null;

        const updated: WellnessScore = {
          ...latest,
          categories,
          overall: overallFromCategories(categories),
          date: new Date().toISOString(),
        };
        await wellnessService.saveScore(uid, updated);
        return updated;
      } catch (error) {
        console.warn('[scoreEngine] runDailyDecay failed:', error);
        return null;
      }
    });
  },
};
