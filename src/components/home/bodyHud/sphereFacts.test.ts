import { buildOrbFacts, shortCount, timeAgo } from './sphereFacts';

const rings = [
  { name: 'Sleep', color: '#A78BFA', hasData: true, pct: 0.8, valueLabel: '8.0' },
  { name: 'Nutrition', color: '#F0A04A', hasData: true, pct: 0.3, valueLabel: '3.0' },
];

test('builds facts only for data that exists', () => {
  const now = Date.parse('2026-12-11T12:30:00Z');
  const facts = buildOrbFacts({
    activity: { steps: 8412, calories: 0, distanceKm: 0, exerciseMinutes: 0, heartRate: 88, heartRateAt: '2026-12-11T12:00:00Z' },
    streakDays: 0,
    rings,
    now,
  });
  expect(facts.map((f) => f.key)).toEqual(['steps', 'heart_rate', 'focus_category', 'best_category']);
  expect(facts[0].label).toBe('8.4k');
  expect(facts[1].caption).toBe('Heart rate 88 bpm, 30 min ago. 60–100 bpm at rest is typical.');
});

test('helpers', () => {
  expect(shortCount(950)).toBe('950');
  expect(shortCount(12000)).toBe('12k');
  expect(timeAgo(undefined)).toBe('');
});
