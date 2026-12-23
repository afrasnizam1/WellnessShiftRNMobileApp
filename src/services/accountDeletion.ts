import AsyncStorage from '@react-native-async-storage/async-storage';
import firestore, { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import { Platform } from 'react-native';
import { FS } from './firestoreSchema';
import { isFirebaseReady } from './firebaseReady';
import { signOutCurrentUser } from './authSession';
import { cloudFunctions } from './cloudFunctions';

const USER_SUBCOLLECTIONS = [
  'wellnessScores',
  'scoreLedger',
  'dailyPlans',
  'carePlans',
  'habits',
  'goals',
  'friends',
  'accountabilityBoard',
  'stats',
  'achievements',
  'dailyCheckIns',
  'activePrograms',
  'completedPrograms',
] as const;

const PATIENT_SUBCOLLECTIONS = [
  'pendingClinicianRequests',
  'clinicalNotes',
  'fitnessHubRecommendations',
] as const;

const CLINICIAN_SUBCOLLECTIONS = ['linkedPatients', 'outgoingRequests'] as const;

/**
 * Collects failures instead of swallowing them, so the Auth account is only removed
 * once every step has succeeded. Each step is idempotent, so the user can retry.
 */
class DeletionLog {
  failures: string[] = [];
  async run(label: string, step: () => Promise<unknown>): Promise<void> {
    try {
      await step();
    } catch (error: any) {
      // A missing doc / empty query is fine; anything else is a real failure.
      if (error?.code === 'firestore/not-found') return;
      this.failures.push(`${label}: ${error?.code ?? error?.message ?? 'unknown'}`);
    }
  }
}

async function deleteCollectionDocs(
  collectionRef: FirebaseFirestoreTypes.CollectionReference,
  batchSize = 40,
): Promise<void> {
  // Recursively delete docs in batches (client SDK has no recursive delete).
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const snap = await collectionRef.limit(batchSize).get();
    if (snap.empty) return;
    const batch = firestore().batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    if (snap.size < batchSize) return;
  }
}

async function deleteQueryDocs(
  query: FirebaseFirestoreTypes.Query,
  batchSize = 40,
): Promise<void> {
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const snap = await query.limit(batchSize).get();
    if (snap.empty) return;
    const batch = firestore().batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    if (snap.size < batchSize) return;
  }
}

async function deleteUserSubcollections(uid: string, log: DeletionLog): Promise<void> {
  const db = firestore();
  const userRef = db.collection(FS.users).doc(uid);
  const patientRef = db.collection(FS.patients).doc(uid);
  const clinicianRef = db.collection(FS.clinicians).doc(uid);
  await Promise.all([
    ...USER_SUBCOLLECTIONS.map((name) =>
      log.run(`users/${name}`, () => deleteCollectionDocs(userRef.collection(name))),
    ),
    ...PATIENT_SUBCOLLECTIONS.map((name) =>
      log.run(`patients/${name}`, () => deleteCollectionDocs(patientRef.collection(name))),
    ),
    ...CLINICIAN_SUBCOLLECTIONS.map((name) =>
      log.run(`clinicians/${name}`, () => deleteCollectionDocs(clinicianRef.collection(name))),
    ),
  ]);
}

async function deleteMessageThreadsForUser(uid: string, log: DeletionLog): Promise<void> {
  const db = firestore();
  for (const field of ['patientId', 'clinicianId'] as const) {
    await log.run(`messageThreads(${field})`, async () => {
      const snap = await db.collection('messageThreads').where(field, '==', uid).get();
      for (const thread of snap.docs) {
        await deleteCollectionDocs(thread.ref.collection('messages'));
        await thread.ref.delete();
      }
    });
  }
}

