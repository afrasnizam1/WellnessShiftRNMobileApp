/**
 * Keeps clinicians in the loop between appointments:
 *  - onCarePlanTaskCompleted: push to the clinician when a patient ticks off a task in their care plan.
 *  - weeklyClinicianDigest: Monday-morning push listing how many patients need attention.
 */
import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { sendPushToUser } from './notifications';

type Task = { id?: string; title?: string; isComplete?: boolean };

const DAY_MS = 24 * 60 * 60 * 1000;
/** A drop this large (0–10 scale) over the last week flags a patient. */
const DROP_THRESHOLD = 0.5;
/** No new score for this many days flags a patient as quiet. */
const QUIET_DAYS = 7;

async function patientName(uid: string): Promise<string> {
  const snap = await getFirestore().collection('users').doc(uid).get();
  const d = snap.data() ?? {};
  const name = String(d.displayName ?? d.name ?? '').trim();
  return name ? name.split(' ')[0] : 'A patient';
}

export const onCarePlanTaskCompleted = onDocumentUpdated(
  'users/{uid}/carePlans/{planId}',
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;
    const clinicianId = String(after.clinicianId ?? '');
    if (!clinicianId) return;

    const wasDone = new Set(
      ((before.tasks ?? []) as Task[]).filter((t) => t.isComplete).map((t) => t.id),
    );
    const tasks = (after.tasks ?? []) as Task[];
    const newlyDone = tasks.filter((t) => t.isComplete && !wasDone.has(t.id));
    if (newlyDone.length === 0) return;

    const uid = event.params.uid;
    const name = await patientName(uid);
    const doneCount = tasks.filter((t) => t.isComplete).length;
    const task = newlyDone[0].title?.trim() || 'a task';

    await sendPushToUser(clinicianId, 'clinician', {
      title: `${name} completed a care plan task`,
      body: `“${task}” · ${doneCount} of ${tasks.length} done in ${String(after.title ?? 'their plan')}`,
      data: { type: 'care_plan_progress', role: 'clinician', patientId: uid, planId: event.params.planId },
    });
  },
);

export const weeklyClinicianDigest = onSchedule(
  { schedule: 'every monday 08:00', timeZone: 'Europe/London' },
  async () => {
    const db = getFirestore();
    const linked = await db.collection('users').where('clinicianId', '!=', null).get();
    const byClinician = new Map<string, string[]>();
    linked.docs.forEach((doc) => {
      const cid = String(doc.data().clinicianId ?? '');
      if (!cid) return;
      byClinician.set(cid, [...(byClinician.get(cid) ?? []), doc.id]);
    });

    const now = Date.now();
    for (const [clinicianId, patientIds] of byClinician) {
      let dropped = 0;
      let quiet = 0;
      for (const uid of patientIds) {
        const scores = await db
          .collection('users').doc(uid).collection('wellnessScores')
          .orderBy('date', 'desc').limit(30).get();
        const rows = scores.docs
          .map((d) => ({ t: Date.parse(String(d.data().date ?? '')), v: Number(d.data().overall) }))
          .filter((r) => Number.isFinite(r.t) && Number.isFinite(r.v));
        if (rows.length === 0 || now - rows[0].t > QUIET_DAYS * DAY_MS) {
          quiet += 1;
          continue;
        }
        const weekAgo = rows.find((r) => rows[0].t - r.t >= 6 * DAY_MS);
        if (weekAgo && weekAgo.v - rows[0].v >= DROP_THRESHOLD) dropped += 1;
      }

      const attention = dropped + quiet;
      const parts: string[] = [];
      if (dropped) parts.push(`${dropped} with a falling score`);
      if (quiet) parts.push(`${quiet} quiet for ${QUIET_DAYS}+ days`);
      await sendPushToUser(clinicianId, 'clinician', {
        title: attention
          ? `${attention} patient${attention === 1 ? '' : 's'} may need attention`
          : 'Your patients are on track',
        body: attention
          ? `This week: ${parts.join(', ')}. Open Wellness Shift to review.`
          : `All ${patientIds.length} linked patient${patientIds.length === 1 ? ' is' : 's are'} active with steady scores.`,
        data: { type: 'weekly_digest', role: 'clinician' },
      });
    }
  },
);
