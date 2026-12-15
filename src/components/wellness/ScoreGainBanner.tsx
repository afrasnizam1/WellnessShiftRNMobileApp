// src/components/wellness/ScoreGainBanner.tsx
// Shown inside a module once the user finishes it, so they see their effort count.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, Typography, Spacing, Radius, WELLNESS_CATEGORIES } from '../../theme';
import type { ScoreAward } from '../../services/scoreEngine';

export function categoryLabel(key: string): string {
  return WELLNESS_CATEGORIES.find((c) => c.key === key)?.label ?? key;
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function messageFor(award: ScoreAward): { icon: IconName; title: string; sub?: string; color: string } | null {
  const label = categoryLabel(award.category);
  const overall = award.score ? award.score.overall.toFixed(1) : null;
  switch (award.status) {
    case 'awarded': {
      const parts = [
        award.points > 0 ? `+${award.points.toFixed(2)} ${label}` : null,
        ...award.extra.map((e) => `+${e.points.toFixed(2)} ${categoryLabel(e.category)}`),
      ].filter(Boolean);
      return {
        icon: 'trending-up',
        title: parts.join('  ·  '),
        sub: overall ? `Your wellness score is now ${overall}` : undefined,
        color: Colors.success,
      };
    }
    case 'capped':
      return {
        icon: 'checkmark-circle',
        title: `${label} is maxed out for today`,
        sub: 'Nice work. Try a module from another area to keep improving.',
        color: Colors.info,
      };
    case 'already':
      return {
        icon: 'checkmark-circle',
        title: 'Already counted today',
        sub: 'Come back tomorrow to earn points from this again.',
        color: Colors.info,
      };
    case 'no-score':
      return {
        icon: 'information-circle',
        title: 'Take the wellness quiz to start your score',
        color: Colors.warning,
      };
    default:
      return null;
  }
}

export default function ScoreGainBanner({ award }: { award: ScoreAward | null }) {
  if (!award) return null;
  const msg = messageFor(award);
  if (!msg) return null;
  return (
    <View
      style={[styles.wrap, { backgroundColor: msg.color + '15', borderColor: msg.color + '40' }]}
      accessibilityRole="summary"
      accessibilityLabel={[msg.title, msg.sub].filter(Boolean).join('. ')}
    >
      <Ionicons name={msg.icon} size={22} color={msg.color} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: msg.color }]}>{msg.title}</Text>
        {msg.sub ? <Text style={styles.sub}>{msg.sub}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  title: { fontSize: Typography.size.base, fontWeight: '700' },
  sub: { fontSize: Typography.size.sm, color: Colors.textSecondary, marginTop: 2 },
});
