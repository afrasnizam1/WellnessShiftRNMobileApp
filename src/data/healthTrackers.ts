/**
 * Health trackers: what each one records, how to read the numbers, and on-device storage.
 * Readings are saved per account on the phone (AsyncStorage). Ranges follow UK NHS guidance
 * and are general information, not a diagnosis.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type TrackerInput = 'number' | 'bp' | 'scale';
export type Tone = 'good' | 'ok' | 'warn' | 'alert';

export type TrackerReading = {
  id: string;
  ts: number; // epoch ms
  value: number;
  value2?: number; // diastolic for blood pressure
  note?: string;
};

export type TrackerConfig = {
  id: string;
  title: string;
  color: string;
  unit: string;
  input: TrackerInput;
  /** Placeholder / label for the input(s). */
  label: string;
  label2?: string;
  min: number;
  max: number;
  decimals?: number;
  /** For scale trackers: what 1 and 10 mean. */
  scaleLow?: string;
  scaleHigh?: string;
  /** Daily total trackers (hydration, fibre, mindfulness) add readings up per day. */
  dailyGoal?: number;
  quickAdd?: number[];
  about: string;
  ranges: { label: string; detail: string; tone: Tone }[];
  interpret: (r: TrackerReading) => { label: string; tone: Tone; advice?: string } | null;
  tips: string[];
};

const scale = (lowGood: boolean) => (r: TrackerReading) => {
  const v = r.value;
  const good = lowGood ? v <= 3 : v >= 7;
  const bad = lowGood ? v >= 7 : v <= 3;
  return good ? { label: lowGood ? 'Low' : 'Good', tone: 'good' as Tone }
    : bad ? { label: lowGood ? 'High' : 'Low', tone: 'warn' as Tone }
    : { label: 'Moderate', tone: 'ok' as Tone };
};

