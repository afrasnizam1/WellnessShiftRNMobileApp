/**
 * Symptom questionnaire content: universal emergency check, body areas, warning signs and
 * questions.
 *
 * ⚠️ DRAFT CLINICAL CONTENT. It must be reviewed and signed off by a registered clinician
 * before the feature is switched on for the public (see services/careAccess.ts). Changing any
 * warning sign or its level means bumping RULES_VERSION.
 *
 * Sources used for the warning signs (UK):
 *  - NHS 111 "Call 999 now" list and NHS "When to call 999"; NHS Act FAST (stroke)
 *  - British Heart Foundation: when to call 999 for heart symptoms
 *  - NICE CG150 Headaches in over 12s: features needing investigation or referral
 *  - Neck pain red flags (GPnotebook / NHS RefHelp serious cervical spine conditions)
 *  - National Suspected Cauda Equina Syndrome Pathway (2023) and NHS Scotland serious lumbar
 *    spine conditions
 *  - NHS England: NHS 111 "select mental health option" (option 2) for mental-health crisis
 *  - PHQ-2 and GAD-2 screening questions (free to use)
 *
 * Wording rules: plain language, no diagnoses ("this could be…" is never used), every warning
 * sign is a yes / no / not sure question, and "not sure" counts as "yes".
 */
import type { Question, RedFlag, TriageArea } from './types';

export const RULES_VERSION = '2026-12-21-draft-1';

/** Asked before anything else, whatever the problem. Any tick → emergency. */
export const UNIVERSAL_EMERGENCY: RedFlag[] = [
  {
    id: 'u_chest',
    text: 'Chest pain, pressure, heaviness, tightness or squeezing across the chest',
    hint: 'Including pain that spreads to your arm, neck, jaw, back or stomach, or that comes with feeling sick or sweaty',
    level: 'emergency',
  },
  {
    id: 'u_stroke',
    text: 'Signs of a stroke',
    hint: 'Face drooping on one side, can’t hold both arms up, or difficulty speaking',
    level: 'emergency',
  },
  {
    id: 'u_breathing',
    text: 'Severe difficulty breathing',
    hint: 'Gasping, not being able to get words out, choking, or lips turning blue',
    level: 'emergency',
  },
  { id: 'u_bleeding', text: 'Heavy bleeding that won’t stop', level: 'emergency' },
  {
    id: 'u_collapse',
    text: 'Passing out, a fit that won’t stop, or being very confused or hard to wake',
    level: 'emergency',
  },
  {
    id: 'u_allergy',
    text: 'A severe allergic reaction',
    hint: 'Swelling of the lips, mouth, throat or tongue, or trouble breathing',
    level: 'emergency',
  },
  {
    id: 'u_injury',
    text: 'A serious injury',
    hint: 'For example a car accident, a fall from height, or a head injury with being sick or confused',
    level: 'emergency',
  },
  {
    id: 'u_suicide_now',
    text: 'Thoughts of ending your life that you feel you might act on now',
    level: 'emergency',
    advice:
      'You don’t have to go through this alone. Call 999 or go to A&E now. You can also call NHS 111 and choose option 2, or Samaritans on 116 123, any time.',
  },
];

