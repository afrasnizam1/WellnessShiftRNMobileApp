import { formatScore, roundScore } from './formatScore';

describe('formatScore', () => {
  it('shows one decimal, rounded half up', () => {
    expect(formatScore(7.99)).toBe('8.0');
    expect(formatScore(7.06)).toBe('7.1');
    expect(formatScore(7.05)).toBe('7.1');
    expect(formatScore(7.04)).toBe('7.0');
    expect(formatScore(4)).toBe('4.0');
  });
  it('keeps scores within 0–10', () => {
    expect(formatScore(10.4)).toBe('10.0');
    expect(formatScore(-1)).toBe('0.0');
  });
  it('shows a dash when there is no score', () => {
    expect(formatScore(null)).toBe('—');
    expect(formatScore(undefined)).toBe('—');
    expect(formatScore(NaN)).toBe('—');
  });
  it('roundScore matches what people see', () => {
    expect(roundScore(7.99)).toBe(8);
    expect(roundScore(7.06)).toBe(7.1);
  });
});

import { computeWellnessScoreFromAnswers, QUIZ_BASELINE_MAX } from './wellnessAssessmentScoring';
import { WELLNESS_ASSESSMENT_QUESTIONS } from '../data/wellnessAssessmentQuestions';

describe('quiz baseline', () => {
  it('never starts an area at 10, even with top answers everywhere', () => {
    const answers = Object.fromEntries(WELLNESS_ASSESSMENT_QUESTIONS.map((q) => [q.id, 5]));
    const score = computeWellnessScoreFromAnswers(answers as never);
    for (const v of Object.values(score.categories)) expect(v).toBeLessThanOrEqual(QUIZ_BASELINE_MAX);
    expect(score.overall).toBeLessThanOrEqual(QUIZ_BASELINE_MAX);
  });
});
