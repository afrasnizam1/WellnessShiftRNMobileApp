import { buildTodayPulse, pulseHeadline } from './todayPulse';
import type { DailyTask } from '../types';

const task = (id: string, status: DailyTask['status']): DailyTask => ({
  id,
  title: `Task ${id}`,
  subtitle: '',
  description: '',
  durationMinutes: 10,
  category: 'physical',
  status,
  scoreBoost: 0.1,
});

describe('buildTodayPulse', () => {
  it('starts empty in the morning', () => {
    const p = buildTodayPulse({ checkedIn: false, tasks: [task('a', 'pending')], steps: 0 });
    expect(p.level).toBe(0);
    expect(p.done).toBe(0);
    expect(p.total).toBe(3);
    expect(pulseHeadline(p)).toBe('Nothing logged yet today');
  });

  it('counts check-in, part-way steps and completed tasks', () => {
    const p = buildTodayPulse({
      checkedIn: true,
      tasks: [task('a', 'complete'), task('b', 'pending')],
      steps: 2500,
      stepGoal: 5000,
    });
    expect(p.done).toBe(2);
    expect(p.total).toBe(4);
    expect(p.level).toBeCloseTo((1 + 0.5 + 1 + 0) / 4);
    expect(pulseHeadline(p)).toBe('2 of 4 done today');
  });

  it("doesn't count skipped tasks against you", () => {
    const p = buildTodayPulse({ checkedIn: true, tasks: [task('a', 'skipped')], steps: 6000, stepGoal: 5000 });
    expect(p.total).toBe(2);
    expect(p.complete).toBe(true);
    expect(p.level).toBe(1);
    expect(pulseHeadline(p)).toBe('All done today');
  });

  it('works without a plan or step data', () => {
    const p = buildTodayPulse({ checkedIn: true, tasks: null, steps: null });
    expect(p.total).toBe(2);
    expect(p.done).toBe(1);
  });
});