/** Asked for every area, after its warning signs. Keys are stored as `common.<id>`. */
export const COMMON_QUESTIONS: Question[] = [
  {
    id: 'started',
    kind: 'single',
    text: 'When did this start?',
    options: [
      { id: 'lt1w', label: 'Less than a week ago' },
      { id: '1to6w', label: '1 to 6 weeks ago' },
      { id: '6to12w', label: '6 to 12 weeks ago' },
      { id: 'gt3m', label: 'More than 3 months ago' },
    ],
  },
  {
    id: 'onset',
    kind: 'single',
    text: 'How did it start?',
    options: [
      { id: 'injury', label: 'After an injury, fall or strain' },
      { id: 'sudden', label: 'Suddenly, for no clear reason' },
      { id: 'gradual', label: 'Gradually' },
      { id: 'unsure', label: 'I’m not sure' },
    ],
  },
  {
    id: 'trend',
    kind: 'single',
    text: 'Is it getting better or worse?',
    options: [
      { id: 'better', label: 'Getting better' },
      { id: 'same', label: 'About the same' },
      { id: 'worse', label: 'Getting worse' },
      { id: 'varies', label: 'It comes and goes' },
    ],
  },
  { id: 'severity', kind: 'scale', text: 'How bad is it right now?', minLabel: '0 · none', maxLabel: '10 · worst imaginable' },
  {
    id: 'impact',
    kind: 'scale',
    text: 'How much does it affect your daily life?',
    hint: 'Work, sleep, exercise, looking after yourself or others',
    minLabel: '0 · not at all',
    maxLabel: '10 · completely',
  },
  {
    id: 'tried',
    kind: 'multi',
    text: 'What have you tried so far?',
    optional: true,
    options: [
      { id: 'rest', label: 'Rest' },
      { id: 'painkillers', label: 'Painkillers from a pharmacy' },
      { id: 'prescribed', label: 'Prescribed medicine' },
      { id: 'exercise', label: 'Exercises or stretches' },
      { id: 'physio', label: 'Physiotherapy' },
      { id: 'gp', label: 'Seen a GP' },
      { id: 'nothing', label: 'Nothing yet' },
    ],
  },
  {
    id: 'goal',
    kind: 'text',
    text: 'What would you most like help with?',
    placeholder: 'For example: sleep through the night, get back to the gym, work without pain',
    optional: true,
  },
];

const SIDE: Question = {
  id: 'side',
  kind: 'single',
  text: 'Which side?',
  options: [
    { id: 'left', label: 'Left' },
    { id: 'right', label: 'Right' },
    { id: 'both', label: 'Both' },
    { id: 'middle', label: 'Middle / not one side' },
  ],
};

const MSK_WORSE: Question = {
  id: 'worse_with',
  kind: 'multi',
  text: 'What makes it worse?',
  optional: true,
  options: [
    { id: 'moving', label: 'Moving it' },
    { id: 'sitting', label: 'Sitting for a long time' },
    { id: 'desk', label: 'Desk or screen work' },
    { id: 'lifting', label: 'Lifting or carrying' },
    { id: 'lying', label: 'Lying down / at night' },
    { id: 'stress', label: 'Stress' },
    { id: 'morning', label: 'Stiff in the morning' },
  ],
};

