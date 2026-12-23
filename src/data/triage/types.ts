/**
 * Types for the symptom questionnaire ("Get assessed").
 *
 * The questionnaire gathers information for a clinician and screens for warning signs that
 * need help elsewhere first. It never gives a diagnosis. Every clinical decision is made by a
 * registered clinician on the video assessment.
 */

/** What the answers mean for the next step, most urgent first. */
export type Disposition =
  /** Call 999 or go to A&E now. Booking is not offered. */
  | 'emergency'
  /** Get help today: NHS 111, a GP same-day appointment or an urgent treatment centre. */
  | 'urgent_today'
  /** Book to see a GP soon (days, not weeks). A Wellness Shift assessment can still help. */
  | 'gp_soon'
  /** Book a video assessment with a clinician. */
  | 'routine';

export const DISPOSITION_ORDER: Disposition[] = ['emergency', 'urgent_today', 'gp_soon', 'routine'];

/**
 * How serious a warning sign is:
 * - emergency / urgent_today / gp_soon set the disposition
 * - flag does not change it, but is highlighted for the clinician
 * - crisis adds mental-health crisis support (NHS 111 option 2, Samaritans)
 */
export type RedFlagLevel = 'emergency' | 'urgent_today' | 'gp_soon' | 'flag' | 'crisis';

export type RedFlag = {
  id: string;
  /** Plain-language question, answered yes / no / not sure. */
  text: string;
  /** Optional extra line under the question. */
  hint?: string;
  level: RedFlagLevel;
  /** Shown on the result screen when this is answered yes or not sure. */
  advice?: string;
};

export type ChoiceOption = { id: string; label: string };

export type Question =
  | { id: string; kind: 'single'; text: string; hint?: string; options: ChoiceOption[]; optional?: boolean }
  | { id: string; kind: 'multi'; text: string; hint?: string; options: ChoiceOption[]; optional?: boolean }
  | { id: string; kind: 'scale'; text: string; hint?: string; minLabel: string; maxLabel: string; optional?: boolean }
  | { id: string; kind: 'text'; text: string; hint?: string; placeholder?: string; optional?: boolean };

export type TriageAreaId =
  | 'neck' | 'back' | 'joints' | 'nerves' | 'headache' | 'chest' | 'breathing' | 'stomach'
  | 'urinary' | 'skin' | 'mental' | 'sleep' | 'womens' | 'general';

export type TriageArea = {
  id: TriageAreaId;
  label: string;
  /** Short examples under the label. */
  examples: string;
  /** Ionicons name. */
  icon: string;
  /** Asked first for this area. */
  redFlags: RedFlag[];
  /** Area-specific questions, asked after the common ones. */
  questions: Question[];
};

/** yes / no / not sure for red flags. "Not sure" is treated like "yes" (the safe side). */
export type FlagAnswer = 'yes' | 'no' | 'unsure';

export type Answers = {
  /** Universal emergency check: ids ticked (empty = none of these). */
  emergencyCheck: string[];
  areas: TriageAreaId[];
  /** Red flag answers by red flag id. */
  flags: Record<string, FlagAnswer>;
  /** Other answers by `${areaId}.${questionId}` or `common.${questionId}`. */
  responses: Record<string, string | string[] | number>;
};

export type TriageResult = {
  disposition: Disposition;
  /** Red flags answered yes / not sure, most serious first (for the patient and clinician). */
  triggered: (RedFlag & { areaId: TriageAreaId | 'universal'; answer: FlagAnswer })[];
  /** Mental-health crisis support should be shown. */
  crisisSupport: boolean;
  /** Version of the rules, stored with every assessment. */
  rulesVersion: string;
};
