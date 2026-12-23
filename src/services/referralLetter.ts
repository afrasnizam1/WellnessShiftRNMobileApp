/**
 * Referral letter / assessment summary as a printable PDF (react-native-print), shared the same
 * way as the wellness report. Written by the clinician; Wellness Shift only formats it.
 */
import { Share } from 'react-native';
import { format } from 'date-fns';
import type { Appointment } from './careAccess';
import { summaryLines } from '../components/care/AssessmentSummary';
import { AREA_BY_ID } from '../data/triage/content';

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const PLAN_LABEL = {
  self_management: 'Self-management plan',
  physio: 'Course of physiotherapy',
  gp: 'Follow-up with GP',
  specialist: 'Referral to a specialist',
  urgent: 'Urgent care advised',
} as const;

export function renderReferralHtml(a: Appointment): string {
  const o = a.outcome!;
  const r = o.referral;
  const areas = a.assessment?.answers.areas.map((x) => AREA_BY_ID[x]?.label ?? x).join(', ');
  const lines = a.assessment ? summaryLines(a.assessment.answers) : [];
  const flags = a.assessment?.result.triggered ?? [];
  const title = r ? 'Referral letter' : 'Assessment summary';

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1E1226;font-size:12pt;line-height:1.45;margin:36px}
    .brand{color:#8B42A3;font-weight:700;font-size:14pt}
    h1{font-size:18pt;margin:18px 0 4px} h2{font-size:12pt;margin:18px 0 6px;color:#6E2F85}
    .meta{color:#555;font-size:11pt} table{border-collapse:collapse;width:100%} td{padding:4px 6px;vertical-align:top;border-bottom:1px solid #eee;font-size:11pt}
    td.q{color:#555;width:45%} .urgent{color:#B42318;font-weight:700} .sig{margin-top:28px}
    .foot{margin-top:28px;color:#777;font-size:9.5pt}
  </style></head><body>
  <div class="brand">Wellness Shift</div>
  <h1>${title}</h1>
  <div class="meta">${esc(format(new Date(o.writtenAt), 'd MMMM yyyy'))}</div>
  ${r ? `<h2>To</h2><div>${esc(r.to)}${r.specialty ? `<br>${esc(r.specialty)}` : ''}</div>
  <div class="${r.urgency === 'urgent' ? 'urgent' : ''}">Urgency: ${r.urgency === 'urgent' ? 'Urgent' : 'Routine'}</div>` : ''}
  <h2>Patient</h2><div>${esc(a.patientName)}</div>
  <div class="meta">Assessed by video on ${esc(format(a.start, 'd MMMM yyyy, HH:mm'))}</div>
  ${r ? `<h2>Reason for referral</h2><div>${esc(r.reason)}</div>` : ''}
  <h2>Presenting problem</h2><div>${esc(areas || '—')}</div>
  <h2>Assessment</h2><div>${esc(o.summary)}</div>
  ${o.findings ? `<h2>Findings</h2><div>${esc(o.findings)}</div>` : ''}
  <h2>Plan</h2><div>${esc(PLAN_LABEL[o.plan])}${o.advice ? `<br>${esc(o.advice)}` : ''}</div>
  ${flags.length ? `<h2>Warning signs reported by the patient</h2><ul>${flags.map((f) => `<li>${esc(f.text)}${f.answer === 'unsure' ? ' (not sure)' : ''}</li>`).join('')}</ul>` : ''}
  ${lines.length ? `<h2>Patient questionnaire</h2><table>${lines.map(([q, v]) => `<tr><td class="q">${esc(q)}</td><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
  <div class="sig">${esc(a.clinicianName)}${a.clinicianProfession ? `, ${esc(a.clinicianProfession)}` : ''}${a.clinicianRegistration ? `<br>${esc(a.clinicianRegistration)}` : ''}</div>
  <div class="foot">Written by an independent registered clinician after a video assessment arranged through Wellness Shift.
  The patient's questionnaire is self-reported and was reviewed by the clinician. Wellness Shift does not diagnose.</div>
  </body></html>`;
}

export async function shareReferralLetter(a: Appointment): Promise<void> {
  if (!a.outcome) return;
  const html = renderReferralHtml(a);
  try {
    const RNPrint = require('react-native-print').default;
    await RNPrint.print({ html, jobName: a.outcome.referral ? 'Referral letter' : 'Assessment summary' });
  } catch {
    await Share.share({ message: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() });
  }
}
