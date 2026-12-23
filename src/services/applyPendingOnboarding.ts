import type { UserProfile, WellnessScore } from '../types';
import type { AssessmentAnswerMap } from '../utils/wellnessAssessmentScoring';
import type { MoodLevel } from '../types';
import { pendingBelongsTo, pendingOnboardingStorage } from './pendingOnboardingStorage';
import { onboardingStorage } from './onboardingStorage';
import { userService, wellnessService } from './firebase';
import { scoreEngine } from './scoreEngine';
import { checkInService } from './checkInService';
import { Alert } from 'react-native';
import { clinicianService } from './clinicianService';

/** Apply pre-auth quiz/goals to the account and return the latest profile. */
export async function ensurePendingOnboardingApplied(uid: string): Promise<UserProfile | null> {
  await applyPendingOnboardingToAccount(uid);
  return userService.getProfile(uid);
}

/**
 * Transfer guest onboarding into the signed-in profile.
 *
 * Guest funnel: welcome → purpose → quiz → building → results → create account.
 * When Results were already completed as a guest, mark the account fully onboarded
 * so Create Account drops them straight into the main app.
 */
export async function applyPendingOnboardingToAccount(uid: string): Promise<boolean> {
  const pending = await pendingOnboardingStorage.get();

  // Another account's progress on this device: drop it, never copy it across.
  if (!pendingBelongsTo(pending, uid)) {
    await pendingOnboardingStorage.clear();
    return false;
  }

  // A clinician invite code entered before the account existed: link now (once).
  if (pending.clinicianInviteCode) {
    const code = pending.clinicianInviteCode;
    await pendingOnboardingStorage.saveClinicianInviteCode(null);
    try {
      await clinicianService.connectWithCode(uid, code);
    } catch (error) {
      console.warn('[applyPendingOnboarding] invite code failed:', error);
      Alert.alert(
        "We couldn't link your clinician",
        `The code ${code} didn't work. You can try again any time in My Care → Connect clinician.`,
      );
    }
  }

  const hasQuiz = pending.quizComplete && !!pending.wellnessScore;
  const hasPurpose = !!(pending.appPurpose || pending.appPurposes?.length);
  const hasGoals = pending.goals.length > 0;
  const guestFinishedResults = pending.resultsPreviewComplete && hasQuiz;

  if (!hasQuiz && !hasPurpose && !hasGoals) return false;

  const goals = pending.goals;
  const primaryGoal = pending.primaryGoal ?? goals[0] ?? 'general';

  await userService.updateProfile(uid, {
    ...(hasGoals || hasQuiz
      ? {
          primaryGoal,
          healthGoals: goals,
        }
      : {}),
    ...(hasQuiz ? { quizComplete: true } : {}),
    ...(hasQuiz && pending.quizAnswers ? { quizAnswers: pending.quizAnswers } : {}),
    // Guest who already saw Results → enter the app after signup.
    // Only ever set true here; never move an account back into onboarding.
    ...(guestFinishedResults ? { onboardingComplete: true } : {}),
    appPurpose: pending.appPurpose ?? pending.appPurposes?.[0] ?? undefined,
    appPurposes: pending.appPurposes?.length
      ? pending.appPurposes
      : pending.appPurpose
        ? [pending.appPurpose]
        : undefined,
    experienceLevel: pending.experienceLevel ?? undefined,
    trainingDaysPerWeek: pending.trainingDaysPerWeek ?? undefined,
    reminderAnchor: pending.reminderAnchor ?? undefined,
    hasHomeEquipment: pending.hasHomeEquipment ?? undefined,
    dateOfBirth: pending.dateOfBirth ?? undefined,
    heightCm: pending.heightCm ?? undefined,
    weightKg: pending.weightKg ?? undefined,
  });

  if (hasQuiz && pending.wellnessScore) {
    // A signed-in quiz already saved its own score; re-saving it later would
    // overwrite any newer check-in. Only guest scores are copied across.
    if (!pending.ownerUid) {
      await wellnessService.saveScore(uid, pending.wellnessScore);
      // The quiz result is the floor that inactive areas decay back to.
      await scoreEngine.setBaseline(uid, pending.wellnessScore);
    }
    await onboardingStorage.markQuizComplete(uid);
    if (pending.quizAnswers) {
      await onboardingStorage.saveQuizAnswers(uid, pending.quizAnswers);
    }
  }

  if (hasGoals || hasQuiz) {
    await onboardingStorage.setUserGoals(uid, goals);
    await onboardingStorage.setSelectedPrimaryGoal(uid, primaryGoal);
  }
  if (pending.appPurpose || pending.appPurposes?.length) {
    const purposes = pending.appPurposes?.length
      ? pending.appPurposes
      : pending.appPurpose
        ? [pending.appPurpose]
        : [];
    if (pending.appPurpose) {
      await onboardingStorage.setAppPurpose(uid, pending.appPurpose);
    }
    if (purposes.length) {
      await onboardingStorage.setAppPurposes(uid, purposes);
    }
  }
  if (pending.experienceLevel) {
    await onboardingStorage.setExperienceLevel(uid, pending.experienceLevel);
  }
  if (pending.reminderAnchor && pending.trainingDaysPerWeek) {
    await onboardingStorage.setOnboardingHabits(uid, {
      reminderAnchor: pending.reminderAnchor,
      trainingDaysPerWeek: pending.trainingDaysPerWeek,
      hasHomeEquipment: pending.hasHomeEquipment ?? undefined,
    });
  }
  if (pending.dateOfBirth || pending.heightCm || pending.weightKg) {
    await onboardingStorage.setBaselineMetrics(uid, {
      dateOfBirth: pending.dateOfBirth ?? undefined,
      heightCm: pending.heightCm ?? undefined,
      weightKg: pending.weightKg ?? undefined,
    });
  }

  if (guestFinishedResults) {
    // Skip post-auth welcome replay and remaining permission screens — go to app.
    await onboardingStorage.markWelcomeVideoSeen(uid);
    await onboardingStorage.markWellnessResultsComplete(uid);
    await onboardingStorage.markMainOnboardingSupplementsComplete(uid);
    await onboardingStorage.setPendingInAppGuide(uid, true);
    await onboardingStorage.markOnboardingMoodComplete(uid);
    await onboardingStorage.markNotificationPromptSeen(uid);
    await onboardingStorage.markHealthKitPromptSeen(uid);
    await onboardingStorage.markOnboardingPaywallSeen(uid);

    if (pending.moodStepComplete && pending.moodLevel) {
      await checkInService.saveCheckIn(uid, {
        mood: pending.moodLevel as MoodLevel,
        energy: 3,
        stress: 5,
        notes: '',
      });
    }
    if (pending.firstWinComplete) {
      await onboardingStorage.markFirstWinComplete(uid);
    }

    await pendingOnboardingStorage.clear();
  } else if (pending.resultsPreviewComplete) {
    await onboardingStorage.markWellnessResultsComplete(uid);
    await onboardingStorage.markMainOnboardingSupplementsComplete(uid);
    if (pending.moodStepComplete) {
      await onboardingStorage.markOnboardingMoodComplete(uid);
      if (pending.moodLevel) {
        await checkInService.saveCheckIn(uid, {
          mood: pending.moodLevel as MoodLevel,
          energy: 3,
          stress: 5,
          notes: '',
        });
      }
    }
  }

  return true;
}

export async function hydrateStoreFromPending(
  setWellnessScore: (score: WellnessScore | null) => void,
  setLastQuizAnswers: (answers: AssessmentAnswerMap | null) => void,
): Promise<void> {
  const pending = await pendingOnboardingStorage.get();
  // Only hydrate a score when Results is actually allowed (just finished quiz).
  if (pending.awaitingResultsPreview && pending.wellnessScore) {
    setWellnessScore(pending.wellnessScore);
    if (pending.quizAnswers) setLastQuizAnswers(pending.quizAnswers);
  }
}
