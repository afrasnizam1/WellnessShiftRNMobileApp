import { generateDailyPlan } from './planGenerator';
import type { WellnessCategoryKey } from '../types';

jest.mock('./firebase', () => ({ planService: {} }));
jest.mock('./firebaseReady', () => ({ isFirebaseReady: () => false }));

const categories: Record<WellnessCategoryKey, number> = {
  physical: 6, nutrition: 7, mental: 6.5, social: 2, environment: 8,
  fitness: 7, sleep: 6, mindfulness: 7, stress: 6.2, workLife: 6.8,
};
const score = { overall: 6.3, categories, date: '2026-12-20' };
const cats = (p: ReturnType<typeof generateDailyPlan>) => p.tasks.map((t) => (t.isFromClinicianPlan ? 'carePlan' : t.category));

describe('generateDailyPlan priorities', () => {
  it('keeps the lowest area when a goal is set', () => {
    expect(cats(generateDailyPlan(score, null, 'sleep'))).toEqual(expect.arrayContaining(['sleep', 'social']));
  });

  it('keeps goal and lowest area for 2-task plans (beginners)', () => {
    const p = generateDailyPlan(score, null, 'sleep', { experienceLevel: 'beginner' });
    expect(cats(p)).toEqual(['sleep', 'social']);
  });

  it('keeps the lowest area for beginners without a goal', () => {
    const p = generateDailyPlan(score, null, undefined, { experienceLevel: 'beginner' });
    expect(cats(p)).toContain('social');
    expect(p.tasks).toHaveLength(2);
  });

  it('still puts care-plan tasks first', () => {
    const carePlan = { id: 'cp', tasks: [{ id: 'a', title: 'Mobility', description: '', type: 'workout', isComplete: false }] } as never;
    expect(cats(generateDailyPlan(score, carePlan, 'sleep'))).toEqual(['carePlan', 'sleep', 'social']);
  });
});
