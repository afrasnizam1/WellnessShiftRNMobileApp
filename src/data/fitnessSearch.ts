/**
 * Fitness Hub search. Understands everyday words ("tight shoulders when stressed",
 * "hip", "leg cramps", "brain", "joints") as well as module titles:
 *  - synonyms map lay terms, body parts and UK/US spellings onto the words modules use
 *  - every module is indexed on its title, subtitle, tags AND the text of its content
 *  - small typos are tolerated ("sholder", "anxeity")
 * Results are ranked: title hits first, then tags, then matches inside the content.
 */
import type { FitnessModule } from '../types';
import { FITNESS_MODULES, hubSectionFor } from './fitnessData';
import { getRichHealthEducation } from './healthEducationResolver';
import { GUIDED_PROGRAMS } from './guidedProgramContent';
import { BRAIN_GAMES } from './brainGameContent';

/** Each key expands to the words that should count as a match for it. */
const SYNONYMS: Record<string, string[]> = {
  // body parts
  neck: ['neck', 'cervical', 'trapezius', 'skull', 'tension'],
  shoulder: ['shoulder', 'shoulders', 'rotator', 'trapezius', 'frozen', 'shoulder blade'],
  back: ['back', 'spine', 'spinal', 'lumbar', 'thoracic', 'sciatica', 'posture'],
  upper: ['upper', 'thoracic', 'shoulder blade'],
  lower: ['lower', 'lumbar', 'sciatica'],
  hip: ['hip', 'hips', 'glute', 'glutes', 'groin', 'buttock', 'sciatica', 'pelvic'],
  leg: ['leg', 'legs', 'calf', 'calves', 'thigh', 'hamstring', 'quad', 'shin', 'knee', 'cramp', 'cramps', 'sciatica'],
  calf: ['calf', 'calves', 'cramp', 'achilles'],
  knee: ['knee', 'knees', 'patella', 'acl', 'meniscus', 'runner'],
  foot: ['foot', 'feet', 'heel', 'plantar', 'ankle', 'achilles', 'toe'],
  ankle: ['ankle', 'sprain', 'achilles'],
  hand: ['hand', 'hands', 'wrist', 'finger', 'fingers', 'carpal', 'grip'],
  wrist: ['wrist', 'carpal', 'typing', 'hand'],
  elbow: ['elbow', 'tennis elbow'],
  jaw: ['jaw', 'teeth', 'grinding', 'clenching', 'tmj', 'tmd'],
  head: ['head', 'headache', 'migraine', 'skull', 'brain'],
  brain: ['brain', 'memory', 'focus', 'cognitive', 'concentration', 'fog', 'mind', 'mental', 'neuro'],
  heart: ['heart', 'cardio', 'cardiac', 'cardiovascular', 'pulse', 'blood pressure', 'cholesterol', 'arrhythmia'],
  lung: ['lung', 'lungs', 'breathing', 'respiratory', 'breath', 'asthma', 'airways'],
  stomach: ['stomach', 'gut', 'digestion', 'digestive', 'ibs', 'reflux', 'bloating', 'constipation', 'diarrhoea'],
  skin: ['skin', 'eczema', 'psoriasis', 'rash', 'dermatology'],
  eye: ['eye', 'eyes', 'vision', 'screen', 'sight'],
  joint: ['joint', 'joints', 'arthritis', 'osteoarthritis', 'rheumatoid', 'stiffness', 'stiff', 'gout'],
  muscle: ['muscle', 'muscles', 'knot', 'knots', 'tight', 'tension', 'soreness', 'sore', 'cramp', 'strain', 'massage'],
  bone: ['bone', 'bones', 'osteoporosis', 'skeleton', 'fracture'],
  // feelings and symptoms
  tight: ['tight', 'tightness', 'tension', 'tense', 'stiff', 'stiffness', 'knot', 'knots', 'massage'],
  stiff: ['stiff', 'stiffness', 'tight', 'mobility', 'flexibility'],
  massage: ['massage', 'self-massage', 'foam', 'roll', 'release', 'knot'],
  pain: ['pain', 'ache', 'aches', 'aching', 'sore', 'hurt', 'hurts', 'agony'],
  ache: ['ache', 'aches', 'aching', 'pain', 'sore'],
  stress: ['stress', 'stressed', 'tension', 'anxiety', 'calm', 'relax', 'relaxation', 'overwhelm', 'cortisol', 'burnout'],
  anxiety: ['anxiety', 'anxious', 'panic', 'worry', 'nervous', 'calm', 'breathing'],
  calm: ['calm', 'relax', 'relaxation', 'breathing', 'meditation', 'mindfulness', 'stress'],
  sad: ['depression', 'mood', 'low', 'sad', 'grief'],
  mood: ['mood', 'depression', 'anxiety', 'low', 'happiness'],
  tired: ['tired', 'fatigue', 'exhausted', 'energy', 'sleep', 'fog'],
  energy: ['energy', 'fatigue', 'tired'],
  sleep: ['sleep', 'insomnia', 'nap', 'bedtime', 'rest', 'apnoea', 'circadian'],
  memory: ['memory', 'recall', 'forgetful', 'brain', 'fog'],
  focus: ['focus', 'attention', 'concentration', 'adhd', 'fog'],
  headache: ['headache', 'migraine', 'head'],
  dizzy: ['dizzy', 'dizziness', 'balance', 'vertigo', 'falls'],
  cramp: ['cramp', 'cramps', 'spasm'],
  injury: ['injury', 'injuries', 'sprain', 'strain', 'rehab', 'recovery', 'sports'],
  // health topics
  bp: ['blood pressure', 'hypertension'],
  pressure: ['pressure', 'hypertension'],
  sugar: ['sugar', 'glucose', 'diabetes', 'insulin', 'prediabetes'],
  diabetes: ['diabetes', 'glucose', 'sugar', 'insulin', 'prediabetes'],
  weight: ['weight', 'obesity', 'bmi', 'calories', 'calorie', 'body fat', 'metabolic'],
  diet: ['diet', 'nutrition', 'food', 'meal', 'meals', 'eating', 'protein', 'macros'],
  food: ['food', 'meal', 'meals', 'nutrition', 'diet', 'eating'],
  water: ['water', 'hydration', 'drink', 'fluids'],
  period: ['period', 'periods', 'menstrual', 'cycle', 'pcos', 'endometriosis'],
  pregnant: ['pregnancy', 'pregnant', 'natal', 'postpartum'],
  menopause: ['menopause', 'perimenopause', 'hot flushes'],
  smoking: ['smoking', 'smoke', 'cigarettes', 'vaping', 'quit'],
  alcohol: ['alcohol', 'drinking', 'drink'],
  // activity
  run: ['run', 'running', 'runner', 'jog', 'jogging'],
  walk: ['walk', 'walking', 'steps'],
  gym: ['gym', 'workout', 'workouts', 'strength', 'training', 'exercise', 'weights'],
  exercise: ['exercise', 'workout', 'training', 'fitness', 'movement'],
  stretch: ['stretch', 'stretching', 'flexibility', 'mobility', 'yoga'],
  yoga: ['yoga', 'pilates', 'stretch'],
  breathe: ['breathe', 'breathing', 'breath'],
  meditate: ['meditate', 'meditation', 'mindfulness', 'mindful'],
  game: ['game', 'games', 'puzzle', 'brain', 'play'],
  posture: ['posture', 'desk', 'ergonomics', 'sitting', 'computer'],
  desk: ['desk', 'posture', 'ergonomics', 'computer', 'screen', 'typing'],
  calculator: ['calculator', 'calculate', 'bmi', 'bmr', 'tdee'],
  track: ['track', 'tracker', 'log', 'logging'],
  '3d': ['3d', 'hologram', 'anatomy'],
  anatomy: ['anatomy', 'hologram', 'organ', '3d'],
};

