import { latestPerDay } from './latestPerDay';

describe('latestPerDay', () => {
  it('keeps the last score of each day, oldest first', () => {
    const out = latestPerDay([
      { date: '2026-12-20T09:00:00Z', v: 1 },
      { date: '2026-12-21T08:00:00Z', v: 2 },
      { date: '2026-12-21T12:00:00Z', v: 3 },
      { date: '2026-12-21T18:00:00Z', v: 4 },
    ]);
    expect(out.map((o) => o.v)).toEqual([1, 4]);
  });
});
