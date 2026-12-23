import { lastDateKeys, summariseWeek } from './weekSummary';

describe('weekly summary', () => {
  it('lists the last 7 days, today last', () => {
    const keys = lastDateKeys(7, new Date(2026, 11, 17));
    expect(keys).toEqual(['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
  });

  it('counts active days, actions, total gain and the best area', () => {
    const dates = lastDateKeys(7, new Date(2026, 11, 17));
    const s = summariseWeek(dates, [
      { date: '2026-12-15', actions: { a: { category: 'sleep', points: 0.1 }, b: { category: 'fitness', points: 0.2 } }, gained: { sleep: 0.1, fitness: 0.2 } },
      { date: '2026-12-17', actions: { c: { category: 'fitness', points: 0.15 } }, gained: { fitness: 0.15 } },
      null,
    ]);
    expect(s.daysActive).toBe(2);
    expect(s.actions).toBe(3);
    expect(s.totalGain).toBe(0.45);
    expect(s.bestCategory).toBe('fitness');
    expect(s.bestGain).toBe(0.35);
    expect(s.days[6]).toEqual({ date: '2026-12-17', active: true, actions: 1 });
  });

  it('handles a week with nothing logged', () => {
    const s = summariseWeek(lastDateKeys(), []);
    expect(s.daysActive).toBe(0);
    expect(s.bestCategory).toBeNull();
    expect(s.totalGain).toBe(0);
  });
});
