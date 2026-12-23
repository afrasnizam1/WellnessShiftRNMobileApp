// src/components/home/TodaysOneThingCard.tsx
//
// One clear action for today, taken from the person's weakest area, instead of a long list.
// Ticks itself off once the module has earned points today (score ledger).
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, Typography, Spacing, Radius } from '../../theme';
import { AppCard } from '../ui';
import { formatScore } from '../../utils/formatScore';

interface Props {
  areaLabel: string;
  areaColor: string;
  areaScore: number;
  moduleTitle: string;
  moduleId: string;
  done: boolean;
  onPress: (moduleId: string) => void;
}

export default function TodaysOneThingCard({
  areaLabel, areaColor, areaScore, moduleTitle, moduleId, done, onPress,
}: Props) {
  return (
    <AppCard
      style={styles.card}
      onPress={() => onPress(moduleId)}
      accessibilityRole="button"
      accessibilityLabel={
        done
          ? `Today's one thing done: ${moduleTitle}. Come back tomorrow.`
          : `Today's one thing: ${moduleTitle}, for ${areaLabel}`
      }
      testID="home_todays_one_thing"
    >
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: done ? Colors.successLight ?? '#E7F8EF' : `${areaColor}1F` }]}>
          <Ionicons
            name={done ? 'checkmark' : 'flash-outline'}
            size={20}
            color={done ? Colors.success ?? '#22A55B' : areaColor}
          />
        </View>
        <View style={styles.body}>
          <Text style={styles.eyebrow}>TODAY'S ONE THING</Text>
          <Text style={[styles.title, done && styles.titleDone]} numberOfLines={2}>
            {moduleTitle}
          </Text>
          <Text style={styles.sub} numberOfLines={2}>
            {done
              ? 'Done for today. Your score is up, come back tomorrow.'
              : `Lifts ${areaLabel}, your lowest area (${formatScore(areaScore)}/10)`}
          </Text>
        </View>
        {!done ? <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} /> : null}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  icon: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: Colors.brand },
  title: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  titleDone: { color: Colors.textSecondary },
  sub: { fontSize: Typography.size.xs, color: Colors.textSecondary, lineHeight: 16 },
});
