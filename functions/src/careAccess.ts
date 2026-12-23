/**
 * "Get assessed" care pathway: booking, cancelling and joining video assessments.
 *
 * Bookings go through these functions (not direct client writes) so a slot can never be
 * double-booked and only the two people on an appointment can ever see it or join its call.
 *
 * Video uses Daily (daily.co): free for the first 10,000 participant-minutes a month. Set the
 * key once:  firebase functions:secrets:set DAILY_API_KEY
 * Rooms are private, two people at most, and expire after the appointment.
 */
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import { sendPushToUser, truncate } from './notifications';

const DAILY_API_KEY = defineSecret('DAILY_API_KEY');
const REGION = 'us-central1';

/** Join window: from 15 minutes before the start until 60 minutes after the end. */
const JOIN_EARLY_MS = 15 * 60 * 1000;
const JOIN_LATE_MS = 60 * 60 * 1000;

function db() {
  return getFirestore();
}

function requireUid(uid: string | undefined): asserts uid is string {
  if (!uid) throw new HttpsError('unauthenticated', 'Please sign in.');
}

async function displayNameOf(uid: string): Promise<string> {
  const u = await db().collection('users').doc(uid).get();
  const d = u.data() ?? {};
  if (d.displayName) return String(d.displayName);
  try {
    return (await getAuth().getUser(uid)).displayName ?? 'Patient';
  } catch {
    return 'Patient';
  }
}

/**
 * Patient books an open slot. Optionally shares their latest questionnaire with the clinician.
 * Input: { clinicianId, slotId, assessmentId?, shareAssessment: boolean }
 */
export const bookCareAppointment = onCall({ region: REGION }, async (request) => {
  const uid = request.auth?.uid;
  requireUid(uid);
  const { clinicianId, slotId, assessmentId, shareAssessment } = (request.data ?? {}) as {
    clinicianId?: string;
    slotId?: string;
    assessmentId?: string;
    shareAssessment?: boolean;
  };
  if (!clinicianId || !slotId) throw new HttpsError('invalid-argument', 'Missing clinician or time.');
  if (clinicianId === uid) throw new HttpsError('failed-precondition', 'You can’t book yourself.');

  const dirRef = db().collection('clinicianDirectory').doc(clinicianId);
  const slotRef = dirRef.collection('slots').doc(slotId);
  const apptRef = db().collection('appointments').doc();

  // Read the questionnaire outside the transaction (it's the patient's own, unchanging data).
  let assessment: Record<string, unknown> | null = null;
  if (shareAssessment && assessmentId) {
    const a = await db().collection('users').doc(uid).collection('assessments').doc(assessmentId).get();
    if (a.exists) assessment = { id: a.id, ...a.data() };
  }
  const patientName = await displayNameOf(uid);

  const result = await db().runTransaction(async (tx) => {
    const [dir, slot] = await Promise.all([tx.get(dirRef), tx.get(slotRef)]);
    const d = dir.data();
    if (!dir.exists || !d?.listed || !d?.verified) {
      throw new HttpsError('failed-precondition', 'This clinician isn’t taking bookings right now.');
    }
    const s = slot.data();
    if (!slot.exists || s?.status !== 'open') throw new HttpsError('already-exists', 'Sorry, that time has just been taken.');
    const start = (s.start as Timestamp).toMillis();
    if (start < Date.now() + 5 * 60 * 1000) throw new HttpsError('failed-precondition', 'That time has passed.');

    tx.update(slotRef, { status: 'booked', appointmentId: apptRef.id, bookedAt: FieldValue.serverTimestamp() });
    tx.set(apptRef, {
      patientId: uid,
      patientName,
      clinicianId,
      clinicianName: d.displayName ?? 'Clinician',
      clinicianProfession: d.profession ?? null,
      clinicianRegistration: d.registrationBody && d.registrationNumber ? `${d.registrationBody} ${d.registrationNumber}` : null,
      slotId,
      start: s.start,
      end: s.end,
      status: 'booked',
      type: 'video',
      assessment,
      createdAt: FieldValue.serverTimestamp(),
    });
    return { appointmentId: apptRef.id, start, clinicianName: d.displayName ?? 'your clinician' };
  });

  const when = new Date(result.start).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  await sendPushToUser(clinicianId, 'clinician', {
    title: 'New video assessment booked',
    body: truncate(`${patientName} · ${when}`),
    data: { type: 'care_appointment', appointmentId: result.appointmentId },
  }).catch((e) => console.warn('push to clinician failed', e));

  return result;
});

