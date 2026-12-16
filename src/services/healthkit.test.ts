/**
 * Guards the New Architecture fix: react-native-health's default export is an empty copy,
 * so healthkit.ts must read methods from NativeModules.AppleHealthKit at call time.
 */
let mockEnabled = false;

jest.mock('react-native-health', () => ({
  __esModule: true,
  // Mirrors the real bug: the library's export has Constants but no methods.
  default: { Constants: { Permissions: {} } },
}));
jest.mock('./healthConnect', () => ({ healthConnectService: {} }));
jest.mock('./healthKitStorage', () => ({
  healthKitStorage: { isEnabled: jest.fn(async () => mockEnabled), setEnabled: jest.fn(async () => {}) },
}));

import { NativeModules, Platform } from 'react-native';

describe('healthKitService on iOS (New Architecture)', () => {
  beforeAll(() => {
    Platform.OS = 'ios';
  });

  it('reports available when the native module has the methods', async () => {
    NativeModules.AppleHealthKit = {
      isAvailable: (cb: (err: unknown, ok: boolean) => void) => cb(null, true),
      initHealthKit: jest.fn(),
    };
    const { healthKitService } = require('./healthkit');
    await expect(healthKitService.isAvailable()).resolves.toBe(true);
  });

  it('still returns today\'s data when one read fails and another never answers', async () => {
    jest.useFakeTimers();
    mockEnabled = true;
    const ok = (value: unknown) => (_o: unknown, cb: (e: unknown, r: unknown) => void) => cb(null, value);
    NativeModules.AppleHealthKit = {
      isAvailable: ok(true),
      initHealthKit: ok(true),
      getStepCount: ok({ value: 8421 }),
      getActiveEnergyBurned: ok([{ value: 200 }, { value: 150 }]),
      getDistanceWalkingRunning: ok({ value: 6200 }),
      getAppleExerciseTime: ok([{ value: 1500 }]), // seconds (25 min)
      getHeartRateSamples: ok([{ value: 71.6 }]),
      getRestingHeartRateSamples: (_o: unknown, cb: (e: unknown) => void) => cb('denied'),
      getHeartRateVariabilitySamples: () => {}, // never calls back
      getSleepSamples: ok([
        { value: 'INBED', startDate: '2026-12-10T22:00:00Z', endDate: '2026-12-11T06:00:00Z' },
        { value: 'CORE', startDate: '2026-12-10T22:30:00Z', endDate: '2026-12-11T05:30:00Z' },
      ]),
      getLatestWeight: ok({ value: 72500 }),
      getOxygenSaturationSamples: ok([{ value: 0.97 }]),
      getBloodPressureSamples: ok([{ bloodPressureSystolicValue: 118, bloodPressureDiastolicValue: 76 }]),
    };
    const { healthKitService } = require('./healthkit');
    const pending = healthKitService.getTodayActivity();
    await jest.advanceTimersByTimeAsync(9000);
    const snap = await pending;
    expect(snap).toMatchObject({
      steps: 8421,
      calories: 350,
      distanceKm: 6.2,
      exerciseMinutes: 25,
      heartRate: 72,
      sleepHours: 7,
      weightKg: 72.5,
      bloodOxygenPct: 97,
      bloodPressure: { systolic: 118, diastolic: 76 },
    });
    expect(snap.restingHeartRate).toBeUndefined();
    expect(snap.hrvMs).toBeUndefined();
    jest.useRealTimers();
  });
});