export const TRIAGE_AREAS: TriageArea[] = [
  {
    id: 'neck',
    label: 'Neck, shoulders & upper back',
    examples: 'Neck pain, tight shoulders, tension, stiffness',
    icon: 'body-outline',
    redFlags: [
      {
        id: 'neck_trauma',
        text: 'Did the pain start after an accident or fall, and is it in the middle of your neck?',
        level: 'emergency',
        advice: 'Neck pain after an accident or fall needs checking in A&E today. Try not to move your neck more than you need to.',
      },
      {
        id: 'neck_cord',
        text: 'Have you noticed new clumsy hands, numbness or weakness in both arms or legs, or unsteady walking?',
        level: 'emergency',
        advice: 'New problems with your hands, both arms or legs, or your walking need checking in A&E today.',
      },
      { id: 'neck_blackouts', text: 'Do you get dizziness, blackouts or sudden falls with it?', level: 'urgent_today' },
      { id: 'neck_fever', text: 'Do you have a fever, or feel very unwell with it?', level: 'urgent_today' },
      { id: 'neck_cancer', text: 'Have you ever had cancer?', level: 'urgent_today' },
      { id: 'neck_weight', text: 'Have you lost weight recently without trying?', level: 'urgent_today' },
      {
        id: 'neck_constant',
        text: 'Is the pain constant and getting worse, including at night or when resting?',
        level: 'urgent_today',
      },
      {
        id: 'neck_arm_nerve',
        text: 'Do you have pins and needles, numbness or shooting pain down one arm?',
        level: 'flag',
      },
    ],
    questions: [SIDE, MSK_WORSE],
  },
  {
    id: 'back',
    label: 'Lower back',
    examples: 'Back pain, sciatica, stiffness',
    icon: 'accessibility-outline',
    redFlags: [
      {
        id: 'back_bladder',
        text: 'Have you had new problems controlling your bladder or bowels, or not been able to pee?',
        level: 'emergency',
        advice: 'With back pain, new bladder or bowel problems need checking in A&E straight away.',
      },
      {
        id: 'back_saddle',
        text: 'Do you have numbness around your genitals, back passage or inner thighs?',
        level: 'emergency',
        advice: 'With back pain, numbness in these areas needs checking in A&E straight away.',
      },
      {
        id: 'back_both_legs',
        text: 'Do you have new pain, numbness or weakness in both legs?',
        level: 'emergency',
        advice: 'With back pain, new symptoms in both legs need checking in A&E straight away.',
      },
      { id: 'back_sexual', text: 'Have you had new problems with sexual function?', level: 'emergency' },
      { id: 'back_fever', text: 'Do you have a fever, or feel very unwell with it?', level: 'urgent_today' },
      {
        id: 'back_immune',
        text: 'Do you have a weakened immune system, or have you ever injected drugs?',
        level: 'urgent_today',
      },
      { id: 'back_cancer', text: 'Have you ever had cancer?', level: 'urgent_today' },
      { id: 'back_weight', text: 'Have you lost weight recently without trying?', level: 'urgent_today' },
      {
        id: 'back_fracture',
        text: 'Did severe pain in the middle of your back start suddenly, and ease when you lie down?',
        level: 'urgent_today',
      },
      { id: 'back_trauma', text: 'Did it start after a significant fall or accident?', level: 'urgent_today' },
      { id: 'back_one_leg', text: 'Does pain, numbness or tingling go down one leg?', level: 'flag' },
    ],
    questions: [SIDE, MSK_WORSE],
  },
  {
    id: 'joints',
    label: 'Joints & muscles',
    examples: 'Shoulder, elbow, wrist, hip, knee, ankle, tight muscles',
    icon: 'walk-outline',
    redFlags: [
      {
        id: 'joint_hot',
        text: 'Is a joint hot, red and swollen, and do you feel feverish or unwell?',
        level: 'urgent_today',
        advice: 'A hot, swollen joint with a fever needs checking today. Call NHS 111 or your GP now.',
      },
      {
        id: 'joint_deformity',
        text: 'After an injury, does it look out of shape, or can you not put weight on it or use it?',
        level: 'urgent_today',
        advice: 'Go to an urgent treatment centre or A&E today to have it checked.',
      },
      {
        id: 'joint_calf',
        text: 'Is one calf swollen, warm, red or painful?',
        level: 'urgent_today',
        advice: 'A swollen, painful calf needs checking today. Call NHS 111 or your GP now. If you also get chest pain or feel breathless, call 999.',
      },
      { id: 'joint_locking', text: 'Does the joint lock, catch or give way?', level: 'flag' },
    ],
    questions: [
      {
        id: 'where',
        kind: 'multi',
        text: 'Where is it?',
        options: [
          { id: 'shoulder', label: 'Shoulder' },
          { id: 'elbow', label: 'Elbow' },
          { id: 'wrist', label: 'Wrist or hand' },
          { id: 'hip', label: 'Hip' },
          { id: 'knee', label: 'Knee' },
          { id: 'ankle', label: 'Ankle or foot' },
          { id: 'muscles', label: 'Muscles in general' },
        ],
      },
      SIDE,
      MSK_WORSE,
    ],
  },
  {
    id: 'nerves',
    label: 'Nerve symptoms',
    examples: 'Numbness, tingling, pins and needles, shooting or burning pain, weakness',
    icon: 'flash-outline',
    redFlags: [
      {
        id: 'nerve_sudden',
        text: 'Did weakness or numbness of your face, arm or leg come on suddenly?',
        level: 'emergency',
        advice: 'Sudden weakness or numbness can be a sign of a stroke. Call 999 now.',
      },
      {
        id: 'nerve_spreading',
        text: 'Is weakness spreading quickly, for example up both legs?',
        level: 'emergency',
      },
      {
        id: 'nerve_bladder',
        text: 'Have you had new problems controlling your bladder or bowels?',
        level: 'emergency',
      },
      {
        id: 'nerve_worsening',
        text: 'Is weakness getting worse, for example dropping things or your foot catching?',
        level: 'urgent_today',
      },
      {
        id: 'nerve_constant',
        text: 'Is the numbness or pins and needles there all the time?',
        level: 'flag',
      },
    ],
    questions: [
      { id: 'where', kind: 'text', text: 'Where do you feel it?', placeholder: 'For example: right arm down to my thumb' },
      {
        id: 'feels_like',
        kind: 'multi',
        text: 'What does it feel like?',
        options: [
          { id: 'tingling', label: 'Pins and needles / tingling' },
          { id: 'numb', label: 'Numbness' },
          { id: 'burning', label: 'Burning' },
          { id: 'shooting', label: 'Shooting or electric' },
          { id: 'weak', label: 'Weakness' },
        ],
      },
    ],
  },
  {
    id: 'headache',
    label: 'Headaches',
    examples: 'Tension headaches, migraines, head pain',
    icon: 'pulse-outline',
    redFlags: [
      {
        id: 'head_thunderclap',
        text: 'Did a severe headache come on suddenly and reach its worst within 5 minutes?',
        level: 'emergency',
        advice: 'A sudden, severe headache needs checking straight away. Call 999 or go to A&E now.',
      },
      {
        id: 'head_meningitis',
        text: 'Do you have a headache with a fever and a stiff neck, or a rash that doesn’t fade when you press a glass on it?',
        level: 'emergency',
      },
      {
        id: 'head_neuro',
        text: 'With the headache, do you have new weakness, numbness, confusion, drowsiness or a change in personality?',
        level: 'emergency',
      },
      { id: 'head_fever', text: 'Is it getting worse, and do you have a fever?', level: 'urgent_today' },
      { id: 'head_injury', text: 'Have you hit your head in the last 3 months?', level: 'urgent_today' },
      {
        id: 'head_triggers',
        text: 'Is it brought on by coughing, sneezing, straining or exercise?',
        level: 'urgent_today',
      },
      {
        id: 'head_posture',
        text: 'Does it change a lot when you stand up or lie down?',
        level: 'urgent_today',
      },
      {
        id: 'head_gca',
        text: 'Are you over 50, with scalp tenderness or jaw pain when you chew?',
        level: 'urgent_today',
        advice: 'This needs checking today, as it can affect your eyesight. Call NHS 111 or your GP now.',
      },
      {
        id: 'head_eye',
        text: 'Do you have a painful red eye or blurred vision with it?',
        level: 'urgent_today',
      },
      { id: 'head_vomiting', text: 'Are you being sick for no other reason?', level: 'urgent_today' },
      {
        id: 'head_change',
        text: 'Is this very different from headaches you usually get?',
        level: 'gp_soon',
      },
    ],
    questions: [
      {
        id: 'how_often',
        kind: 'single',
        text: 'How often do you get them?',
        options: [
          { id: 'once', label: 'Just this once' },
          { id: 'monthly', label: 'A few times a month' },
          { id: 'weekly', label: 'Most weeks' },
          { id: 'daily', label: 'Most days' },
        ],
      },
    ],
  },
  {
    id: 'chest',
    label: 'Heart & chest',
    examples: 'Palpitations, chest discomfort, swollen ankles',
    icon: 'heart-outline',
    redFlags: [
      {
        id: 'chest_pain',
        text: 'Do you have chest pain or discomfort now, or did you have it in the last few hours?',
        level: 'emergency',
        advice: 'Chest pain can be a sign of a heart attack. Call 999 now.',
      },
      {
        id: 'chest_palp_faint',
        text: 'Do you get a racing or pounding heart with fainting, chest pain or breathlessness?',
        level: 'emergency',
      },
      {
        id: 'chest_failure',
        text: 'Are your ankles newly swollen, and are you breathless when lying flat?',
        level: 'urgent_today',
      },
      { id: 'chest_palpitations', text: 'Do you notice your heart racing, fluttering or skipping beats?', level: 'flag' },
    ],
    questions: [],
  },
  {
    id: 'breathing',
    label: 'Breathing & cough',
    examples: 'Breathlessness, cough, wheeze',
    icon: 'cloud-outline',
    redFlags: [
      { id: 'breath_blood', text: 'Are you coughing up blood?', level: 'urgent_today' },
      { id: 'breath_worse', text: 'Has your breathing been getting worse over the last few days?', level: 'urgent_today' },
      { id: 'breath_fever', text: 'Do you have a high temperature and feel breathless?', level: 'urgent_today' },
      { id: 'breath_3weeks', text: 'Have you had a cough for more than 3 weeks?', level: 'gp_soon' },
    ],
    questions: [],
  },
  {
    id: 'stomach',
    label: 'Stomach & bowels',
    examples: 'Tummy pain, indigestion, bowel changes',
    icon: 'nutrition-outline',
    redFlags: [
      {
        id: 'gut_blood_vomit',
        text: 'Are you being sick with blood, or what looks like coffee grounds?',
        level: 'emergency',
      },
      { id: 'gut_black', text: 'Are your poos black and sticky, like tar?', level: 'emergency' },
      { id: 'gut_severe', text: 'Did severe tummy pain start suddenly?', level: 'emergency' },
      { id: 'gut_blood', text: 'Is there blood in your poo?', level: 'urgent_today' },
      { id: 'gut_fluids', text: 'Have you not kept fluids down for more than 24 hours?', level: 'urgent_today' },
      { id: 'gut_jaundice', text: 'Have your skin or the whites of your eyes turned yellow?', level: 'urgent_today' },
      { id: 'gut_swallow', text: 'Do you have difficulty swallowing?', level: 'gp_soon' },
      { id: 'gut_change', text: 'Have your bowel habits changed for more than 3 weeks?', level: 'gp_soon' },
    ],
    questions: [],
  },
  {
    id: 'urinary',
    label: 'Bladder & kidneys',
    examples: 'Pain peeing, peeing often, kidney pain',
    icon: 'water-outline',
    redFlags: [
      { id: 'uri_retention', text: 'Are you unable to pee at all?', level: 'emergency', advice: 'Go to A&E now.' },
      {
        id: 'uri_kidney',
        text: 'Do you have pain in your side or back, under your ribs, with a fever or shivering?',
        level: 'urgent_today',
      },
      { id: 'uri_blood', text: 'Have you seen blood in your pee?', level: 'gp_soon' },
    ],
    questions: [],
  },
  {
    id: 'skin',
    label: 'Skin',
    examples: 'Rashes, moles, wounds, itching',
    icon: 'hand-left-outline',
    redFlags: [
      {
        id: 'skin_glass',
        text: 'Do you have a rash that doesn’t fade when you press a glass on it, and feel unwell?',
        level: 'emergency',
      },
      {
        id: 'skin_spreading',
        text: 'Is an area of skin red, hot and painful, spreading quickly, with a fever?',
        level: 'urgent_today',
      },
      {
        id: 'skin_mole',
        text: 'Has a mole changed size, shape or colour, or started bleeding?',
        level: 'gp_soon',
      },
    ],
    questions: [],
  },
  {
    id: 'mental',
    label: 'Stress, mood & anxiety',
    examples: 'Stress, tension, low mood, worry, panic',
    icon: 'cloudy-outline',
    redFlags: [
      {
        id: 'mh_self_harm',
        text: 'Have you had thoughts of harming yourself or ending your life?',
        level: 'crisis',
        advice:
          'Thank you for telling us. If you feel you might act on these thoughts, call 999 or go to A&E now. You can talk to someone any time: NHS 111 option 2 (mental health), or Samaritans on 116 123.',
      },
      {
        id: 'mh_reality',
        text: 'Are you hearing or seeing things others don’t, or feeling out of touch with reality?',
        level: 'urgent_today',
        advice: 'Please get support today. Call NHS 111 and choose option 2 for mental health.',
      },
      {
        id: 'mh_cope',
        text: 'Are you struggling to look after yourself, for example eating, washing or getting out of bed?',
        level: 'urgent_today',
      },
    ],
    questions: [
      // PHQ-2 and GAD-2 (screening only; scored for the clinician, never shown as a diagnosis)
      ...(['phq_interest', 'phq_down', 'gad_nervous', 'gad_worry'] as const).map((id) => ({
        id,
        kind: 'single' as const,
        text: {
          phq_interest: 'Over the last 2 weeks, how often have you had little interest or pleasure in doing things?',
          phq_down: 'Over the last 2 weeks, how often have you felt down, depressed or hopeless?',
          gad_nervous: 'Over the last 2 weeks, how often have you felt nervous, anxious or on edge?',
          gad_worry: 'Over the last 2 weeks, how often have you not been able to stop or control worrying?',
        }[id],
        options: [
          { id: '0', label: 'Not at all' },
          { id: '1', label: 'Several days' },
          { id: '2', label: 'More than half the days' },
          { id: '3', label: 'Nearly every day' },
        ],
      })),
      {
        id: 'body',
        kind: 'multi',
        text: 'Do you notice stress in your body?',
        optional: true,
        options: [
          { id: 'tension', label: 'Tight neck or shoulders' },
          { id: 'jaw', label: 'Clenched jaw' },
          { id: 'headaches', label: 'Headaches' },
          { id: 'sleep', label: 'Poor sleep' },
          { id: 'stomach', label: 'Upset stomach' },
        ],
      },
    ],
  },
  {
    id: 'sleep',
    label: 'Sleep',
    examples: 'Trouble sleeping, waking tired, snoring',
    icon: 'moon-outline',
    redFlags: [
      { id: 'sleep_driving', text: 'Do you fall asleep without meaning to, for example while driving?', level: 'gp_soon' },
      { id: 'sleep_apnoea', text: 'Has anyone noticed you stop breathing or gasp while asleep?', level: 'gp_soon' },
    ],
    questions: [
      {
        id: 'problem',
        kind: 'multi',
        text: 'What’s the problem?',
        options: [
          { id: 'falling', label: 'Falling asleep' },
          { id: 'waking', label: 'Waking in the night' },
          { id: 'early', label: 'Waking too early' },
          { id: 'tired', label: 'Tired in the day' },
          { id: 'pain', label: 'Pain keeps me awake' },
        ],
      },
    ],
  },
  {
    id: 'womens',
    label: 'Women’s health',
    examples: 'Periods, pelvic pain, menopause, pregnancy',
    icon: 'woman-outline',
    redFlags: [
      {
        id: 'wh_pregnant_bleed',
        text: 'Are you, or could you be, pregnant, with bleeding or severe tummy pain?',
        level: 'emergency',
      },
      {
        id: 'wh_heavy',
        text: 'Are you bleeding so heavily you soak a pad or tampon every hour, or feel faint?',
        level: 'urgent_today',
      },
      { id: 'wh_postmeno', text: 'Have you had bleeding after the menopause?', level: 'gp_soon' },
    ],
    questions: [],
  },
  {
    id: 'general',
    label: 'Feeling unwell or tired',
    examples: 'Fever, tiredness, weight changes, something else',
    icon: 'thermometer-outline',
    redFlags: [
      {
        id: 'gen_sepsis',
        text: 'Do you have any of: slurred speech or confusion, extreme shivering or muscle pain, no pee all day, very fast breathing, or blotchy, blue or very pale skin?',
        level: 'emergency',
        advice: 'These can be signs of sepsis. Call 999 or go to A&E now.',
      },
      { id: 'gen_fever3', text: 'Have you had a high temperature for more than 3 days?', level: 'urgent_today' },
      { id: 'gen_weight', text: 'Have you lost weight without trying?', level: 'gp_soon' },
      { id: 'gen_sweats', text: 'Do you have drenching sweats at night?', level: 'gp_soon' },
      { id: 'gen_tired', text: 'Have you felt very tired for more than 4 weeks?', level: 'flag' },
    ],
    questions: [{ id: 'describe', kind: 'text', text: 'Tell us what’s going on', placeholder: 'Describe how you feel' }],
  },
];

export const AREA_BY_ID = Object.fromEntries(TRIAGE_AREAS.map((a) => [a.id, a])) as Record<TriageArea['id'], TriageArea>;

/** People can pick up to this many areas in one assessment. */
export const MAX_AREAS = 3;

/** Plain-language result text, by disposition. */
export const DISPOSITION_COPY = {
  emergency: {
    title: 'Get help now',
    body: 'Based on your answers, you need medical help straight away. Call 999 or go to A&E now. Don’t wait for an online appointment.',
  },
  urgent_today: {
    title: 'Get help today',
    body: 'Based on your answers, you should speak to someone today. Call NHS 111, or ask your GP for a same-day appointment. If you get worse, call 999.',
  },
  gp_soon: {
    title: 'See your GP soon',
    body: 'Some of your answers are worth checking with your GP in the next few days. You can still book an assessment with a clinician here.',
  },
  routine: {
    title: 'Book a video assessment',
    body: 'Your answers don’t show any warning signs that need help elsewhere first. A clinician can assess you on a short video call and agree a plan with you.',
  },
} as const;