export const TRACKERS: Record<string, TrackerConfig> = {
  'blood-pressure': {
    id: 'blood-pressure',
    title: 'Blood Pressure',
    color: '#E74C3C',
    unit: 'mmHg',
    input: 'bp',
    label: 'Systolic (top)',
    label2: 'Diastolic (bottom)',
    min: 60,
    max: 260,
    about: 'Blood pressure is written as two numbers: the top (systolic) is the pressure when your heart beats, the bottom (diastolic) is between beats. Measure seated, after 5 minutes of rest, arm supported at heart level. Take two readings a minute apart and log the second.',
    ranges: [
      { label: 'Low', detail: 'Below 90/60', tone: 'warn' },
      { label: 'Healthy', detail: '90/60 up to 120/80', tone: 'good' },
      { label: 'Raised', detail: '120/80 up to 135/85 at home', tone: 'ok' },
      { label: 'High', detail: '135/85 or more at home (140/90 in clinic)', tone: 'warn' },
      { label: 'Very high', detail: '180/120 or more', tone: 'alert' },
    ],
    interpret: ({ value: s, value2: d = 0 }) => {
      if (s >= 180 || d >= 120) return { label: 'Very high', tone: 'alert', advice: 'Re-check after 5 minutes of rest. If it is still this high, contact your GP or NHS 111 today. Call 999 if you also have chest pain, breathlessness, a severe headache, confusion or weakness.' };
      if (s >= 135 || d >= 85) return { label: 'High', tone: 'warn', advice: 'If several readings over a week are this high, book a check with your GP or pharmacy.' };
      if (s >= 120 || d >= 80) return { label: 'Raised', tone: 'ok', advice: 'Slightly above ideal. Less salt, more activity and limiting alcohol help.' };
      if (s < 90 || d < 60) return { label: 'Low', tone: 'warn', advice: 'Low readings are fine if you feel well. Speak to your GP if you feel dizzy or faint.' };
      return { label: 'Healthy', tone: 'good' };
    },
    tips: ['Measure at the same times each day, e.g. morning and evening.', 'Avoid caffeine, smoking and exercise for 30 minutes before.', 'Share a week of readings with your clinician: one reading alone means little.'],
  },
  'heart-rate-tracker': {
    id: 'heart-rate-tracker',
    title: 'Resting Heart Rate',
    color: '#E74C3C',
    unit: 'bpm',
    input: 'number',
    label: 'Beats per minute',
    min: 25,
    max: 220,
    about: 'Your resting heart rate is best measured in the morning before getting up. Count your pulse for 30 seconds and double it, or use your watch. A falling resting heart rate over weeks usually means improving fitness.',
    ranges: [
      { label: 'Below 50', detail: 'Common in fit people; check with a GP if you feel dizzy or faint', tone: 'ok' },
      { label: '50 to 100', detail: 'Typical adult resting range', tone: 'good' },
      { label: 'Above 100 at rest', detail: 'Worth checking if it stays high', tone: 'warn' },
    ],
    interpret: ({ value: v }) => {
      if (v > 120) return { label: 'Very fast at rest', tone: 'alert', advice: 'If this is a resting reading and you feel unwell, short of breath or have chest pain, call 999. Otherwise contact NHS 111.' };
      if (v > 100) return { label: 'Fast', tone: 'warn', advice: 'Caffeine, stress, illness or dehydration can raise it. If it stays above 100 at rest, see your GP.' };
      if (v < 50) return { label: 'Slow', tone: 'ok', advice: 'Normal for many active people. Speak to your GP if you also feel dizzy, faint or very tired.' };
      return { label: 'Typical', tone: 'good' };
    },
    tips: ['Measure at the same time each morning for a fair comparison.', 'A resting rate 5 to 10 bpm above your normal can be an early sign of illness or poor recovery.'],
  },
  'blood-glucose': {
    id: 'blood-glucose',
    title: 'Blood Glucose',
    color: '#C0392B',
    unit: 'mmol/L',
    input: 'number',
    label: 'Reading (mmol/L)',
    min: 1,
    max: 35,
    decimals: 1,
    about: 'For people with diabetes, regular readings show how food, activity and medicines affect your levels. Note whether a reading is before or after a meal. Your diabetes team may give you personal targets: follow those first.',
    ranges: [
      { label: 'Low (hypo)', detail: 'Below 4.0', tone: 'alert' },
      { label: 'Typical target before meals', detail: '4 to 7', tone: 'good' },
      { label: 'Typical target 2 hours after meals', detail: 'Under 8.5 to 9', tone: 'ok' },
      { label: 'High', detail: 'Above 11 repeatedly', tone: 'warn' },
    ],
    interpret: ({ value: v }) => {
      if (v < 4) return { label: 'Low (hypo)', tone: 'alert', advice: 'Treat now with 15 to 20 g of fast sugar (e.g. 200 ml fruit juice or 4 to 5 glucose tablets), re-check after 15 minutes. Call 999 if the person is drowsy, confused or cannot swallow.' };
      if (v >= 15) return { label: 'Very high', tone: 'alert', advice: 'Follow your sick-day rules and check ketones if you have type 1 diabetes. Contact your diabetes team or NHS 111, or call 999 if you are vomiting, breathless or drowsy.' };
      if (v > 11) return { label: 'High', tone: 'warn', advice: 'If readings are often this high, talk to your diabetes team about your plan.' };
      if (v > 7) return { label: 'Above fasting target', tone: 'ok', advice: 'Fine after a meal; above target if this was before eating.' };
      return { label: 'In range', tone: 'good' };
    },
    tips: ['Wash and dry your hands before testing; fruit on your fingers can give a false high.', 'Log what you ate and any exercise in the note to spot patterns.'],
  },
  'hydration-tracker': {
    id: 'hydration-tracker',
    title: 'Hydration',
    color: '#2E86DE',
    unit: 'ml',
    input: 'number',
    label: 'Amount (ml)',
    min: 10,
    max: 3000,
    dailyGoal: 2000,
    quickAdd: [150, 250, 330, 500],
    about: 'The NHS suggests 6 to 8 glasses (about 1.5 to 2 litres) of fluid a day, more in hot weather or when exercising. Water, milk, tea and coffee all count. Pale straw-coloured urine is a good sign you are drinking enough.',
    ranges: [
      { label: 'Daily aim', detail: '1.5 to 2 litres for most adults', tone: 'good' },
      { label: 'Exercise or heat', detail: 'Add about 500 ml per hour of sweaty activity', tone: 'ok' },
    ],
    interpret: () => null,
    tips: ['Keep a bottle in sight: you drink more when it is in front of you.', 'Start the day with a glass of water.', 'Headaches and tiredness are often early signs of low fluids.'],
  },
  'pain-scale': {
    id: 'pain-scale',
    title: 'Pain Diary',
    color: '#E74C3C',
    unit: '/10',
    input: 'scale',
    label: 'Pain right now',
    min: 0,
    max: 10,
    scaleLow: 'No pain',
    scaleHigh: 'Worst imaginable',
    about: 'A pain diary helps you and your clinician see what makes pain better or worse. Log your score and add a note on where it hurts and what you were doing, e.g. "neck, after a stressful meeting" or "back, after gardening".',
    ranges: [
      { label: '0 to 3', detail: 'Mild: you can do most things', tone: 'good' },
      { label: '4 to 6', detail: 'Moderate: it gets in the way', tone: 'ok' },
      { label: '7 to 10', detail: 'Severe: hard to do daily tasks', tone: 'warn' },
    ],
    interpret: scale(true),
    tips: ['Score at the same times each day for useful trends.', 'Note triggers and what helped (heat, massage, a walk, medication).', 'Sudden severe pain, or pain with fever, numbness or weakness, needs medical advice.'],
  },
  'energy-level': {
    id: 'energy-level',
    title: 'Energy Level',
    color: '#E8833A',
    unit: '/10',
    input: 'scale',
    label: 'Energy right now',
    min: 1,
    max: 10,
    scaleLow: 'Exhausted',
    scaleHigh: 'Full of energy',
    about: 'Tracking your energy alongside sleep, food and activity shows what lifts you and what drains you. Log it at similar times each day.',
    ranges: [
      { label: '7 to 10', detail: 'Good energy', tone: 'good' },
      { label: '4 to 6', detail: 'Middling', tone: 'ok' },
      { label: '1 to 3', detail: 'Low energy', tone: 'warn' },
    ],
    interpret: scale(false),
    tips: ['A 10 minute walk and a glass of water often beat a second coffee.', 'Low energy most days for weeks is worth mentioning to your GP.'],
  },
  'sleep-quality-log': {
    id: 'sleep-quality-log',
    title: 'Sleep Quality',
    color: '#5B8CFF',
    unit: '/10',
    input: 'scale',
    label: 'How rested do you feel?',
    min: 1,
    max: 10,
    scaleLow: 'Not at all',
    scaleHigh: 'Fully rested',
    about: 'How rested you feel matters as much as hours slept. Log it each morning and add a note about anything that may have affected your night (late caffeine, alcohol, stress, screens).',
    ranges: [
      { label: '7 to 10', detail: 'Restful', tone: 'good' },
      { label: '4 to 6', detail: 'So-so', tone: 'ok' },
      { label: '1 to 3', detail: 'Poor', tone: 'warn' },
    ],
    interpret: scale(false),
    tips: ['Keep the same wake-up time, even at weekends.', 'Try the Bedtime Wind-Down routine on poor nights.'],
  },
  'mindfulness-tracker': {
    id: 'mindfulness-tracker',
    title: 'Mindful Minutes',
    color: '#A78BFA',
    unit: 'min',
    input: 'number',
    label: 'Minutes practised',
    min: 1,
    max: 240,
    dailyGoal: 10,
    quickAdd: [3, 5, 10, 20],
    about: 'Meditation, breathing exercises and mindful walks all count. Ten minutes a day is a great habit; even 3 minutes helps when stress spikes.',
    ranges: [{ label: 'Daily aim', detail: '10 minutes', tone: 'good' }],
    interpret: () => null,
    tips: ['Attach it to a habit you already have, like after your morning coffee.', 'Consistency matters more than session length.'],
  },
  'fiber-tracker': {
    id: 'fiber-tracker',
    title: 'Fibre',
    color: '#27AE60',
    unit: 'g',
    input: 'number',
    label: 'Fibre (grams)',
    min: 1,
    max: 100,
    dailyGoal: 30,
    quickAdd: [3, 5, 8],
    about: 'UK guidance is 30 g of fibre a day; most people get under 20 g. Good sources: oats (4 g per bowl), a pear or apple with skin (4 to 6 g), beans or lentils (6 to 8 g per half tin), wholemeal bread (2 to 3 g per slice).',
    ranges: [{ label: 'Daily aim', detail: '30 g', tone: 'good' }],
    interpret: () => null,
    tips: ['Increase slowly and drink more water to avoid bloating.', 'Swap white bread, rice and pasta for wholegrain versions.'],
  },
};

