// src/services/healthkit.ts
// Unified health data access — Apple HealthKit (iOS) + Health Connect (Android)

import { NativeModules, Platform } from 'react-native';
import AppleHealthKitJs, {
  HealthInputOptions,
  HealthKitPermissions,
} from 'react-native-health';
import type { ActivitySnapshot, DailyActivityPoint } from '../types';
import {
  buildEmptyHistory,
  dateKey,
  lastNDays,
} from '../utils/activityHistoryHelpers';
import { healthConnectService } from './healthConnect';
import { healthKitStorage } from './healthKitStorage';

/**
 * react-native-health copies NativeModules.AppleHealthKit with Object.assign when it is
 * first imported. Under the New Architecture (RN 0.8x, bridgeless) legacy module methods
 * are resolved lazily, so that copy is empty and every call looks "unavailable" — even on
 * a real iPhone. Read methods from the native module at call time instead; keep the
 * library's JS Constants.
 */
const AppleHealthKit = new Proxy(AppleHealthKitJs, {
  get(target, prop) {
    if (prop === 'Constants') return target.Constants;
    const native = (NativeModules as Record<string, any>).AppleHealthKit;
    const value = native?.[prop as string];
    if (value !== undefined) return value;
    return (target as unknown as Record<string | symbol, unknown>)[prop];
  },
}) as typeof AppleHealthKitJs;

const isIOS = Platform.OS === 'ios';
const isAndroid = Platform.OS === 'android';

export function getHealthPlatformName(): string {
  return isAndroid ? 'Google Health Connect' : 'Apple Health';
}

function healthKitReady(): boolean {
  return (
    isIOS &&
    typeof AppleHealthKit?.isAvailable === 'function' &&
    typeof AppleHealthKit?.initHealthKit === 'function'
  );
}

function getPermissions(): HealthKitPermissions {
  const { Permissions } = AppleHealthKit.Constants;
  return {
    permissions: {
      read: [
        Permissions.Steps,
        Permissions.DistanceWalkingRunning,
        Permissions.ActiveEnergyBurned,
        Permissions.AppleExerciseTime,
        Permissions.HeartRate,
        Permissions.RestingHeartRate,
        Permissions.HeartRateVariability,
        Permissions.FlightsClimbed,
        Permissions.SleepAnalysis,
        Permissions.Weight,
        Permissions.Height,
        Permissions.BloodPressureDiastolic,
        Permissions.BloodPressureSystolic,
        Permissions.BloodGlucose,
        Permissions.OxygenSaturation,
        Permissions.RespiratoryRate,
      ],
      write: [],
    },
  };
}

const EMPTY_ACTIVITY: ActivitySnapshot = {
  steps: 0,
  calories: 0,
  distanceKm: 0,
  exerciseMinutes: 0,
  sleepHours: 0,
};

let healthKitInitialized = false;
let lastConnectError: string | null = null;

function healthKitErrorMessage(err: unknown): string {
  if (typeof err === 'string' && err.trim()) return err.trim();
  if (err && typeof err === 'object' && 'message' in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  return 'Apple Health did not finish the permission request.';
}

async function requestPermissionsIOS(): Promise<boolean> {
  lastConnectError = null;
  if (!healthKitReady()) {
    lastConnectError = 'Apple Health is not available in this build.';
    logHealth('native module missing', Object.keys((NativeModules as Record<string, any>).AppleHealthKit ?? {}));
    return false;
  }
  return new Promise((resolve) => {
    AppleHealthKit.initHealthKit(getPermissions(), (err) => {
      if (err) {
        healthKitInitialized = false;
        lastConnectError = healthKitErrorMessage(err);
        logHealth('initHealthKit failed', err);
        resolve(false);
        return;
      }

      // HealthKit never reports read access as SharingAuthorized. A finished
      // requestAuthorization is the success signal; denied reads just look empty.
      healthKitInitialized = true;
      healthKitStorage.setEnabled(true).catch(() => {});
      resolve(true);
    });
  });
}

/** Re-init HealthKit on app launch when user previously connected (no dialog if already authorized). */
async function ensureInitializedIOS(): Promise<boolean> {
  if (!healthKitReady()) return false;
  if (healthKitInitialized) return true;
  if (!(await healthKitStorage.isEnabled())) return false;
  return requestPermissionsIOS();
}

async function isAvailableIOS(): Promise<boolean> {
  if (!healthKitReady()) return false;
  return new Promise((resolve) => {
    AppleHealthKit.isAvailable((err, available) => {
      resolve(!err && !!available);
    });
  });
}

async function isConnectedIOS(): Promise<boolean> {
  if (!(await isAvailableIOS())) return false;
  if (!(await healthKitStorage.isEnabled())) return false;
  return ensureInitializedIOS();
}

/** Logs Apple Health problems so they show up in device / simulator logs. */
function logHealth(message: string, detail?: unknown) {
  console.warn(`[HealthKit] ${message}`, detail ?? '');
}

/**
 * Calls one react-native-health read and always settles: missing method, error or no
 * answer within the timeout all give `fallback`, so one bad read can't stall the rest.
 */
function readHK<T>(method: string, options: object, fallback: T, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve) => {
    const fn = (AppleHealthKit as unknown as Record<string, unknown>)[method];
    if (typeof fn !== 'function') {
      logHealth(`${method} is not available in this build`);
      resolve(fallback);
      return;
    }
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      logHealth(`${method} timed out`);
      resolve(fallback);
    }, timeoutMs);
    try {
      (fn as (o: object, cb: (err: unknown, res: T) => void) => void)(options, (err, res) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (err) {
          logHealth(`${method} failed`, err);
          resolve(fallback);
        } else {
          resolve(res ?? fallback);
        }
      });
    } catch (e) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      logHealth(`${method} threw`, e);
      resolve(fallback);
    }
  });
}

