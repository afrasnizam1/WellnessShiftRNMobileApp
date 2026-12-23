import { evaluateTriage, bookingAllowed, mentalHealthScreens, requiredFlagIds } from './engine';
import { TRIAGE_AREAS, UNIVERSAL_EMERGENCY, RULES_VERSION } from '../../data/triage/content';
import type { Answers } from '../../data/triage/types';

const base = (over: Partial<Answers> = {}): Answers => ({
  emergencyCheck: [],
  areas: ['neck'],
  flags: {},
  responses: {},
  ...over,
});
const allNo = (areas: Answers['areas']) => Object.fromEntries(requiredFlagIds(areas).map((id) => [id, 'no' as const]));

describe('triage content', () => {
  it('has unique ids everywhere', () => {
    const ids = [...UNIVERSAL_EMERGENCY.map((f) => f.id), ...TRIAGE_AREAS.flatMap((a) => a.redFlags.map((f) => f.id))];
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(TRIAGE_AREAS.map((a) => a.id)).size).toBe(TRIAGE_AREAS.length);
  });

  it('every area screens for at least one warning sign', () => {
    for (const a of TRIAGE_AREAS) expect(a.redFlags.length).toBeGreaterThan(0);
  });
});

describe('evaluateTriage', () => {
  it('no warning signs → routine, booking allowed', () => {
    const r = evaluateTriage(base({ flags: allNo(['neck']) }));
    expect(r.disposition).toBe('routine');
    expect(bookingAllowed(r.disposition)).toBe('yes');
    expect(r.rulesVersion).toBe(RULES_VERSION);
  });

  it('any universal emergency → emergency, no booking', () => {
    const r = evaluateTriage(base({ emergencyCheck: ['u_chest'], flags: allNo(['neck']) }));
    expect(r.disposition).toBe('emergency');
    expect(bookingAllowed(r.disposition)).toBe('no');
  });

  it('"not sure" counts as yes', () => {
    const r = evaluateTriage(base({ areas: ['back'], flags: { ...allNo(['back']), back_bladder: 'unsure' } }));
    expect(r.disposition).toBe('emergency');
    expect(r.triggered[0].id).toBe('back_bladder');
  });

  it('most serious level wins across several areas', () => {
    const flags = { ...allNo(['neck', 'headache']), neck_fever: 'yes' as const, head_change: 'yes' as const };
    expect(evaluateTriage(base({ areas: ['neck', 'headache'], flags })).disposition).toBe('urgent_today');
  });

  it('flag-level answers never change the outcome', () => {
    const flags = { ...allNo(['neck', 'nerves']), neck_arm_nerve: 'yes' as const, nerve_constant: 'yes' as const };
    const r = evaluateTriage(base({ areas: ['neck', 'nerves'], flags }));
    expect(r.disposition).toBe('routine');
    expect(r.triggered.map((t) => t.id)).toEqual(expect.arrayContaining(['neck_arm_nerve', 'nerve_constant']));
  });

  it('self-harm thoughts → crisis support and never routine', () => {
    const flags = { ...allNo(['mental']), mh_self_harm: 'yes' as const };
    const r = evaluateTriage(base({ areas: ['mental'], flags }));
    expect(r.crisisSupport).toBe(true);
    expect(r.disposition).toBe('urgent_today');
    expect(bookingAllowed(r.disposition)).toBe('after_confirm');
  });

  it('ignores flags for areas that were not chosen', () => {
    const r = evaluateTriage(base({ areas: ['neck'], flags: { ...allNo(['neck']), back_bladder: 'yes' } }));
    expect(r.disposition).toBe('routine');
  });
});

describe('mentalHealthScreens', () => {
  it('adds PHQ-2 and GAD-2', () => {
    const s = mentalHealthScreens(
      base({ areas: ['mental'], responses: { 'mental.phq_interest': '1', 'mental.phq_down': '2', 'mental.gad_nervous': '3', 'mental.gad_worry': '3' } }),
    );
    expect(s).toEqual({ phq2: 3, gad2: 6 });
  });
});
