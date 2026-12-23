/**
 * Rules engine for the symptom questionnaire.
 *
 * Deliberately simple and conservative:
 *  - any ticked universal emergency → emergency
 *  - every warning sign answered "yes" OR "not sure" counts (the safe side)
 *  - the most serious level wins: emergency > urgent_today > gp_soon > routine
 *  - "crisis" warning signs add mental-health crisis support without lowering anything
 *  - "flag" warning signs never change the outcome; they are highlighted for the clinician
 *  - no scores, weights or diagnoses: same answers → same result, every time
 */
import { AREA_BY_ID, RULES_VERSION, UNIVERSAL_EMERGENCY } from '../../data/triage/content';
import {
  DISPOSITION_ORDER,
  type Answers,
  type Disposition,
  type FlagAnswer,
  type RedFlag,
  type TriageAreaId,
  type TriageResult,
} from '../../data/triage/types';

const LEVEL_RANK: Record<RedFlag['level'], number> = { emergency: 0, crisis: 1, urgent_today: 2, gp_soon: 3, flag: 4 };

const counts = (a: FlagAnswer | undefined) => a === 'yes' || a === 'unsure';

export function evaluateTriage(answers: Answers): TriageResult {
  const triggered: TriageResult['triggered'] = [];

  for (const id of answers.emergencyCheck) {
    const f = UNIVERSAL_EMERGENCY.find((u) => u.id === id);
    if (f) triggered.push({ ...f, areaId: 'universal', answer: 'yes' });
  }

  for (const areaId of answers.areas) {
    const area = AREA_BY_ID[areaId];
    if (!area) continue;
    for (const f of area.redFlags) {
      const a = answers.flags[f.id];
      if (counts(a)) triggered.push({ ...f, areaId, answer: a! });
    }
  }

  triggered.sort((x, y) => LEVEL_RANK[x.level] - LEVEL_RANK[y.level]);

  let disposition: Disposition = 'routine';
  for (const t of triggered) {
    if (t.level === 'flag' || t.level === 'crisis') continue;
    if (DISPOSITION_ORDER.indexOf(t.level) < DISPOSITION_ORDER.indexOf(disposition)) disposition = t.level;
  }

  const crisisSupport = triggered.some((t) => t.level === 'crisis' || t.id === 'u_suicide_now');
  // Thoughts of self-harm on their own: never routine. Same-day support at least.
  if (crisisSupport && DISPOSITION_ORDER.indexOf(disposition) > DISPOSITION_ORDER.indexOf('urgent_today')) {
    disposition = 'urgent_today';
  }

  return { disposition, triggered, crisisSupport, rulesVersion: RULES_VERSION };
}

/** Booking is never offered for emergencies; for "today" it needs the person to confirm first. */
export function bookingAllowed(d: Disposition): 'yes' | 'after_confirm' | 'no' {
  if (d === 'emergency') return 'no';
  if (d === 'urgent_today') return 'after_confirm';
  return 'yes';
}

/** PHQ-2 / GAD-2 totals (0–6 each), for the clinician only. ≥3 is the usual "worth exploring" cut-off. */
export function mentalHealthScreens(answers: Answers): { phq2?: number; gad2?: number } {
  const n = (k: string) => {
    const v = answers.responses[`mental.${k}`];
    return typeof v === 'string' && /^[0-3]$/.test(v) ? Number(v) : undefined;
  };
  const sum = (a?: number, b?: number) => (a === undefined || b === undefined ? undefined : a + b);
  return { phq2: sum(n('phq_interest'), n('phq_down')), gad2: sum(n('gad_nervous'), n('gad_worry')) };
}

/** Every warning sign the person must answer for their chosen areas (for "all answered" checks). */
export function requiredFlagIds(areas: TriageAreaId[]): string[] {
  return areas.flatMap((a) => AREA_BY_ID[a]?.redFlags.map((f) => f.id) ?? []);
}