/** Plural and UK/US spelling variants folded onto one form before matching. */
const NORMALISE: Record<string, string> = {
  shoulders: 'shoulder', legs: 'leg', hips: 'hip', knees: 'knee', feet: 'foot', ankles: 'ankle',
  hands: 'hand', wrists: 'wrist', joints: 'joint', muscles: 'muscle', bones: 'bone', eyes: 'eye',
  lungs: 'lung', aches: 'ache', aching: 'ache', achy: 'ache', painful: 'pain', pains: 'pain', hurts: 'pain', hurt: 'pain', sore: 'pain',
  stressed: 'stress', stressful: 'stress', anxious: 'anxiety', worried: 'anxiety', tense: 'tight', tension: 'tight', tightness: 'tight', knots: 'tight', knot: 'tight',
  stiffness: 'stiff', headaches: 'headache', migraines: 'headache', cramps: 'cramp', cramping: 'cramp',
  sleeping: 'sleep', insomnia: 'sleep', tiredness: 'tired', exhausted: 'tired', fatigue: 'tired',
  running: 'run', jogging: 'run', walking: 'walk', stretches: 'stretch', stretching: 'stretch', breathing: 'breathe',
  meditation: 'meditate', games: 'game', puzzles: 'game', depressed: 'sad', depression: 'sad', low: 'sad',
  fiber: 'fibre', anemia: 'anaemia', diarrhea: 'diarrhoea', apnea: 'apnoea', aging: 'ageing', pediatric: 'paediatric',
  hypertension: 'bp', massages: 'massage', calves: 'calf', glutes: 'hip', thighs: 'leg', hamstrings: 'leg',
  tummy: 'stomach', belly: 'stomach', gut: 'stomach', bloated: 'stomach', bloating: 'stomach',
};

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'the', 'my', 'me', 'i', 'im', "i'm", 'is', 'are', 'am', 'to', 'of', 'in', 'on', 'for', 'with', 'when',
  'what', 'why', 'how', 'do', 'does', 'get', 'gets', 'getting', 'got', 'really', 'very', 'so', 'it', 'its', 'that', 'this',
  'about', 'help', 'helps', 'can', 'i', 'have', 'has', 'feel', 'feels', 'feeling', 'causes', 'cause', 'from', 'at', 'or',
  'need', 'only', 'thing', 'things', 'all', 'up', 'down', 'be', 'by', 'after', 'during', 'days', 'day', 'too', 'much', 'bit',
  'time', 'always', 'lot', 'lots', 'issue', 'issues', 'problem', 'problems', 'some', 'any', 'keep', 'keeps', 'like', 'want',
]);

