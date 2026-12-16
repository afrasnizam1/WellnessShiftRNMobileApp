/**
 * The patient ↔ clinician promise, worded once and reused on every screen that explains it
 * (welcome, purpose picker, Connect Clinician, clinician onboarding, clinician dashboard).
 */

export const CARE_TAGLINE = "Your care doesn't stop when the appointment ends.";

/** For patients: what linking a clinician gives you. */
export const PATIENT_CARE_VALUE = {
  title: 'Your clinician, between visits',
  intro:
    'If your doctor, physio or therapist uses Wellness Shift, link them with their invite code.',
  points: [
    { icon: 'clipboard-outline', text: 'They send your care plan and the exact exercises, guides and tools to do.' },
    { icon: 'trending-up-outline', text: 'They see how you’re doing between appointments: your wellness score and plan progress.' },
    { icon: 'chatbubbles-outline', text: 'Message them in the app instead of waiting for the next visit.' },
  ],
  footnote:
    'This is support between visits, not a diagnosis or emergency service. No code yet? Everything else in the app works without one.',
} as const;

/** For clinicians: what Wellness Shift does for your practice. */
export const CLINICIAN_CARE_VALUE = {
  title: 'See how patients are doing between appointments',
  intro: 'Wellness Shift keeps your patients on track at home and shows you their progress.',
  steps: [
    { icon: 'qr-code-outline', title: 'Share your invite code', text: 'Patients enter it in the app to link to you.' },
    { icon: 'clipboard-outline', title: 'Send a care plan', text: 'Pick exercises, guides and tools from the Fitness Hub.' },
    { icon: 'pulse-outline', title: 'Follow their progress', text: 'Scores, completed tasks and who needs attention, in one place.' },
  ],
} as const;

/** Exactly what a linked clinician can and can't see (matches the Firestore rules). */
export const CLINICIAN_CAN_SEE = [
  'Your name, email and the profile details you add (such as age, height and weight)',
  'Your wellness score and how it has changed over time',
  'Your care plans and which tasks you’ve completed',
  'Messages you send them',
  'When you were last active in the app',
] as const;

export const CLINICIAN_CANNOT_SEE = [
  'Your daily check-in answers and mood notes',
  'Your habits, personal goals and daily plan',
  'Your Wellness Coach chats',
  'Raw Apple Health / Health Connect data (steps, heart rate, sleep)',
] as const;