async function deleteCarePlansAndNotifications(uid: string, log: DeletionLog): Promise<void> {
  const db = firestore();
  // notificationQueue is server-only (no client reads), so it is handled by the Cloud Function.
  await Promise.all([
    log.run('customCarePlans(patient)', () =>
      deleteQueryDocs(db.collection(FS.customCarePlans).where('patientId', '==', uid)),
    ),
    log.run('customCarePlans(clinician)', () =>
      deleteQueryDocs(db.collection(FS.customCarePlans).where('clinicianId', '==', uid)),
    ),
    log.run('notifications', () =>
      deleteQueryDocs(db.collection(FS.notifications).where('patientId', '==', uid)),
    ),
    log.run('inviteCodes', () =>
      deleteQueryDocs(db.collection('inviteCodes').where('clinicianId', '==', uid)),
    ),
  ]);
}

async function unlinkClinicianRelationships(uid: string, log: DeletionLog): Promise<void> {
  const db = firestore();

  // Patient → remove mirror on clinician + denormalized array entry.
  await log.run('clinician link', async () => {
    const patientSnap = await db.collection(FS.patients).doc(uid).get();
    const clinicianId =
      (patientSnap.data()?.linkedClinicianId as string | undefined) ||
      (await db.collection(FS.users).doc(uid).get()).data()?.clinicianId;
    if (typeof clinicianId === 'string' && clinicianId.length > 0) {
      await db
        .collection(FS.clinicians)
        .doc(clinicianId)
        .collection('linkedPatients')
        .doc(uid)
        .delete();
      await db
        .collection(FS.users)
        .doc(clinicianId)
        .set({ linkedPatients: firestore.FieldValue.arrayRemove(uid) }, { merge: true });
    }
  });
}

async function deleteTopLevelUserDocs(uid: string, log: DeletionLog): Promise<void> {
  const db = firestore();
  // userTrials is kept deliberately (rules forbid client deletes so a trial can't be reset);
  // the Cloud Function removes it with the Admin SDK.
  const refs = [
    db.collection(FS.users).doc(uid),
    db.collection(FS.patients).doc(uid),
    db.collection(FS.clinicians).doc(uid),
    db.collection(FS.userProfiles).doc(uid),
    db.collection(FS.fcmTokens).doc(uid),
  ];
  // Clinician booking listing: open times first (rules only allow deleting open ones), then the listing.
  const dir = db.collection('clinicianDirectory').doc(uid);
  await log.run('clinicianDirectory/slots', async () => {
    const open = await dir.collection('slots').where('status', '==', 'open').get();
    await Promise.all(open.docs.map((d) => d.ref.delete()));
  });
  await Promise.all(refs.map((ref) => log.run(ref.path, () => ref.delete())));
  await log.run('clinicianDirectory', () => dir.delete());
}

/** Clears on-device user data (cycle logs, meal photos metadata, health records, onboarding). */
async function clearLocalUserData(uid: string): Promise<void> {
  const known = [
    `menstrual_cycle_v2_${uid}`,
    `menstrual_cycle_data_${uid}`,
    `food_log_v1_${uid}`,
    `health_records_v1_${uid}`,
    `seenCarePlanIds:${uid}`,
    // device-wide personal keys (same list sign-out clears)
    'wellnessShift.mealPlanWeek',
    'wellnessShift.mealPlanTargetCal',
    'flexibilityCheckLatest',
    'analytics_customization_v1',
  ];
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const matching = allKeys.filter((key) => key.includes(uid));
    await AsyncStorage.multiRemove([...new Set([...known, ...matching])]);
  } catch {
    await AsyncStorage.multiRemove(known).catch(() => {});
  }
}

const RECENT_SIGN_IN_MS = 5 * 60 * 1000;

const SIGN_IN_AGAIN_MESSAGE =
  'For your security, please sign out, sign back in, then delete your account. Nothing has been deleted.';

/**
 * Makes sure Firebase will accept `currentUser.delete()` before any data is removed.
 * Sign in with Apple users re-confirm with Apple (which also yields the authorization
 * code needed to revoke their token). Others must have signed in within 5 minutes.
 * Returns the Apple authorization code to revoke, if any.
 */
