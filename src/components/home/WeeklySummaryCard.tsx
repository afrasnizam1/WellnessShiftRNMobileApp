// src/components/home/WeeklySummaryCard.tsx
//
// "Your week": days active (7 dots), actions done, score points earned and the area
// that improved most. Linked patients see that their clinician can see it too.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Typography, Spacing, WELLNESS_CATEGORIES } from '../../theme';
import { AppCard } from '../ui';
import type { WeekSummary } from '../../utils/weekSummary';

interface Props {
  summary: WeekSummary;
  sharedWithClinician: boolean;
}

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function WeeklySummaryCard({ summary, sharedWithClinician }: Props) {
  const best = summary.bestCategory
    ? WELLNESS_CATEGORIES.find((c) => c.key === summary.bestCategory)
    : null;
  const headline =
    summary.daysActive === 0
      ? 'A fresh week. One small action today gets it going.'
      : summary.daysActive >= 5
        ? 'Brilliant consistency this week.'
        : `${summary.daysActive} active ${summary.daysActive === 1 ? 'day' : 'days'} so far. Keep the rhythm going.`;

  return (
    <AppCard
      style={styles.card}
      accessible
      accessibilityLabel={`Your week: ${summary.daysActive} of 7 days active, ${summary.actions} actions, plus ${summary.totalGain.toFixed(2)} score points${best ? `, best area ${best.label}` : ''}.`}
      testID="home_weekly_summary"
    >
      <View style={styles.header}>
        <Text style={styles.title}>Your week</Text>
        {sharedWithClinician ? <Text style={styles.shared}>Shared with your clinician</Text> : null}
      </View>
      <Text style={styles.headline}>{headline}</Text>

      <View style={styles.dots}>
        {summary.days.map((d) => {
          const day = new Date(`${d.date}T12:00:00`).getDay();
          return (
            <View key={d.date} style={styles.dotCol}>
              <View style={[styles.dot, d.active && styles.dotOn]} />
              <Text style={styles.dotLabel}>{DAY_LETTERS[day]}</Text>
            </View>
          );
        })}
      </View>

      <View style={styles.stats}>
        <Stat value={`${summary.daysActive}/7`} label="Active days" />
        <Stat value={String(summary.actions)} label="Actions" />
        <Stat value={`+${summary.totalGain.toFixed(2)}`} label="Score points" />
        <Stat value={best ? best.label : '—'} label="Most improved" color={best?.color} />
      </View>
    </AppCard>
  );
}

function Stat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, color ? { color } : null]} numberOfLines={1}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.md, gap: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  title: { fontSize: Typography.size.lg, fontWeight: '700', color: Colors.text },
  shared: { fontSize: 11, fontWeight: '600', color: Colors.primary },
  headline: { fontSize: Typography.size.sm, color: Colors.textSecondary },
  dots: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: Spacing.xs, marginTop: 2 },
  dotCol: { alignItems: 'center', gap: 4 },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: Colors.borderLight },
  dotOn: { backgroundColor: Colors.brand },
  dotLabel: { fontSize: 10, color: Colors.textTertiary, fontWeight: '600' },
  stats: { flexDirection: 'row', marginTop: Spacing.xs },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: Typography.size.base, fontWeight: '800', color: Colors.text },
  statLabel: { fontSize: 10, color: Colors.textSecondary },
});
