/**
 * "Get assessed" care pathway: questionnaire → safety check → book a video assessment with an
 * independent clinician → video call → clinician outcome and referral letter.
 *
 * Phase 1 (this file so far): feature switch + saving assessments.
 */
import firestore from '@react-native-firebase/firestore';
import functions from '@react-native-firebase/functions';
import { appConfig } from '../config/appConfig';
import { isFirebaseReady } from './firebaseReady';
import { evaluateTriage, mentalHealthScreens } from './triage/engine';
import type { Answers, TriageAreaId, TriageResult } from '../data/triage/types';

/**
 * Off for the public until the questionnaire content has been signed off by a registered
 * clinician (see data/triage/content.ts). Admin accounts always see it, for testing.
 */
export const CARE_PATHWAY_PUBLIC = false;

/** App admins (verify clinicians, test before launch). Must match isAdmin() in firestore.rules. */
export function isCareAdmin(email?: string | null): boolean {
  const e = (email ?? '').trim().toLowerCase();
  return !!e && appConfig.maxPlanEmails.includes(e);
}

export function canUseCarePathway(email?: string | null): boolean {
  return CARE_PATHWAY_PUBLIC || isCareAdmin(email);
}

export type SavedAssessment = {
  id: string;
  createdAt: string;
  answers: Answers;
  result: TriageResult;
  screens: { phq2?: number; gad2?: number };
};

/** Evaluates and stores an assessment under the user's own account (only they can read it). */
export async function saveAssessment(uid: string, answers: Answers): Promise<SavedAssessment> {
  const result = evaluateTriage(answers);
  const screens = mentalHealthScreens(answers);
  const createdAt = new Date().toISOString();
  let id = `local_${Date.now()}`;
  if (isFirebaseReady()) {
    const ref = firestore().collection('users').doc(uid).collection('assessments').doc();
    id = ref.id;
    // Strip undefined (Firestore rejects it).
    await ref.set(JSON.parse(JSON.stringify({ createdAt, answers, result, screens })));
  }
  return { id, createdAt, answers, result, screens };
}

export async function getLatestAssessment(uid: string): Promise<SavedAssessment | null> {
  if (!isFirebaseReady()) return null;
  const snap = await firestore()
    .collection('users')
    .doc(uid)
    .collection('assessments')
    .orderBy('createdAt', 'desc')
    .limit(1)
    .get();
  const d = snap.docs[0];
  return d ? ({ id: d.id, ...(d.data() as Omit<SavedAssessment, 'id'>) } as SavedAssessment) : null;
}

// ─── Phase 2: clinician directory, open times, appointments ───────────────────────────────


export type RegistrationBody = 'HCPC' | 'GMC' | 'NMC' | 'GPhC' | 'BACP' | 'UKCP' | 'Other';

/** Public listing at clinicianDirectory/{clinicianUid}. `verified` is set by an admin only. */
export type DirectoryProfile = {
  clinicianId: string;
  displayName: string;
  profession: string;
  registrationBody: RegistrationBody;
  registrationNumber: string;
  bio: string;
  areas: TriageAreaId[];
  listed: boolean;
  verified: boolean;
  /** Confirms they hold their own professional registration, indemnity and (where needed) CQC registration. */
  confirmedIndependent: boolean;
};

export type Slot = { id: string; start: Date; end: Date; status: 'open' | 'booked' };

export type AppointmentOutcome = {
  summary: string;
  findings: string;
  plan: 'self_management' | 'physio' | 'gp' | 'specialist' | 'urgent';
  advice: string;
  referral?: {
    to: string;
    specialty: string;
    urgency: 'routine' | 'urgent';
    reason: string;
  };
  writtenAt: string;
};

export type Appointment = {
  id: string;
  patientId: string;
  patientName: string;
  clinicianId: string;
  clinicianName: string;
  clinicianProfession?: string | null;
  clinicianRegistration?: string | null;
  start: Date;
  end: Date;
  status: 'booked' | 'cancelled' | 'completed';
  assessment?: (SavedAssessment & { id: string }) | null;
  outcome?: AppointmentOutcome;
};

const toDate = (v: any): Date => (v?.toDate ? v.toDate() : new Date(v));

function mapAppointment(id: string, d: any): Appointment {
  return { id, ...d, start: toDate(d.start), end: toDate(d.end) } as Appointment;
}

export async function listDirectory(areas: TriageAreaId[] = []): Promise<DirectoryProfile[]> {
  if (!isFirebaseReady()) return [];
  const snap = await firestore()
    .collection('clinicianDirectory')
    .where('listed', '==', true)
    .where('verified', '==', true)
    .limit(50)
    .get();
  const all = snap.docs.map((d) => ({ ...(d.data() as DirectoryProfile), clinicianId: d.id }));
  if (!areas.length) return all;
  // Clinicians who cover any chosen area first, then everyone else.
  const score = (p: DirectoryProfile) => areas.filter((a) => p.areas?.includes(a)).length;
  return all.sort((a, b) => score(b) - score(a));
}