/** Old tracker ids that now open one of the trackers above. */
export const TRACKER_ALIASES: Record<string, string> = {
  hydration: 'hydration-tracker',
  'blood-pressure-log': 'blood-pressure',
  'heart-monitoring': 'heart-rate-tracker',
  'resting-heart-rate': 'heart-rate-tracker',
  'diabetes-management': 'blood-glucose',
  'recovery-tracker': 'energy-level',
  'wellness-tracker-tool': 'energy-level',
};

export function getTracker(id: string): TrackerConfig {
  return TRACKERS[TRACKER_ALIASES[id] ?? id] ?? TRACKERS['energy-level'];
}

const key = (uid: string, trackerId: string) => `trackerLog:${uid}:${trackerId}`;

export const trackerStorage = {
  async list(uid: string, trackerId: string): Promise<TrackerReading[]> {
    try {
      const raw = await AsyncStorage.getItem(key(uid, trackerId));
      const items = raw ? (JSON.parse(raw) as TrackerReading[]) : [];
      return items.sort((a, b) => b.ts - a.ts);
    } catch {
      return [];
    }
  },
  async add(uid: string, trackerId: string, reading: Omit<TrackerReading, 'id'>): Promise<TrackerReading[]> {
    const items = await trackerStorage.list(uid, trackerId);
    const next = [{ ...reading, id: `${reading.ts}-${Math.random().toString(36).slice(2, 7)}` }, ...items].slice(0, 1000);
    await AsyncStorage.setItem(key(uid, trackerId), JSON.stringify(next));
    return next;
  },
  async remove(uid: string, trackerId: string, id: string): Promise<TrackerReading[]> {
    const next = (await trackerStorage.list(uid, trackerId)).filter((r) => r.id !== id);
    await AsyncStorage.setItem(key(uid, trackerId), JSON.stringify(next));
    return next;
  },
};

export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Totals per day (newest first) for daily-goal trackers. */
export function dailyTotals(items: TrackerReading[]): { day: string; ts: number; total: number }[] {
  const map = new Map<string, { day: string; ts: number; total: number }>();
  for (const r of items) {
    const k = dayKey(r.ts);
    const cur = map.get(k) ?? { day: k, ts: r.ts, total: 0 };
    cur.total += r.value;
    map.set(k, cur);
  }
  return [...map.values()].sort((a, b) => b.ts - a.ts);
}

export function formatReading(c: TrackerConfig, r: TrackerReading): string {
  if (c.input === 'bp') return `${r.value}/${r.value2 ?? '–'}`;
  const v = c.decimals ? r.value.toFixed(c.decimals) : String(Math.round(r.value));
  return c.unit === '/10' ? `${v}/10` : `${v} ${c.unit}`;
}