type HKValue = { value?: number; startDate?: string; endDate?: string };
const latest = (samples: unknown): HKValue | undefined =>
  Array.isArray(samples) && samples.length ? (samples[0] as HKValue) : undefined;
const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
const round1 = (v: number | undefined) => (v === undefined ? undefined : Math.round(v * 10) / 10);

async function getTodayActivityIOS(): Promise<ActivitySnapshot> {
  if (!(await ensureInitializedIOS())) return { ...EMPTY_ACTIVITY };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const now = new Date();
  const todayIso = today.toISOString();
  const nowIso = now.toISOString();
  // Overnight window: yesterday noon → now (captures Apple Watch sleep).
  const sleepStart = new Date(today);
  sleepStart.setDate(sleepStart.getDate() - 1);
  sleepStart.setHours(12, 0, 0, 0);
  // Vitals like weight or blood pressure are logged rarely, so look back up to 90 days.
  const longAgo = new Date(today);
  longAgo.setDate(longAgo.getDate() - 90);
  const lastSample = { startDate: longAgo.toISOString(), endDate: nowIso, ascending: false, limit: 1 };

  const [
    steps, calories, distance, exercise, heartRate, restingHr, hrv, sleep, flights,
    weight, height, bloodPressure, glucose, oxygen, respiratory,
  ] = await Promise.all([
    readHK<HKValue>('getStepCount', { date: todayIso, includeManuallyAdded: true }, {}),
    readHK<HKValue[]>('getActiveEnergyBurned', { startDate: todayIso, endDate: nowIso }, []),
    readHK<HKValue>('getDistanceWalkingRunning', { date: todayIso, unit: 'meter' }, {}),
    readHK<HKValue[] | HKValue>('getAppleExerciseTime', { startDate: todayIso, endDate: nowIso }, []),
    readHK<HKValue[]>('getHeartRateSamples', { startDate: todayIso, endDate: nowIso, ascending: false, limit: 1 }, []),
    readHK<HKValue[]>('getRestingHeartRateSamples', { ...lastSample, startDate: sleepStart.toISOString() }, []),
    readHK<HKValue[]>('getHeartRateVariabilitySamples', { ...lastSample, startDate: sleepStart.toISOString() }, []),
    readHK<{ startDate: string; endDate: string; value?: string }[]>('getSleepSamples', { startDate: sleepStart.toISOString(), endDate: nowIso }, []),
    readHK<HKValue>('getFlightsClimbed', { date: todayIso }, {}),
    readHK<HKValue>('getLatestWeight', { unit: 'gram' }, {}),
    readHK<HKValue>('getLatestHeight', { unit: 'meter' }, {}),
    readHK<{ bloodPressureSystolicValue?: number; bloodPressureDiastolicValue?: number }[]>('getBloodPressureSamples', lastSample, []),
    readHK<HKValue[]>('getBloodGlucoseSamples', { ...lastSample, unit: 'mmolPerL' }, []),
    readHK<HKValue[]>('getOxygenSaturationSamples', lastSample, []),
    readHK<HKValue[]>('getRespiratoryRateSamples', lastSample, []),
  ]);

  const calTotal = Array.isArray(calories) ? calories.reduce((sum, c) => sum + (c.value ?? 0), 0) : 0;
  // Apple exercise time comes back in seconds.
  const exerciseSec = Array.isArray(exercise)
    ? exercise.reduce((sum, e) => sum + (e.value ?? 0), 0)
    : exercise?.value ?? 0;
  const exerciseMin = exerciseSec / 60;

  // Asleep stages (CORE / DEEP / REM / ASLEEP) when a watch recorded them; otherwise time in bed.
  let asleepHours = 0;
  let inBedHours = 0;
  if (Array.isArray(sleep)) {
    for (const sample of sleep) {
      const value = String(sample.value ?? '').toUpperCase();
      if (value.includes('AWAKE')) continue;
      const startMs = new Date(sample.startDate).getTime();
      const endMs = new Date(sample.endDate).getTime();
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) continue;
      const hours = (endMs - startMs) / 3600000;
      if (value === 'INBED') inBedHours += hours;
      else asleepHours += hours;
    }
  }
  const sleepHours = asleepHours > 0 ? asleepHours : inBedHours;

  const bp = latest(bloodPressure) as { bloodPressureSystolicValue?: number; bloodPressureDiastolicValue?: number } | undefined;
  const oxygenRaw = num(latest(oxygen)?.value);
  const snapshot: ActivitySnapshot = {
    steps: Math.round(steps?.value ?? 0),
    calories: Math.round(calTotal),
    distanceKm: Math.round(((distance?.value ?? 0) / 1000) * 10) / 10,
    exerciseMinutes: Math.round(exerciseMin),
    heartRate: num(latest(heartRate)?.value) ? Math.round(latest(heartRate)!.value!) : undefined,
    heartRateAt: num(latest(heartRate)?.value) ? latest(heartRate)!.startDate ?? latest(heartRate)!.endDate : undefined,
    restingHeartRate: num(latest(restingHr)?.value) ? Math.round(latest(restingHr)!.value!) : undefined,
    hrvMs: num(latest(hrv)?.value) ? Math.round(latest(hrv)!.value! * (latest(hrv)!.value! < 1 ? 1000 : 1)) : undefined,
    sleepHours: Math.round(Math.min(sleepHours, 16) * 10) / 10,
    flightsClimbed: num(flights?.value) ? Math.round(flights.value!) : undefined,
    weightKg: round1(num(weight?.value) ? weight.value! / 1000 : undefined),
    heightCm: num(height?.value) ? Math.round(height.value! * 100) : undefined,
    bloodPressure:
      num(bp?.bloodPressureSystolicValue) && num(bp?.bloodPressureDiastolicValue)
        ? { systolic: Math.round(bp!.bloodPressureSystolicValue!), diastolic: Math.round(bp!.bloodPressureDiastolicValue!) }
        : undefined,
    bloodGlucoseMmol: round1(num(latest(glucose)?.value)),
    bloodOxygenPct: oxygenRaw === undefined ? undefined : Math.round(oxygenRaw <= 1 ? oxygenRaw * 100 : oxygenRaw),
    respiratoryRate: round1(num(latest(respiratory)?.value)),
  };
  return snapshot;
}

