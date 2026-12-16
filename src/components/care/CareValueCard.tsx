/**
 * Explains the patient ↔ clinician value in one consistent card.
 *   variant="patient"   — what linking your clinician gives you (+ optional "What can they see?" link)
 *   variant="clinician" — how it works for your practice, in three steps
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, Typography } from '../../theme';
import { AnimatedPressable } from '../ui';
import { CLINICIAN_CARE_VALUE, PATIENT_CARE_VALUE } from '../../content/careValue';

type Props = {
  variant: 'patient' | 'clinician';
  /** Patient variant: opens the "What your clinician can see" page. */
  onWhatTheySee?: () => void;
  /** Hide the footnote (e.g. when the screen already says it). */
  compact?: boolean;
};

export default function CareValueCard({ variant, onWhatTheySee, compact }: Props) {
  if (variant === 'clinician') {
    const v = CLINICIAN_CARE_VALUE;
    return (
      <View style={styles.card} accessibilityRole="summary">
        <Text style={styles.eyebrow}>How it works</Text>
        <Text style={styles.title}>{v.title}</Text>
        <Text style={styles.intro}>{v.intro}</Text>
        <View style={styles.list}>
          {v.steps.map((step, i) => (
            <View key={step.title} style={styles.row}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{step.title}</Text>
                <Text style={styles.rowBody}>{step.text}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  }

  const v = PATIENT_CARE_VALUE;
  return (
    <View style={styles.card} accessibilityRole="summary">
      <Text style={styles.eyebrow}>Why link your clinician</Text>
      <Text style={styles.title}>{v.title}</Text>
      <Text style={styles.intro}>{v.intro}</Text>
      <View style={styles.list}>
        {v.points.map((p) => (
          <View key={p.text} style={styles.row}>
            <View style={styles.iconWrap}>
              <Ionicons name={p.icon} size={16} color={Colors.primary} />
            </View>
            <Text style={[styles.rowBody, styles.rowBodyFlex]}>{p.text}</Text>
          </View>
        ))}
      </View>
      {!compact ? <Text style={styles.footnote}>{v.footnote}</Text> : null}
      {onWhatTheySee ? (
        <AnimatedPressable onPress={onWhatTheySee} style={styles.link} accessibilityRole="button">
          <Ionicons name="eye-outline" size={16} color={Colors.primary} />
          <Text style={styles.linkText}>What can my clinician see?</Text>
          <Ionicons name="chevron-forward" size={15} color={Colors.primary} />
        </AnimatedPressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#F7F0FA',
    borderRadius: 20,
    padding: 18,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,66,163,0.18)',
  },
  eyebrow: { fontSize: Typography.size.xs, fontWeight: '700', color: Colors.primary, letterSpacing: 0.8, textTransform: 'uppercase' },
  title: { fontSize: 20, fontWeight: '800', color: Colors.text, letterSpacing: -0.3 },
  intro: { fontSize: 15, color: Colors.textSecondary, lineHeight: 21 },
  list: { gap: 12, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  rowBody: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  rowBodyFlex: { flex: 1, fontSize: 15, color: Colors.text, lineHeight: 21, marginTop: 4 },
  footnote: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19, marginTop: 6 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, alignSelf: 'flex-start' },
  linkText: { fontSize: 15, fontWeight: '700', color: Colors.primary },
});
