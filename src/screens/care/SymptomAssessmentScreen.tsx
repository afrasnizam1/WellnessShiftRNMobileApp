/**
 * "Get assessed": the symptom questionnaire.
 *
 * Steps: intro → emergency check → choose areas → warning signs per area → questions → result.
 * A serious answer stops the questionnaire straight away and shows what to do instead.
 * Nothing here diagnoses; the result only says where to get help and offers a booking.
 */
import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, BrandButton, ScreenHeader } from '../../components/ui';
import { Colors, Radius, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { useAppStore } from '../../store';
import { Screen } from '../../navigation/screenNames';
import {
  AREA_BY_ID, COMMON_QUESTIONS, DISPOSITION_COPY, MAX_AREAS, TRIAGE_AREAS, UNIVERSAL_EMERGENCY,
} from '../../data/triage/content';
import type { Answers, FlagAnswer, Question, TriageAreaId, TriageResult } from '../../data/triage/types';
import { bookingAllowed, evaluateTriage } from '../../services/triage/engine';
import { saveAssessment } from '../../services/careAccess';

type Step =
  | { kind: 'intro' }
  | { kind: 'emergency' }
  | { kind: 'areas' }
  | { kind: 'flags'; index: number }
  | { kind: 'common' }
  | { kind: 'areaQuestions'; index: number }
  | { kind: 'result'; result: TriageResult; assessmentId?: string };

const EMPTY: Answers = { emergencyCheck: [], areas: [], flags: {}, responses: {} };

const DISPOSITION_TONE = {
  emergency: { bg: '#FDECEC', fg: '#B42318', icon: 'alert-circle' },
  urgent_today: { bg: '#FFF1E6', fg: '#B54708', icon: 'time' },
  gp_soon: { bg: '#F5EEF8', fg: '#6E2F85', icon: 'calendar' },
  routine: { bg: '#EEF7F1', fg: '#1F7A45', icon: 'videocam' },
} as const;

export default function SymptomAssessmentScreen() {
  const navigation = useNavigation<any>();
  const uid = useAppStore((s) => s.user?.uid);
  const [step, setStep] = useState<Step>({ kind: 'intro' });
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [confirmedUrgent, setConfirmedUrgent] = useState(false);

  const totalSteps = 3 + answers.areas.length * 2;
  const stepNo =
    step.kind === 'emergency' ? 1 : step.kind === 'areas' ? 2
      : step.kind === 'flags' ? 3 + step.index
        : step.kind === 'common' ? 3 + answers.areas.length
          : step.kind === 'areaQuestions' ? 4 + answers.areas.length + step.index : 0;

  async function finish(next: Answers) {
    const result = evaluateTriage(next);
    setSaving(true);
    let assessmentId: string | undefined;
    try {
      if (uid) assessmentId = (await saveAssessment(uid, next)).id;
    } catch {
      // Saving is best effort; the result must still show.
    } finally {
      setSaving(false);
    }
    setStep({ kind: 'result', result, assessmentId });
  }

  const setResponse = (key: string, v: string | string[] | number) =>
    setAnswers((a) => ({ ...a, responses: { ...a.responses, [key]: v } }));

  const back = () => {
    if (step.kind === 'intro' || step.kind === 'result') return navigation.goBack();
    if (step.kind === 'emergency') return setStep({ kind: 'intro' });
    if (step.kind === 'areas') return setStep({ kind: 'emergency' });
    if (step.kind === 'flags') return setStep(step.index === 0 ? { kind: 'areas' } : { kind: 'flags', index: step.index - 1 });
    if (step.kind === 'common') return setStep({ kind: 'flags', index: answers.areas.length - 1 });
    if (step.kind === 'areaQuestions') return setStep(step.index === 0 ? { kind: 'common' } : { kind: 'areaQuestions', index: step.index - 1 });
  };

  return (
    <AppScreen>
      <View style={styles.header}>
        <ScreenHeader title="Get assessed" subtitle={stepNo ? `Step ${stepNo} of ${totalSteps}` : undefined} onBack={back} />
        {stepNo ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(100, (stepNo / totalSteps) * 100)}%` }]} />
          </View>
        ) : null}
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {step.kind === 'intro' && <Intro onStart={() => setStep({ kind: 'emergency' })} />}

        {step.kind === 'emergency' && (
          <EmergencyStep
            ticked={answers.emergencyCheck}
            onToggle={(id) =>
              setAnswers((a) => ({
                ...a,
                emergencyCheck: a.emergencyCheck.includes(id) ? a.emergencyCheck.filter((x) => x !== id) : [...a.emergencyCheck, id],
              }))
            }
            onNone={() => {
              setAnswers((a) => ({ ...a, emergencyCheck: [] }));
              setStep({ kind: 'areas' });
            }}
            onContinue={() => finish(answers)}
          />
        )}

        {step.kind === 'areas' && (
          <AreasStep
            selected={answers.areas}
            onToggle={(id) =>
              setAnswers((a) => {
                const has = a.areas.includes(id);
                if (!has && a.areas.length >= MAX_AREAS) return a;
                return { ...a, areas: has ? a.areas.filter((x) => x !== id) : [...a.areas, id] };
              })
            }
            onContinue={() => setStep({ kind: 'flags', index: 0 })}
          />
        )}

        {step.kind === 'flags' && (
          <FlagsStep
            areaId={answers.areas[step.index]}
            flags={answers.flags}
            onAnswer={(id, v) => setAnswers((a) => ({ ...a, flags: { ...a.flags, [id]: v } }))}
            onContinue={() => {
              // Stop early on anything that needs help elsewhere straight away.
              const r = evaluateTriage(answers);
              if (r.disposition === 'emergency') return finish(answers);
              if (step.index + 1 < answers.areas.length) setStep({ kind: 'flags', index: step.index + 1 });
              else setStep({ kind: 'common' });
            }}
          />
        )}

        {step.kind === 'common' && (
          <QuestionsStep
            title="About your symptoms"
            prefix="common"
            questions={COMMON_QUESTIONS}
            responses={answers.responses}
            onChange={setResponse}
            onContinue={() => setStep({ kind: 'areaQuestions', index: 0 })}
          />
        )}

        {step.kind === 'areaQuestions' && (() => {
          const area = AREA_BY_ID[answers.areas[step.index]];
          const last = step.index + 1 >= answers.areas.length;
          const go = () => (last ? finish(answers) : setStep({ kind: 'areaQuestions', index: step.index + 1 }));
          if (!area.questions.length) {
            // Nothing extra to ask for this area.
            return <AutoAdvance onReady={go} />;
          }
          return (
            <QuestionsStep
              title={area.label}
              prefix={area.id}
              questions={area.questions}
              responses={answers.responses}
              onChange={setResponse}
              onContinue={go}
              continueLabel={last ? 'See my result' : 'Continue'}
              loading={saving}
            />
          );
        })()}

        {step.kind === 'result' && (
          <ResultStep
            result={step.result}
            confirmedUrgent={confirmedUrgent}
            onConfirmUrgent={() => setConfirmedUrgent(true)}
            onBook={() => navigation.navigate(Screen.careFindClinician, { assessmentId: step.assessmentId, areas: answers.areas })}
            onDone={() => navigation.goBack()}
          />
        )}
      </ScrollView>
    </AppScreen>
  );
}

function AutoAdvance({ onReady }: { onReady: () => void }) {
  React.useEffect(() => {
    onReady();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function Intro({ onStart }: { onStart: () => void }) {
  return (
    <>
      <AppCard style={styles.card}>
        <Text style={styles.eyebrow}>GET ASSESSED</Text>
        <Text style={styles.h1}>Tell us what’s going on</Text>
        <Text style={styles.body}>
          Answer a few questions about your symptoms. It takes about 5 minutes. Then you can book a short video
          assessment with a registered clinician, who will agree a plan with you and can refer you on if you need it.
        </Text>
        {[
          ['shield-checkmark-outline', 'First we check for anything that needs urgent help'],
          ['list-outline', 'Then a few questions for your clinician'],
          ['videocam-outline', 'Book a 15-minute video assessment'],
          ['document-text-outline', 'Get a plan, or a referral letter if you need one'],
        ].map(([icon, text]) => (
          <View key={text} style={styles.row}>
            <Ionicons name={icon} size={20} color={Colors.primary} />
            <Text style={[styles.body, { flex: 1 }]}>{text}</Text>
          </View>
        ))}
      </AppCard>
      <AppCard style={StyleSheet.flatten([styles.card, { backgroundColor: '#FDECEC' }])}>
        <Text style={[styles.body, { color: '#B42318', fontWeight: '600' }]}>
          Not for emergencies. If you need help right now, call 999. For urgent advice, call NHS 111.
        </Text>
        <Text style={styles.small}>
          This questionnaire does not diagnose anything. A clinician makes every decision about your care.
        </Text>
      </AppCard>
      <BrandButton label="Start" onPress={onStart} />
    </>
  );
}

function EmergencyStep({
  ticked, onToggle, onNone, onContinue,
}: { ticked: string[]; onToggle: (id: string) => void; onNone: () => void; onContinue: () => void }) {
  return (
    <>
      <Text style={styles.h1}>Do you have any of these right now?</Text>
      <Text style={styles.body}>Tick any that apply.</Text>
      {UNIVERSAL_EMERGENCY.map((f) => {
        const on = ticked.includes(f.id);
        return (
          <Pressable
            key={f.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => onToggle(f.id)}
            style={[styles.option, on && styles.optionOnDanger]}
          >
            <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? '#B42318' : Colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.optionText}>{f.text}</Text>
              {f.hint ? <Text style={styles.small}>{f.hint}</Text> : null}
            </View>
          </Pressable>
        );
      })}
      {ticked.length ? (
        <BrandButton label="Continue" onPress={onContinue} />
      ) : (
        <BrandButton label="None of these" onPress={onNone} />
      )}
    </>
  );
}

function AreasStep({
  selected, onToggle, onContinue,
}: { selected: TriageAreaId[]; onToggle: (id: TriageAreaId) => void; onContinue: () => void }) {
  return (
    <>
      <Text style={styles.h1}>What would you like help with?</Text>
      <Text style={styles.body}>Choose up to {MAX_AREAS}.</Text>
      <View style={styles.grid}>
        {TRIAGE_AREAS.map((a) => {
          const on = selected.includes(a.id);
          const disabled = !on && selected.length >= MAX_AREAS;
          return (
            <Pressable
              key={a.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled }}
              accessibilityLabel={`${a.label}. ${a.examples}`}
              onPress={() => onToggle(a.id)}
              disabled={disabled}
              style={[styles.areaTile, on && styles.areaTileOn, disabled && { opacity: 0.45 }]}
            >
              <Ionicons name={a.icon} size={22} color={on ? '#fff' : Colors.primary} />
              <Text style={[styles.areaLabel, on && { color: '#fff' }]}>{a.label}</Text>
              <Text style={[styles.areaExamples, on && { color: 'rgba(255,255,255,0.85)' }]} numberOfLines={2}>{a.examples}</Text>
            </Pressable>
          );
        })}
      </View>
      <BrandButton label="Continue" onPress={onContinue} disabled={!selected.length} />
    </>
  );
}

function FlagsStep({
  areaId, flags, onAnswer, onContinue,
}: { areaId: TriageAreaId; flags: Answers['flags']; onAnswer: (id: string, v: FlagAnswer) => void; onContinue: () => void }) {
  const area = AREA_BY_ID[areaId];
  const done = area.redFlags.every((f) => flags[f.id]);
  return (
    <>
      <Text style={styles.eyebrow}>{area.label.toUpperCase()}</Text>
      <Text style={styles.h1}>A few safety questions first</Text>
      <Text style={styles.body}>If you’re not sure, choose “Not sure”.</Text>
      {area.redFlags.map((f) => (
        <AppCard key={f.id} style={styles.card}>
          <Text style={styles.optionText}>{f.text}</Text>
          {f.hint ? <Text style={styles.small}>{f.hint}</Text> : null}
          <View style={styles.ynRow}>
            {(['yes', 'no', 'unsure'] as FlagAnswer[]).map((v) => {
              const on = flags[f.id] === v;
              return (
                <Pressable
                  key={v}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => onAnswer(f.id, v)}
                  style={[styles.yn, on && styles.ynOn]}
                >
                  <Text style={[styles.ynText, on && { color: '#fff' }]}>{v === 'yes' ? 'Yes' : v === 'no' ? 'No' : 'Not sure'}</Text>
                </Pressable>
              );
            })}
          </View>
        </AppCard>
      ))}
      <BrandButton label="Continue" onPress={onContinue} disabled={!done} />
    </>
  );
}

function QuestionsStep({
  title, prefix, questions, responses, onChange, onContinue, continueLabel = 'Continue', loading,
}: {
  title: string;
  prefix: string;
  questions: Question[];
  responses: Answers['responses'];
  onChange: (key: string, v: string | string[] | number) => void;
  onContinue: () => void;
  continueLabel?: string;
  loading?: boolean;
}) {
  const done = questions.every((q) => q.optional || responses[`${prefix}.${q.id}`] !== undefined);
  return (
    <>
      <Text style={styles.h1}>{title}</Text>
      {questions.map((q) => {
        const key = `${prefix}.${q.id}`;
        const v = responses[key];
        return (
          <AppCard key={key} style={styles.card}>
            <Text style={styles.optionText}>
              {q.text}
              {q.optional ? <Text style={styles.small}>  (optional)</Text> : null}
            </Text>
            {q.hint ? <Text style={styles.small}>{q.hint}</Text> : null}
            {q.kind === 'single' || q.kind === 'multi' ? (
              <View style={styles.chips}>
                {q.options.map((o) => {
                  const on = q.kind === 'single' ? v === o.id : Array.isArray(v) && v.includes(o.id);
                  return (
                    <Pressable
                      key={o.id}
                      accessibilityRole={q.kind === 'single' ? 'radio' : 'checkbox'}
                      accessibilityState={q.kind === 'single' ? { selected: on } : { checked: on }}
                      onPress={() => {
                        if (q.kind === 'single') onChange(key, o.id);
                        else {
                          const cur = Array.isArray(v) ? v : [];
                          onChange(key, on ? cur.filter((x) => x !== o.id) : [...cur, o.id]);
                        }
                      }}
                      style={[styles.chip, on && styles.chipOn]}
                    >
                      <Text style={[styles.chipText, on && { color: '#fff' }]}>{o.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {q.kind === 'scale' ? (
              <>
                <View style={styles.scaleRow}>
                  {Array.from({ length: 11 }, (_, i) => (
                    <Pressable
                      key={i}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: v === i }}
                      accessibilityLabel={`${i} out of 10`}
                      onPress={() => onChange(key, i)}
                      style={[styles.scaleDot, v === i && styles.chipOn]}
                    >
                      <Text style={[styles.scaleText, v === i && { color: '#fff' }]}>{i}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.scaleLabels}>
                  <Text style={styles.small}>{q.minLabel}</Text>
                  <Text style={styles.small}>{q.maxLabel}</Text>
                </View>
              </>
            ) : null}
            {q.kind === 'text' ? (
              <TextInput
                value={typeof v === 'string' ? v : ''}
                onChangeText={(t) => onChange(key, t)}
                placeholder={q.placeholder}
                placeholderTextColor={Colors.textTertiary}
                multiline
                maxLength={500}
                style={styles.input}
                accessibilityLabel={q.text}
              />
            ) : null}
          </AppCard>
        );
      })}
      <BrandButton label={continueLabel} onPress={onContinue} disabled={!done} loading={loading} />
    </>
  );
}

function ResultStep({
  result, confirmedUrgent, onConfirmUrgent, onBook, onDone,
}: { result: TriageResult; confirmedUrgent: boolean; onConfirmUrgent: () => void; onBook: () => void; onDone: () => void }) {
  const copy = DISPOSITION_COPY[result.disposition];
  const tone = DISPOSITION_TONE[result.disposition];
  const booking = bookingAllowed(result.disposition);
  const advice = useMemo(
    () => Array.from(new Set(result.triggered.map((t) => t.advice).filter(Boolean) as string[])),
    [result],
  );
  const call = (n: string) => Linking.openURL(`tel:${n}`).catch(() => {});

  return (
    <>
      <View style={[styles.resultCard, { backgroundColor: tone.bg }]}>
        <Ionicons name={tone.icon} size={28} color={tone.fg} />
        <Text style={[styles.h1, { color: tone.fg, marginTop: 6 }]}>{copy.title}</Text>
        <Text style={styles.body}>{copy.body}</Text>
        {advice.map((a) => (
          <Text key={a} style={[styles.body, { marginTop: 8 }]}>{a}</Text>
        ))}
      </View>

      {result.disposition === 'emergency' ? (
        <>
          <BrandButton label="Call 999" onPress={() => call('999')} />
          <BrandButton label="Call NHS 111" variant="outline" onPress={() => call('111')} />
        </>
      ) : null}

      {result.crisisSupport ? (
        <AppCard style={styles.card}>
          <Text style={styles.optionText}>Talk to someone now</Text>
          <Text style={styles.small}>Free, confidential and open 24 hours a day.</Text>
          <BrandButton label="NHS 111, then choose option 2" variant="outline" onPress={() => call('111')} />
          <BrandButton label="Samaritans · 116 123" variant="outline" onPress={() => call('116123')} />
        </AppCard>
      ) : null}

      {result.disposition === 'urgent_today' ? (
        <BrandButton label="Call NHS 111" onPress={() => call('111')} />
      ) : null}

      {booking === 'yes' || (booking === 'after_confirm' && confirmedUrgent) ? (
        <BrandButton label="Book a video assessment" variant={booking === 'yes' ? 'brand' : 'outline'} onPress={onBook} />
      ) : null}
      {booking === 'after_confirm' && !confirmedUrgent ? (
        <Pressable accessibilityRole="button" onPress={onConfirmUrgent} style={styles.linkBtn}>
          <Text style={styles.link}>I’ve arranged urgent help. Book a video assessment as well</Text>
        </Pressable>
      ) : null}

      <AppCard style={styles.card}>
        <Text style={styles.small}>
          Your answers are saved to your account. If you book, the clinician sees them before your call. This is not a
          diagnosis. If your symptoms get worse, call NHS 111, or 999 in an emergency.
        </Text>
      </AppCard>
      <Pressable accessibilityRole="button" onPress={onDone} style={styles.linkBtn}>
        <Text style={styles.link}>Done</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.md, gap: 8 },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: Colors.borderLight, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: Colors.primary },
  content: { padding: Spacing.md, paddingBottom: tabBarScrollPadding, gap: Spacing.sm },
  card: { gap: Spacing.xs },
  eyebrow: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1, color: Colors.eyebrow },
  h1: { fontSize: Typography.size.xl, fontWeight: '700', color: Colors.text },
  body: { fontSize: Typography.size.base, lineHeight: 22, color: Colors.text },
  small: { fontSize: Typography.size.sm, lineHeight: 18, color: Colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  option: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: Radius.lg,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
  },
  optionOnDanger: { borderColor: '#B42318', backgroundColor: '#FDECEC' },
  optionText: { fontSize: Typography.size.base, fontWeight: '600', color: Colors.text, lineHeight: 21 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  areaTile: {
    width: '48%', minHeight: 104, padding: 12, borderRadius: Radius.lg, gap: 4,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
  },
  areaTileOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  areaLabel: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text },
  areaExamples: { fontSize: Typography.size.xs, color: Colors.textSecondary, lineHeight: 15 },
  ynRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  yn: { flex: 1, height: 44, borderRadius: 22, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  ynOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  ynText: { fontSize: Typography.size.sm, fontWeight: '600', color: Colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chip: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: Colors.border },
  chipOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.size.sm, color: Colors.text },
  scaleRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  scaleDot: { width: 28, height: 44, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  scaleText: { fontSize: Typography.size.xs, fontWeight: '600', color: Colors.text },
  scaleLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  input: {
    minHeight: 80, marginTop: 6, padding: 12, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border,
    color: Colors.text, fontSize: Typography.size.base, textAlignVertical: 'top',
  },
  resultCard: { borderRadius: Radius.xl, padding: Spacing.md, gap: 4 },
  linkBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  link: { color: Colors.primary, fontSize: Typography.size.base, fontWeight: '600', textAlign: 'center' },
});