async function confirmRecentSignIn(
  currentUser: any,
): Promise<string | null> {
  const providers: string[] = (currentUser.providerData ?? []).map(
    (p: { providerId: string }) => p.providerId,
  );

  if (Platform.OS === 'ios' && providers.includes('apple.com')) {
    const { appleAuth } = await import('@invertase/react-native-apple-authentication');
    let response;
    try {
      response = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [],
      });
    } catch (error: any) {
      if (String(error?.code) === '1001') {
        throw new Error('Account deletion was cancelled. Nothing has been deleted.');
      }
      throw new Error('Could not confirm your Apple ID. Nothing has been deleted.');
    }
    if (!response.identityToken) {
      throw new Error('Could not confirm your Apple ID. Nothing has been deleted.');
    }
    await currentUser.reauthenticateWithCredential(
      auth.AppleAuthProvider.credential(response.identityToken, response.nonce),
    );
    return response.authorizationCode ?? null;
  }

  const last = Date.parse(currentUser.metadata?.lastSignInTime ?? '');
  if (!Number.isFinite(last) || Date.now() - last > RECENT_SIGN_IN_MS) {
    throw new Error(SIGN_IN_AGAIN_MESSAGE);
  }
  return null;
}

/**
 * Permanently deletes the signed-in user's Firestore data, local cache, then Auth account.
 * Clears local session afterwards. Throws with a friendly message if re-auth is required.
 */
export async function deleteCurrentUserAccount(): Promise<void> {
  if (!isFirebaseReady()) {
    throw new Error('Account deletion is unavailable right now. Please try again later.');
  }

  const currentUser = auth().currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to delete your account.');
  }

  const uid = currentUser.uid;

  // Confirm a fresh sign-in BEFORE deleting anything, so a "please sign in again"
  // failure can never leave the account alive with its data already wiped.
  const appleAuthorizationCode = await confirmRecentSignIn(currentUser);

  // Preferred path: the server wipes everything with the Admin SDK. If the function is
  // not deployed yet (or unreachable), fall back to a client-side wipe that reports
  // every failure. Either way the Auth account is only deleted once the data is gone.
  let serverWiped = false;
  try {
    const result = await cloudFunctions.deleteAccountData();
    serverWiped = !!result?.ok;
  } catch (error: any) {
    const code = String(error?.code ?? '');
    if (!/not-found|unavailable|unimplemented/.test(code)) {
      throw new Error(
        'Some of your data could not be deleted, so your account has been kept. Please try again, or contact support if this keeps happening.',
      );
    }
  }

  if (!serverWiped) {
    const log = new DeletionLog();
    await deleteMessageThreadsForUser(uid, log);
    await deleteCarePlansAndNotifications(uid, log);
    await unlinkClinicianRelationships(uid, log);
    await deleteUserSubcollections(uid, log);
    await deleteTopLevelUserDocs(uid, log);
    if (log.failures.length > 0) {
      console.warn('[accountDeletion] incomplete wipe:', log.failures);
      throw new Error(
        'Some of your data could not be deleted, so your account has been kept. Please try again, or contact support if this keeps happening.',
      );
    }
  }

  await clearLocalUserData(uid);

  // Apple requires apps that offer Sign in with Apple to revoke the user's
  // token when the account is deleted.
  if (appleAuthorizationCode) {
    await auth()
      .revokeToken(appleAuthorizationCode)
      .catch((error: unknown) => console.warn('[accountDeletion] Apple token revoke failed:', error));
  }

  try {
    await currentUser.delete();
  } catch (error: any) {
    if (error?.code === 'auth/requires-recent-login') {
      throw new Error(SIGN_IN_AGAIN_MESSAGE.replace(' Nothing has been deleted.', ''));
    }
    throw error instanceof Error
      ? error
      : new Error('Could not delete your account. Please try again or contact support.');
  }

  await signOutCurrentUser().catch(() => {});
}