export async function getOpenSlots(clinicianId: string, days = 14): Promise<Slot[]> {
  if (!isFirebaseReady()) return [];
  const now = new Date(Date.now() + 10 * 60 * 1000);
  const until = new Date(Date.now() + days * 86400000);
  const snap = await firestore()
    .collection('clinicianDirectory')
    .doc(clinicianId)
    .collection('slots')
    .where('start', '>=', now)
    .where('start', '<=', until)
    .orderBy('start')
    .limit(80)
    .get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as any) }))
    .filter((s) => s.status === 'open')
    .map((s) => ({ id: s.id, status: s.status, start: toDate(s.start), end: toDate(s.end) }));
}

export async function bookAppointment(input: {
  clinicianId: string;
  slotId: string;
  assessmentId?: string;
  shareAssessment: boolean;
}): Promise<{ appointmentId: string }> {
  const res = await functions().httpsCallable('bookCareAppointment')(input);
  return res.data as { appointmentId: string };
}

export async function cancelAppointment(appointmentId: string): Promise<void> {
  await functions().httpsCallable('cancelCareAppointment')({ appointmentId });
}

export async function joinVideoCall(appointmentId: string): Promise<{ url: string; token: string }> {
  const res = await functions().httpsCallable('joinCareVideoCall')({ appointmentId });
  return res.data as { url: string; token: string };
}

/** Live list of the user's appointments (as patient or as clinician), newest first. */
export function watchAppointments(uid: string, as: 'patient' | 'clinician', cb: (a: Appointment[]) => void): () => void {
  if (!isFirebaseReady()) {
    cb([]);
    return () => {};
  }
  return firestore()
    .collection('appointments')
    .where(as === 'patient' ? 'patientId' : 'clinicianId', '==', uid)
    .orderBy('start', 'desc')
    .limit(50)
    .onSnapshot(
      (snap) => cb(snap.docs.map((d) => mapAppointment(d.id, d.data()))),
      () => cb([]),
    );
}

export function watchAppointment(id: string, cb: (a: Appointment | null) => void): () => void {
  if (!isFirebaseReady()) {
    cb(null);
    return () => {};
  }
  return firestore()
    .collection('appointments')
    .doc(id)
    .onSnapshot(
      (d) => cb(d.exists() ? mapAppointment(d.id, d.data()) : null),
      () => cb(null),
    );
}

// ─── Clinician side ─────────────────────────────────────────────────────────────────────

export async function getMyDirectoryProfile(uid: string): Promise<DirectoryProfile | null> {
  if (!isFirebaseReady()) return null;
  const d = await firestore().collection('clinicianDirectory').doc(uid).get();
  return d.exists() ? ({ ...(d.data() as DirectoryProfile), clinicianId: d.id }) : null;
}

/** Saves the listing. `verified` is never sent from the app (only an admin can set it). */
export async function saveMyDirectoryProfile(
  uid: string,
  p: Omit<DirectoryProfile, 'clinicianId' | 'verified'>,
): Promise<void> {
  const ref = firestore().collection('clinicianDirectory').doc(uid);
  const existing = await ref.get();
  if (existing.exists()) await ref.update({ ...p, updatedAt: new Date().toISOString() });
  else await ref.set({ ...p, verified: false, createdAt: new Date().toISOString() });
}

/** Adds open 15-minute (or other length) times between two clock times on one day. */
export async function addSlots(uid: string, day: Date, from: string, to: string, minutes = 15): Promise<number> {
  const [fh, fm] = from.split(':').map(Number);
  const [th, tm] = to.split(':').map(Number);
  const start = new Date(day);
  start.setHours(fh, fm, 0, 0);
  const stop = new Date(day);
  stop.setHours(th, tm, 0, 0);
  const batch = firestore().batch();
  const col = firestore().collection('clinicianDirectory').doc(uid).collection('slots');
  let n = 0;
  for (let t = start.getTime(); t + minutes * 60000 <= stop.getTime(); t += minutes * 60000) {
    if (t < Date.now() + 30 * 60000) continue;
    batch.set(col.doc(), { start: new Date(t), end: new Date(t + minutes * 60000), status: 'open' });
    n++;
  }
  if (n) await batch.commit();
  return n;
}

export async function listMySlots(uid: string): Promise<Slot[]> {
  if (!isFirebaseReady()) return [];
  const snap = await firestore()
    .collection('clinicianDirectory')
    .doc(uid)
    .collection('slots')
    .where('start', '>=', new Date())
    .orderBy('start')
    .limit(200)
    .get();
  return snap.docs.map((d) => {
    const s = d.data() as any;
    return { id: d.id, status: s.status, start: toDate(s.start), end: toDate(s.end) };
  });
}

export async function deleteOpenSlot(uid: string, slotId: string): Promise<void> {
  await firestore().collection('clinicianDirectory').doc(uid).collection('slots').doc(slotId).delete();
}

/** Clinician writes up the assessment. Marks the appointment completed. */
export async function saveOutcome(appointmentId: string, outcome: Omit<AppointmentOutcome, 'writtenAt'>): Promise<void> {
  await firestore()
    .collection('appointments')
    .doc(appointmentId)
    .update({
      outcome: JSON.parse(JSON.stringify({ ...outcome, writtenAt: new Date().toISOString() })),
      status: 'completed',
      completedAt: new Date().toISOString(),
    });
}
