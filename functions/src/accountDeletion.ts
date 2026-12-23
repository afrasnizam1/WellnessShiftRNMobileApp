import { FieldValue, getFirestore, Query } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

/**
 * Deletes every Firestore record that belongs to the caller, using the Admin SDK so
 * nothing is left behind because of client security rules. The app calls this before
 * it deletes the Firebase Auth account; if this throws, the Auth account is kept so the
 * user can try again.
 */

async function deleteQuery(query: Query, failures: string[], label: string): Promise<void> {
  const db = getFirestore();
  try {
    const snap = await query.get();
    for (const doc of snap.docs) {
      await db.recursiveDelete(doc.ref);
    }
  } catch (error) {
    failures.push(`${label}: ${(error as Error).message}`);
  }
}

async function patchQuery(
  query: Query,
  patch: Record<string, unknown>,
  failures: string[],
  label: string,
): Promise<void> {
  try {
    const snap = await query.get();
    await Promise.all(snap.docs.map((doc) => doc.ref.set(patch, { merge: true })));
  } catch (error) {
    failures.push(`${label}: ${(error as Error).message}`);
  }
}

export const deleteAccountData = onCall({ region: 'us-central1', timeoutSeconds: 300 }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Sign in required.');
  }

  const db = getFirestore();
  const failures: string[] = [];

  // 1. If the caller is a linked patient, remove the clinician's mirror of them.
  try {
    const patient = await db.collection('patients').doc(uid).get();
    const user = await db.collection('users').doc(uid).get();
    const clinicianId =
      (patient.get('linkedClinicianId') as string | undefined) ||
      (user.get('clinicianId') as string | undefined);
    if (clinicianId) {
      await db.collection('clinicians').doc(clinicianId).collection('linkedPatients').doc(uid).delete();
      await db
        .collection('users')
        .doc(clinicianId)
        .set({ linkedPatients: FieldValue.arrayRemove(uid) }, { merge: true });
    }
  } catch (error) {
    failures.push(`clinician link: ${(error as Error).message}`);
  }

  // 2. If the caller is a clinician, unlink their patients (patients keep their own data).
  await patchQuery(
    db.collection('patients').where('linkedClinicianId', '==', uid),
    { linkedClinicianId: FieldValue.delete() },
    failures,
    'patients linked to clinician',
  );
  await patchQuery(
    db.collection('users').where('clinicianId', '==', uid),
    { clinicianId: FieldValue.delete() },
    failures,
    'users linked to clinician',
  );

  // 3. Shared records that name the caller.
  await deleteQuery(db.collection('messageThreads').where('patientId', '==', uid), failures, 'threads (patient)');
  await deleteQuery(db.collection('messageThreads').where('clinicianId', '==', uid), failures, 'threads (clinician)');
  await deleteQuery(db.collection('customCarePlans').where('patientId', '==', uid), failures, 'care plans (patient)');
  await deleteQuery(db.collection('customCarePlans').where('clinicianId', '==', uid), failures, 'care plans (clinician)');
  await deleteQuery(db.collection('notifications').where('patientId', '==', uid), failures, 'notifications');
  await deleteQuery(db.collection('notificationQueue').where('patientId', '==', uid), failures, 'notification queue');
  await deleteQuery(db.collection('inviteCodes').where('clinicianId', '==', uid), failures, 'invite codes');
  await deleteQuery(db.collectionGroup('outgoingRequests').where('patientId', '==', uid), failures, 'requests to patient');
  await deleteQuery(
    db.collectionGroup('pendingClinicianRequests').where('clinicianId', '==', uid),
    failures,
    'requests from clinician',
  );
  await deleteQuery(
    db.collectionGroup('participants').where('userId', '==', uid),
    failures,
    'challenge participation',
  );
  await deleteQuery(db.collection('challenges').where('createdBy', '==', uid), failures, 'challenges created');

  // 4. The caller's own documents, with every subcollection under them.
  for (const path of ['users', 'patients', 'clinicians', 'clinicianDirectory', 'userProfiles', 'userTrials', 'fcmTokens', 'entitlements']) {
    try {
      await db.recursiveDelete(db.collection(path).doc(uid));
    } catch (error) {
      failures.push(`${path}: ${(error as Error).message}`);
    }
  }

  if (failures.length > 0) {
    console.error('[deleteAccountData] incomplete', uid, failures);
    throw new HttpsError('internal', 'Some of your data could not be deleted. Please try again.', {
      failures: failures.length,
    });
  }
  return { ok: true };
});
