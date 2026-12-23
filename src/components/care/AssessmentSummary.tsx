/**
 * Read-only summary of a questionnaire: warning signs first, then the answers.
 * Used by the clinician before and during the video assessment, and in referral letters.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Typography } from '../../theme';
import { AREA_BY_ID, COMMON_QUESTIONS, DISPOSITION_COPY } from '../../data/triage/content';
import type { Answers, Question, TriageResult } from '../../data/triage/types';

const LEVEL_LABEL = {
  emergency: 'Emergency sign',
  crisis: 'Crisis support shown',
  urgent_today: 'Same-day help advised',
  gp_soon: 'See GP soon',
  flag: 'For clinician',
} as const;

const LEVEL_COLOR = {
  emergency: '#B42318',
  crisis: '#B42318',
  urgent_today: '#B54708',
  gp_soon: '#6E2F85',
  flag: '#475467',
} as const;

export function answerText(q: Question, v: unknown): string | null {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return null;
  if (q.kind === 'scale') return `${v}/10`;
  if (q.kind === 'text') return String(v);
  const ids = Array.isArray(v) ? v : [v];
  return ids.map((id) => q.options.find((o) => o.id === id)?.label ?? String(id)).join(', ');
}

/** Plain lines for letters and PDFs: [question, answer]. */
export function summaryLines(answers: Answers): [string, string][] {
  const out: [string, string][] = [];
  for (const q of COMMON_QUESTIONS) {
    const a = answerText(q, answers.responses[`common.${q.id}`]);
    if (a) out.push([q.text, a]);
  }
  for (const id of answers.areas) {
    const area = AREA_BY_ID[id];
    for (const q of area?.questions ?? []) {
      const a = answerText(q, answers.responses[`${id}.${q.id}`]);
      if (a) out.push([`${area.label}: ${q.text}`, a]);
    }
  }
  return out;
}

export default function AssessmentSummary({
  answers, result, screens,
}: { answers: Answers; result: TriageResult; screens?: { phq2?: number; gad2?: number } }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.label}>Areas</Text>
      <Text style={styles.value}>{answers.areas.map((a) => AREA_BY_ID[a]?.label ?? a).join(' · ') || '—'}</Text>

      <Text style={styles.label}>Questionnaire result</Text>
      <Text style={styles.value}>{DISPOSITION_COPY[result.disposition].title}</Text>

      {result.triggered.length ? (
        <>
          <Text style={styles.label}>Warning signs answered yes or not sure</Text>
          {result.triggered.map((t) => (
            <View key={t.id} style={[styles.flag, { borderColor: LEVEL_COLOR[t.level] }]}>
              <Text style={[styles.flagLevel, { color: LEVEL_COLOR[t.level] }]}>
                {LEVEL_LABEL[t.level]}{t.answer === 'unsure' ? ' · not sure' : ''}
              </Text>
              <Text style={styles.value}>{t.text}</Text>
            </View>
          ))}
        </>
      ) : (
        <Text style={styles.value}>No warning signs reported.</Text>
      )}

      {screens && (screens.phq2 !== undefined || screens.gad2 !== undefined) ? (
        <>
          <Text style={styles.label}>Screening scores (0–6; 3 or more is worth exploring)</Text>
          <Text style={styles.value}>
            {screens.phq2 !== undefined ? `PHQ-2 ${screens.phq2}` : ''}
            {screens.phq2 !== undefined && screens.gad2 !== undefined ? ' · ' : ''}
            {screens.gad2 !== undefined ? `GAD-2 ${screens.gad2}` : ''}
          </Text>
        </>
      ) : null}

      {summaryLines(answers).map(([q, a]) => (
        <View key={q}>
          <Text style={styles.label}>{q}</Text>
          <Text style={styles.value}>{a}</Text>
        </View>
      ))}
      <Text style={styles.meta}>Rules version {result.rulesVersion}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 0.5, color: Colors.textSecondary },
  value: { fontSize: Typography.size.base, color: Colors.text, lineHeight: 21 },
  flag: { borderLeftWidth: 3, borderRadius: Radius.sm, paddingLeft: 10, paddingVertical: 4, gap: 2 },
  flagLevel: { fontSize: Typography.size.xs, fontWeight: '700' },
  meta: { fontSize: Typography.size.xs, color: Colors.textTertiary },
});