/** Words that say "something is wrong" but not where: they count for little on their own. */
const GENERIC = new Set(['pain', 'ache']);

type IndexedModule = {
  module: FitnessModule;
  title: string;
  meta: string;
  body: string;
};

let INDEX: IndexedModule[] | null = null;

function contentText(m: FitnessModule): string {
  const parts: string[] = [];
  try {
    if (m.category === 'education') {
      const rich = getRichHealthEducation(m.id, m.id, m.title, m.subtitle, m);
      parts.push(rich.intro, ...rich.keyTakeaways);
      for (const sec of rich.sections) {
        parts.push(sec.title, sec.intro ?? '');
        for (const c of sec.cards) parts.push(c.title, c.body);
      }
    }
    const guided = GUIDED_PROGRAMS[m.id];
    if (guided) {
      parts.push(guided.intro, guided.warmup ?? '', guided.cooldown ?? '', ...guided.tips);
      for (const st of guided.steps) parts.push(st.title, st.description);
    }
    if (m.category === 'brainGames') {
      const g = BRAIN_GAMES.find((x) => x.id === m.id);
      if (g) parts.push(g.desc, g.domainLabel, g.benefit);
    }
  } catch {
    // Content is optional for search; titles and tags still work.
  }
  return parts.join(' ').toLowerCase();
}

function buildIndex(): IndexedModule[] {
  if (INDEX) return INDEX;
  INDEX = FITNESS_MODULES.map((m) => ({
    module: m,
    title: m.title.toLowerCase(),
    meta: [m.subtitle, ...(m.exploreTags ?? []), m.domain ?? '', hubSectionFor(m), m.category, m.id.replace(/-/g, ' ')]
      .join(' ')
      .toLowerCase(),
    body: contentText(m),
  }));
  return INDEX;
}

function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, ''))
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

/** One edit (insert, delete, substitute, swap) apart — tolerates small typos. */
function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; }
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

const WORD_CACHE = new Map<string, string[]>();
function words(text: string): string[] {
  let w = WORD_CACHE.get(text);
  if (!w) {
    w = text.split(/[^a-z0-9]+/).filter(Boolean);
    WORD_CACHE.set(text, w);
  }
  return w;
}

/** How well one query term (with its synonyms) matches a field: 1 exact/prefix, 0.6 fuzzy, 0 none. */
function fieldMatch(field: string, alternatives: string[], original: string): number {
  let best = 0;
  for (const alt of alternatives) {
    if (alt.includes(' ')) {
      if (field.includes(alt)) return 1;
      continue;
    }
    for (const w of words(field)) {
      if (w === alt || (alt.length >= 3 && w.startsWith(alt))) return alt === original ? 1 : 0.9;
      if (best < 0.6 && alt.length >= 5 && withinOneEdit(w, alt)) best = 0.6;
    }
  }
  return best;
}

export type FitnessSearchResult = { module: FitnessModule; score: number };

export function searchFitnessModules(query: string, limit = 40): FitnessSearchResult[] {
  const raw = tokenize(query);
  if (raw.length === 0) return [];
  const terms = raw.map((t) => {
    const base = NORMALISE[t] ?? t;
    const alts = new Set<string>([t, base, ...(SYNONYMS[base] ?? []), ...(SYNONYMS[t] ?? [])]);
    // Typo-tolerant synonym lookup ("sholder" → shoulder).
    let original = base;
    if (!SYNONYMS[base] && base.length >= 5) {
      for (const key of Object.keys(SYNONYMS)) {
        if (withinOneEdit(key, base)) { SYNONYMS[key].forEach((a) => alts.add(a)); original = key; }
      }
    }
    return { original, alts: [...alts], weight: GENERIC.has(base) ? 0.3 : 1 };
  });

  const phrase = query.trim().toLowerCase();
  const results: FitnessSearchResult[] = [];
  for (const doc of buildIndex()) {
    let score = 0;
    let matched = 0;
    for (const term of terms) {
      const t = fieldMatch(doc.title, term.alts, term.original);
      const m = t ? 0 : fieldMatch(doc.meta, term.alts, term.original);
      const b = t || m ? 0 : fieldMatch(doc.body, term.alts, term.original);
      let s = (t * 10 + m * 5 + b * 2) * term.weight;
      if (t && words(doc.title)[0] && term.alts.includes(words(doc.title)[0])) s += 3;
      if (s > 0 && term.weight === 1) matched++;
      score += s;
    }
    const specific = terms.filter((t) => t.weight === 1).length;
    if (matched === 0 && specific > 0) continue;
    if (score === 0) continue;
    // Prefer modules that cover more of what was typed.
    const coverage = specific ? matched / specific : 1;
    if (specific >= 3 && coverage < 0.34) continue;
    score *= 0.5 + coverage;
    if (phrase.length >= 3 && doc.title.includes(phrase)) score += 15;
    results.push({ module: doc.module, score });
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