export type LiveVitals = {
  steps: number;
  distanceKm: number;
  activeKcal: number;
  heartRate?: number;
  /** ms since epoch of the latest heart rate sample. */
  heartRateAt?: number;
};

/** A few quick reads for the sphere's live mode (polled while Home is open). */
async function getLiveVitalsIOS(): Promise<LiveVitals | null> {
  if (!(await isConnectedIOS())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const now = new Date();
  const recent = new Date(now.getTime() - 15 * 60 * 1000);
  const [steps, distance, calories, hr] = await Promise.all([
    readHK<HKValue>('getStepCount', { date: today.toISOString(), includeManuallyAdded: true }, {}, 5000),
    readHK<HKValue>('getDistanceWalkingRunning', { date: today.toISOString(), unit: 'meter' }, {}, 5000),
    readHK<HKValue[]>('getActiveEnergyBurned', { startDate: today.toISOString(), endDate: now.toISOString() }, [], 5000),
    readHK<HKValue[]>(
      'getHeartRateSamples',
      { startDate: recent.toISOString(), endDate: now.toISOString(), ascending: false, limit: 1 },
      [],
      5000,
    ),
  ]);
  const last = latest(hr);
  const at = last ? Date.parse(last.startDate ?? last.endDate ?? '') : NaN;
  return {
    steps: Math.round(steps?.value ?? 0),
    distanceKm: Math.round(((distance?.value ?? 0) / 1000) * 100) / 100,
    activeKcal: Math.round(Array.isArray(calories) ? calories.reduce((sum, c) => sum + (c.value ?? 0), 0) : 0),
    heartRate: num(last?.value) ? Math.round(last!.value!) : undefined,
    heartRateAt: Number.isFinite(at) ? at : undefined,
  };
}

function mergeDailySamples(
  days: Date[],
  stepsSamples: { startDate: string; value: number }[],
  calSamples: { startDate: string; value: number }[],
  distSamples: { startDate: string; value: number }[],
  sleepSamples: { startDate: string; endDate: string; value: string }[]
): DailyActivityPoint[] {
  const byDate = (samples: { startDate: string; value: number }[]) => {
    const map: Record<string, number> = {};
    for (const s of samples) {
      const key = dateKey(new Date(s.startDate));
      map[key] = (map[key] ?? 0) + s.value;
    }
    return map;
  };

  const stepsMap = byDate(stepsSamples);
  const calMap = byDate(calSamples);
  const distMap = byDate(distSamples);

  const sleepMap: Record<string, number> = {};
  for (const s of sleepSamples) {
    const key = dateKey(new Date(s.startDate));
    const hours =
      (new Date(s.endDate).getTime() - new Date(s.startDate).getTime()) / 3600000;
    sleepMap[key] = (sleepMap[key] ?? 0) + hours;
  }

  return days.map((d) => {
    const key = dateKey(d);
    return {
      date: key,
      steps: Math.round(stepsMap[key] ?? 0),
      calories: Math.round(calMap[key] ?? 0),
      distanceKm: Math.round((distMap[key] ?? 0) / 1000 * 10) / 10,
      exerciseMinutes: 0,
      sleepHours: Math.round((sleepMap[key] ?? 0) * 10) / 10,
    };
  });
}

/** Drops awake samples, and in-bed samples whenever asleep stages exist (they overlap). */
function sleepForHistory<T extends { value?: string }>(samples: T[]): T[] {
  const kind = (x: T) => String(x.value ?? '').toUpperCase();
  const awakeFree = samples.filter((x) => !kind(x).includes('AWAKE'));
  const hasStages = awakeFree.some((x) => kind(x) !== 'INBED');
  return hasStages ? awakeFree.filter((x) => kind(x) !== 'INBED') : awakeFree;
}

async function getActivityHistoryIOS(days: number): Promise<DailyActivityPoint[]> {
  if (!(await ensureInitializedIOS())) return buildEmptyHistory(days);

  const dayList = lastNDays(days);
  const start = new Date(dayList[0]);
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  const range = { startDate: start.toISOString(), endDate: end.toISOString() };

  const [steps, cals, dists, sleep] = await Promise.all([
    readHK<{ startDate: string; value: number }[]>('getDailyStepCountSamples', { ...range, includeManuallyAdded: true }, []),
    readHK<{ startDate?: string; endDate?: string; value?: number }[]>('getActiveEnergyBurned', range, []),
    readHK<{ startDate: string; value?: number }[]>('getDailyDistanceWalkingRunningSamples', { ...range, unit: 'meter' }, []),
    readHK<{ startDate: string; endDate: string; value?: string }[]>('getSleepSamples', range, []),
  ]);
  return mergeDailySamples(
    dayList,
    (steps ?? []).map((x) => ({ startDate: x.startDate, value: x.value })),
    (cals ?? []).map((c) => ({ startDate: c.startDate ?? c.endDate ?? '', value: c.value ?? 0 })),
    (dists ?? []).map((d) => ({ startDate: d.startDate, value: d.value ?? 0 })),
    sleepForHistory(sleep ?? [])
      .map((x) => ({ startDate: x.startDate, endDate: x.endDate, value: String(x.value ?? '') })),
  );
}

/** Cross-platform health service (HealthKit on iOS, Health Connect on Android). */
export const healthKitService = {
  /** Set when the latest connect attempt failed. Null after a success. */
  getLastConnectError: (): string | null => lastConnectError,

  requestPermissions: async (): Promise<boolean> => {
    lastConnectError = null;
    if (isAndroid) {
      const ok = await healthConnectService.requestPermissions();
      lastConnectError = healthConnectService.getLastConnectError();
      if (ok) await healthKitStorage.setEnabled(true);
      return ok;
    }
    return requestPermissionsIOS();
  },

  /** HealthKit / Health Connect exists on this device. */
  isAvailable: (): Promise<boolean> => {
    if (isAndroid) return healthConnectService.isAvailable();
    return isAvailableIOS();
  },

  /** User has connected and the SDK is initialized for reads. */
  isConnected: async (): Promise<boolean> => {
    if (isAndroid) {
      if (!(await healthConnectService.isAvailable())) return false;
      return healthKitStorage.isEnabled();
    }
    return isConnectedIOS();
  },

  getTodayActivity: (): Promise<ActivitySnapshot> => {
    if (isAndroid) return healthConnectService.getTodayActivity();
    return getTodayActivityIOS();
  },

  /** Quick reads for the sphere's live mode. iOS only for now (null elsewhere). */
  getLiveVitals: (): Promise<LiveVitals | null> => {
    if (isAndroid) return Promise.resolve(null);
    return getLiveVitalsIOS().catch(() => null);
  },

  getActivityHistory: (days = 7): Promise<DailyActivityPoint[]> => {
    if (isAndroid) return healthConnectService.getActivityHistory(days);
    return getActivityHistoryIOS(days);
  },
};
