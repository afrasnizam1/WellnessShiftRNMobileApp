// Firestore security rules tests. Runs against the local emulator:
//   npm run test:rules
// (own package in tests/rules so its deps don't clash with the app's)
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

let env;

const PATIENT = 'patient_1';
const OTHER_PATIENT = 'patient_2';
const CLINICIAN = 'clinician_1';
const OTHER_CLINICIAN = 'clinician_2';
const THREAD = 'thread_1';

const as = (uid) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-wellnessshift-rules',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') },
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'clinicians', CLINICIAN), { name: 'Dr A' });
    await setDoc(doc(db, 'clinicians', OTHER_CLINICIAN), { name: 'Dr B' });
    await setDoc(doc(db, 'patients', PATIENT), { name: 'Pat', linkedClinicianId: CLINICIAN });
    await setDoc(doc(db, 'patients', OTHER_PATIENT), { name: 'Other' });
    await setDoc(doc(db, 'users', PATIENT), { role: 'patient', clinicianId: CLINICIAN });
    await setDoc(doc(db, 'users', OTHER_PATIENT), { role: 'patient' });
    await setDoc(doc(db, 'messageThreads', THREAD), {
      patientId: PATIENT,
      clinicianId: CLINICIAN,
      status: 'open',
    });
    await setDoc(doc(db, 'messageThreads', THREAD, 'messages', 'm1'), {
      senderId: CLINICIAN,
      text: 'Hello',
      isRead: false,
    });
    await setDoc(doc(db, 'userTrials', PATIENT), { startedAt: '2026-01-01' });
    await setDoc(doc(db, 'patients', PATIENT, 'clinicalNotes', 'n1'), { text: 'note' });
  });
});

describe('users & patients', () => {
  test('signed-out users cannot read profiles', async () => {
    await assertFails(getDoc(doc(anon(), 'users', PATIENT)));
  });
  test('a patient can read their own profile but not another patient', async () => {
    await assertSucceeds(getDoc(doc(as(PATIENT), 'users', PATIENT)));
    await assertFails(getDoc(doc(as(PATIENT), 'users', OTHER_PATIENT)));
    await assertFails(getDoc(doc(as(PATIENT), 'patients', OTHER_PATIENT)));
  });
  test('the linked clinician can read the patient; another clinician cannot', async () => {
    await assertSucceeds(getDoc(doc(as(CLINICIAN), 'patients', PATIENT)));
    await assertFails(getDoc(doc(as(OTHER_CLINICIAN), 'patients', PATIENT)));
  });
  test('clinical notes are written by the clinician, deletable by the patient', async () => {
    await assertFails(setDoc(doc(as(PATIENT), 'patients', PATIENT, 'clinicalNotes', 'n2'), { text: 'x' }));
    await assertSucceeds(setDoc(doc(as(CLINICIAN), 'patients', PATIENT, 'clinicalNotes', 'n2'), { text: 'x' }));
    await assertSucceeds(deleteDoc(doc(as(PATIENT), 'patients', PATIENT, 'clinicalNotes', 'n1')));
  });
  test('a patient can delete their own patient doc (account deletion) but not someone else', async () => {
    await assertSucceeds(deleteDoc(doc(as(PATIENT), 'patients', PATIENT)));
    await assertFails(deleteDoc(doc(as(PATIENT), 'patients', OTHER_PATIENT)));
  });
});

describe('messages', () => {
  const msg = (uid) => doc(as(uid), 'messageThreads', THREAD, 'messages', 'm1');

  test('outsiders cannot read the thread', async () => {
    await assertFails(getDoc(msg(OTHER_PATIENT)));
  });
  test('participants can mark a message read', async () => {
    await assertSucceeds(updateDoc(msg(PATIENT), { isRead: true }));
  });
  test('nobody can rewrite message text, including the other participant', async () => {
    await assertFails(updateDoc(msg(PATIENT), { text: 'edited by patient' }));
    await assertFails(updateDoc(msg(CLINICIAN), { text: 'edited by sender' }));
    await assertFails(updateDoc(msg(PATIENT), { isRead: true, senderId: PATIENT }));
  });
  test('you can only send as yourself', async () => {
    const ref = doc(as(PATIENT), 'messageThreads', THREAD, 'messages', 'm2');
    await assertFails(setDoc(ref, { senderId: CLINICIAN, text: 'spoof' }));
    await assertSucceeds(setDoc(ref, { senderId: PATIENT, text: 'hi' }));
  });
  test('no new messages once a thread is closed', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'messageThreads', THREAD), { status: 'closed' }),
    );
    await assertFails(
      setDoc(doc(as(PATIENT), 'messageThreads', THREAD, 'messages', 'm3'), { senderId: PATIENT, text: 'hi' }),
    );
  });
});

describe('plans, trials & entitlements', () => {
  test('the free trial cannot be moved or reset from the app', async () => {
    await assertFails(updateDoc(doc(as(PATIENT), 'userTrials', PATIENT), { startedAt: '2030-01-01' }));
    await assertFails(deleteDoc(doc(as(PATIENT), 'userTrials', PATIENT)));
  });
  test('subscription entitlements are server-only', async () => {
    await assertFails(setDoc(doc(as(PATIENT), 'entitlements', PATIENT), { tier: 'pro' }));
  });
  test('the notification queue is not readable by clients', async () => {
    await assertFails(getDoc(doc(as(PATIENT), 'notificationQueue', 'q1')));
  });
  test('a clinician cannot address a care plan to a patient who is not linked to them', async () => {
    await assertFails(
      setDoc(doc(as(OTHER_CLINICIAN), 'customCarePlans', 'p1'), { clinicianId: OTHER_CLINICIAN, patientId: PATIENT }),
    );
    await assertSucceeds(
      setDoc(doc(as(CLINICIAN), 'customCarePlans', 'p1'), { clinicianId: CLINICIAN, patientId: PATIENT }),
    );
  });
  test('invite codes can only be created for yourself', async () => {
    await assertFails(setDoc(doc(as(CLINICIAN), 'inviteCodes', 'ABC123'), { clinicianId: OTHER_CLINICIAN }));
    await assertSucceeds(setDoc(doc(as(CLINICIAN), 'inviteCodes', 'ABC123'), { clinicianId: CLINICIAN }));
  });
});

describe('clinician links', () => {
  test('a clinician cannot mirror a patient who has not linked to them', async () => {
    await assertFails(
      setDoc(doc(as(OTHER_CLINICIAN), 'clinicians', OTHER_CLINICIAN, 'linkedPatients', PATIENT), { linkedAt: 'now' }),
    );
    await assertSucceeds(
      setDoc(doc(as(CLINICIAN), 'clinicians', CLINICIAN, 'linkedPatients', PATIENT), { linkedAt: 'now' }),
    );
  });
  test('an unlinked patient cannot read a clinician profile', async () => {
    await assertFails(getDoc(doc(as(OTHER_PATIENT), 'clinicians', CLINICIAN)));
    await assertSucceeds(getDoc(doc(as(PATIENT), 'clinicians', CLINICIAN)));
  });
});