/** Either person cancels; the slot opens again if it is still in the future. */
export const cancelCareAppointment = onCall({ region: REGION }, async (request) => {
  const uid = request.auth?.uid;
  requireUid(uid);
  const { appointmentId } = (request.data ?? {}) as { appointmentId?: string };
  if (!appointmentId) throw new HttpsError('invalid-argument', 'Missing appointment.');
  const ref = db().collection('appointments').doc(appointmentId);

  const other = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const a = snap.data();
    if (!snap.exists || !a) throw new HttpsError('not-found', 'Appointment not found.');
    if (a.patientId !== uid && a.clinicianId !== uid) throw new HttpsError('permission-denied', 'Not your appointment.');
    if (a.status !== 'booked') throw new HttpsError('failed-precondition', 'This appointment can’t be cancelled.');
    tx.update(ref, { status: 'cancelled', cancelledBy: uid === a.patientId ? 'patient' : 'clinician', cancelledAt: FieldValue.serverTimestamp() });
    const slotRef = db().collection('clinicianDirectory').doc(a.clinicianId).collection('slots').doc(a.slotId);
    if ((a.start as Timestamp).toMillis() > Date.now()) {
      tx.update(slotRef, { status: 'open', appointmentId: FieldValue.delete() });
    }
    return uid === a.patientId
      ? { id: a.clinicianId as string, role: 'clinician' as const, who: a.patientName as string }
      : { id: a.patientId as string, role: 'patient' as const, who: a.clinicianName as string };
  });

  await sendPushToUser(other.id, other.role, {
    title: 'Appointment cancelled',
    body: truncate(`${other.who} cancelled your video assessment.`),
    data: { type: 'care_appointment', appointmentId },
  }).catch(() => {});
  return { ok: true };
});

async function daily(path: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.daily.co/v1/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${DAILY_API_KEY.value()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    console.error('Daily API error', path, res.status, json);
    throw new HttpsError('unavailable', 'Video is not available right now. Please try again.');
  }
  return json;
}

/**
 * Returns a private room URL + a personal token for the caller, inside the join window only.
 * Creates the room on first join. Input: { appointmentId }
 */
export const joinCareVideoCall = onCall({ region: REGION, secrets: [DAILY_API_KEY] }, async (request) => {
  const uid = request.auth?.uid;
  requireUid(uid);
  const { appointmentId } = (request.data ?? {}) as { appointmentId?: string };
  if (!appointmentId) throw new HttpsError('invalid-argument', 'Missing appointment.');
  if (!DAILY_API_KEY.value()) throw new HttpsError('failed-precondition', 'Video isn’t set up yet (DAILY_API_KEY).');

  const ref = db().collection('appointments').doc(appointmentId);
  const snap = await ref.get();
  const a = snap.data();
  if (!snap.exists || !a) throw new HttpsError('not-found', 'Appointment not found.');
  const isClinician = a.clinicianId === uid;
  if (!isClinician && a.patientId !== uid) throw new HttpsError('permission-denied', 'Not your appointment.');
  if (a.status !== 'booked') throw new HttpsError('failed-precondition', 'This appointment is not active.');

  const start = (a.start as Timestamp).toMillis();
  const end = (a.end as Timestamp).toMillis();
  const now = Date.now();
  if (now < start - JOIN_EARLY_MS) throw new HttpsError('failed-precondition', 'You can join 15 minutes before the start time.');
  if (now > end + JOIN_LATE_MS) throw new HttpsError('failed-precondition', 'This appointment has finished.');

  const exp = Math.floor((end + JOIN_LATE_MS) / 1000);
  let roomName = a.videoRoomName as string | undefined;
  let roomUrl = a.videoRoomUrl as string | undefined;
  if (!roomName || !roomUrl) {
    const room = await daily('rooms', {
      name: `ws-${appointmentId.slice(0, 20).toLowerCase()}`,
      privacy: 'private',
      properties: {
        exp,
        max_participants: 2,
        eject_at_room_exp: true,
        enable_chat: true,
        enable_screenshare: false,
        enable_recording: false,
        enable_prejoin_ui: true,
        lang: 'en',
      },
    });
    roomName = String(room.name);
    roomUrl = String(room.url);
    await ref.update({ videoRoomName: roomName, videoRoomUrl: roomUrl });
  }

  const token = await daily('meeting-tokens', {
    properties: {
      room_name: roomName,
      exp,
      is_owner: isClinician,
      user_name: isClinician ? a.clinicianName : a.patientName,
      user_id: uid,
    },
  });
  return { url: roomUrl, token: String(token.token) };
});

/** Tells the patient when the clinician has written up the outcome (and any referral letter). */
export const onCareOutcomeAdded = onDocumentUpdated(
  { document: 'appointments/{appointmentId}', region: REGION },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after || before.outcome || !after.outcome) return;
    const hasReferral = !!after.outcome?.referral;
    await sendPushToUser(after.patientId, 'patient', {
      title: hasReferral ? 'Your referral letter is ready' : 'Your assessment summary is ready',
      body: truncate(`${after.clinicianName} has written up your video assessment.`),
      data: { type: 'care_appointment', appointmentId: event.params.appointmentId },
    }).catch(() => {});
  },
);
