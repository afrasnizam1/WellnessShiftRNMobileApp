/**
 * A brand-new account made with email, Google or Apple (without the guest funnel first)
 * must walk the whole onboarding before reaching Home.
 */
const mockFlags: Record<string, boolean> = {};
const mockPurposes: string[] = [];

jest.mock('./onboardingStorage', () => ({
  isFirstRunAccount: () => true,
  onboardingStorage: {
    hasSeenWelcomeVideo: async () => !!mockFlags.video,
    markWelcomeVideoSeen: async () => { mockFlags.video = true; },
    getAppPurpose: async () => null,
    getAppPurposes: async () => mockPurposes,
    markWellnessResultsComplete: async () => undefined,
    hasCompletedOnboardingMood: async () => !!mockFlags.mood,
    hasSeenNotificationPrompt: async () => !!mockFlags.notif,
    hasSeenHealthKitPrompt: async () => !!mockFlags.health,
    hasSeenOnboardingPaywall: async () => !!mockFlags.paywall,
  },
}));
jest.mock('./pendingOnboardingStorage', () => ({
  pendingOnboardingStorage: { get: async () => ({}) },
  pendingCanShowResults: () => false,
  pendingJustFinishedQuiz: () => false,
}));

import { resolvePostAuthOnboardingRoute } from './onboardingRoutes';
import { Screen } from '../navigation/screenNames';
import type { UserProfile } from '../types';

const base = {
  uid: 'u1',
  role: 'patient',
  onboardingComplete: false,
  quizComplete: false,
  createdAt: new Date().toISOString(),
} as unknown as UserProfile;

it('walks a new email / Google / Apple account through every onboarding step', async () => {
  const opts = { hasScore: false, resultsSeen: false, awaitingResults: false };
  const route = (u: UserProfile = base, o = opts) => resolvePostAuthOnboardingRoute(u, o);

  expect(await route()).toBe(Screen.introVideo);
  mockFlags.video = true;
  expect(await route()).toBe(Screen.purposeSelection);
  mockPurposes.push('wellness');
  expect(await route()).toBe(Screen.wellnessQuiz);

  const quizDone = { ...base, quizComplete: true } as UserProfile;
  const scored = { hasScore: true, resultsSeen: true, awaitingResults: false };
  expect(await route(quizDone, scored)).toBe(Screen.onboardingMood);
  mockFlags.mood = true;
  expect(await route(quizDone, scored)).toBe(Screen.notificationPermissions);
  mockFlags.notif = true;
  expect(await route(quizDone, scored)).toBe(Screen.healthPermissions);
  mockFlags.health = true;
  expect(await route(quizDone, scored)).toBe(Screen.subscriptionPaywall);
  mockFlags.paywall = true;
  expect(await route(quizDone, scored)).toBe('complete');
});
