/**
 * Form Coach sessions: only the numbers (reps, angles, cues) are saved — never video or images.
 * Stored at users/{uid}/formSessions so the person (and, later, their clinician) can see progress.
 */
import firestore from '@react-native-firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isFirebaseReady } from './firebaseReady';
import type { SessionSummary } from '../formCoach/types';

export type SavedFormSession = SessionSummary & { id: string };

const localKey = (uid: string) => `formCoachSessions:${uid}`;

async function readLocal(uid: string): Promise<SavedFormSession[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(localKey(uid))) ?? '[]');
  } catch {
    return [];
  }
}

export async function saveFormSession(uid: string, s: SessionSummary): Promise<void> {
  const clean = JSON.parse(JSON.stringify(s)) as SessionSummary;
  // Always keep a local copy so history works offline.
  const local = await readLocal(uid);
  const id = `${Date.now()}`;
  await AsyncStorage.setItem(localKey(uid), JSON.stringify([{ ...clean, id }, ...local].slice(0, 50))).catch(() => {});
  if (!isFirebaseReady()) return;
  await firestore().collection('users').doc(uid).collection('formSessions').doc(id).set(clean);
}

export async function listFormSessions(uid: string, max = 30): Promise<SavedFormSession[]> {
  if (isFirebaseReady()) {
    try {
      const snap = await firestore()
        .collection('users')
        .doc(uid)
        .collection('formSessions')
        .orderBy('startedAt', 'desc')
        .limit(max)
        .get();
      if (!snap.empty) return snap.docs.map((d) => ({ ...(d.data() as SessionSummary), id: d.id }));
    } catch {
      // fall back to the local copy
    }
  }
  return (await readLocal(uid)).slice(0, max);
}
