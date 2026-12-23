import type { WellnessScore } from '../types';

// ── In-memory Firestore stand-in ─────────────────────────────────────────────
const mockDocs = new Map<string, Record<string, any>>();

function mockDeepMerge(target: Record<string, any>, src: Record<string, any>) {
  const out = { ...target };
  Object.entries(src).forEach(([k, v]) => {
    out[k] =
      v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object'
        ? mockDeepMerge(out[k], v)
        : v;
  });
  return out;
}

function mockDocRef(path: string): any {
  return {
    get: async () => ({ data: () => mockDocs.get(path), exists: () => mockDocs.has(path) }),
    set: async (data: Record<string, any>, opts?: { merge?: boolean }) => {
      mockDocs.set(path, opts?.merge ? mockDeepMerge(mockDocs.get(path) ?? {}, data) : data);
    },
    collection: (name: string) => mockCollectionRef(`${path}/${name}`),
  };
}
function mockCollectionRef(path: string): any {
  return { doc: (id: string) => mockDocRef(`${path}/${id}`) };
}

jest.mock('@react-native-firebase/firestore', () => ({
  __esModule: true,
  default: () => ({ collection: (name: string) => mockCollectionRef(name) }),
}));

jest.mock('./firebaseReady', () => ({
  isFirebaseReady: () => true,
  ensureAuthReadyForUid: async () => undefined,
}));

let mockLatest: WellnessScore | null = null;
const mockSaved: WellnessScore[] = [];
jest.mock('./firebase', () => ({
  wellnessService: {
    getLatestScore: async () => mockLatest,
    saveScore: async (_uid: string, s: WellnessScore) => {
      mockLatest = s;
      mockSaved.push(s);
    },
  },
}));

// imported after jest.mock above (jest hoists mocks)
import { scoreEngine } from './scoreEngine';
// imported after jest.mock above (jest hoists mocks)
import { SCORE_RULES } from './scoreRules';

const startScore = (): WellnessScore => ({
  overall: 5,
  date: '2026-12-01T00:00:00.000Z',
  categories: {
    physical: 5, nutrition: 5, mental: 5, social: 5, environment: 5,
    fitness: 5, sleep: 5, mindfulness: 5, stress: 4, workLife: 5,
  },
});

beforeEach(() => {
  mockDocs.clear();
  mockSaved.length = 0;
  mockLatest = startScore();
});

describe('scoreEngine.recordWellnessAction', () => {
  it('raises the category and overall score when a module is finished', async () => {
    const award = await scoreEngine.recordWellnessAction('u1', {
      source: 'module', sourceId: 'breathing', category: 'stress',
    });
    expect(award.status).toBe('awarded');
    expect(award.points).toBe(SCORE_RULES.points.module);
    expect(mockLatest!.categories.stress).toBeCloseTo(4 + SCORE_RULES.points.module);
    expect(mockSaved).toHaveLength(1);
  });

  it('counts the same module only once per day', async () => {
    const action = { source: 'module' as const, sourceId: 'breathing', category: 'stress' as const };
    await scoreEngine.recordWellnessAction('u1', action);
    const second = await scoreEngine.recordWellnessAction('u1', action);
    expect(second.status).toBe('already');
    expect(mockSaved).toHaveLength(1);
  });

  it('caps how much one category can gain in a day', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (const id of ids) {
      await scoreEngine.recordWellnessAction('u1', { source: 'module', sourceId: id, category: 'stress' });
    }
    expect(mockLatest!.categories.stress).toBeCloseTo(4 + SCORE_RULES.dailyCategoryCap);
  });

  it('uses a daily task’s own scoreBoost', async () => {
    const award = await scoreEngine.recordWellnessAction('u1', {
      source: 'task', sourceId: 't1', category: 'sleep', basePoints: 0.3,
    });
    expect(award.points).toBe(0.3);
  });

  it('gives secondary areas a share of the points', async () => {
    const award = await scoreEngine.recordWellnessAction('u1', {
      source: 'module', sourceId: 'loving-kindness', category: 'mindfulness', alsoCategories: ['social'],
    });
    expect(award.points).toBe(SCORE_RULES.points.module);
    expect(award.extra).toHaveLength(1);
    expect(award.extra[0].category).toBe('social');
    expect(award.extra[0].points).toBeCloseTo(SCORE_RULES.points.module * SCORE_RULES.secondaryFactor, 1);
    expect(mockLatest!.categories.social).toBeGreaterThan(5);
  });

  it('does nothing before the user has a wellness score', async () => {
    mockLatest = null;
    const award = await scoreEngine.recordWellnessAction('u1', {
      source: 'module', sourceId: 'breathing', category: 'stress',
    });
    expect(award.status).toBe('no-score');
  });

  it('lists today’s counted actions', async () => {
    await scoreEngine.recordWellnessAction('u1', { source: 'module', sourceId: 'meditation', category: 'mindfulness' });
    expect(await scoreEngine.getTodaysActionKeys('u1')).toEqual(['module:meditation']);
  });
});

describe('scoreEngine.runDailyDecay', () => {
  it('sets a baseline for existing users on first run without changing the score', async () => {
    const result = await scoreEngine.runDailyDecay('u1');
    expect(result).toBeNull();
    expect(mockDocs.get('users/u1')?.scoreEngine?.baseline?.stress).toBe(4);
  });
});
