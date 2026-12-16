// src/components/wellness/ModuleCompleteButton.tsx
// "Mark as done" for modules with no natural finish (guides, programmes, topics).
// Unlocks after a minimum time on screen so it can't be tapped straight away.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Typography, Spacing } from '../../theme';
import { BrandButton } from '../ui';
import { FITNESS_MODULES } from '../../data/fitnessData';
import { SCORE_RULES } from '../../services/scoreRules';
import { actionKeyFor, type ScoreAward } from '../../services/scoreEngine';
import { useRecordWellnessAction } from '../../hooks/useRecordWellnessAction';
import { useAppStore } from '../../store';
import ScoreGainBanner from './ScoreGainBanner';

type Props = {
  moduleId: string;
  label?: string;
  minSeconds?: number;
};

export default function ModuleCompleteButton({
  moduleId,
  label = 'Mark as done',
  minSeconds = SCORE_RULES.minSecondsForContentModule,
}: Props) {
  const module = FITNESS_MODULES.find((m) => m.id === moduleId);
  const { recordModule } = useRecordWellnessAction();
  const doneToday = useAppStore((s) =>
    s.todaysScoreActions.includes(actionKeyFor({ source: 'module', sourceId: moduleId })),
  );
  const [secondsLeft, setSecondsLeft] = useState(minSeconds);
  const [saving, setSaving] = useState(false);
  const [award, setAward] = useState<ScoreAward | null>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  // Modules with no wellness category (e.g. 3D anatomy) don't affect the score.
  if (!module?.wellnessCategory) return null;

  if (award) return <ScoreGainBanner award={award} />;

  if (doneToday) {
    return (
      <Text style={styles.done}>✓ Done today. Come back tomorrow to earn points again.</Text>
    );
  }

  const onPress = async () => {
    setSaving(true);
    try {
      setAward(await recordModule(moduleId));
    } finally {
      setSaving(false);
    }
  };

  const locked = secondsLeft > 0;
  return (
    <View style={styles.wrap}>
      <BrandButton
        label={locked ? `${label} (${secondsLeft}s)` : label}
        onPress={onPress}
        disabled={locked}
        loading={saving}
      />
      <Text style={styles.hint}>Finishing this counts towards your wellness score.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.xs },
  hint: { fontSize: Typography.size.xs, color: Colors.textSecondary, textAlign: 'center' },
  done: { fontSize: Typography.size.sm, color: Colors.success, textAlign: 'center', fontWeight: '600' },
});
