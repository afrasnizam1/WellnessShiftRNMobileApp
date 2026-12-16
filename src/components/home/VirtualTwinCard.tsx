// src/components/home/VirtualTwinCard.tsx
import React, { memo, useMemo } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, Radius, Shadow } from '../../theme';
import { AnimatedPressable } from '../ui';
import { computeBiologicalAge } from '../../utils/biologicalAge';
import type { WellnessScore } from '../../types';

const TWIN_IMAGE = require('../../assets/home/virtual-twin.png');

type Props = {
  onPress: () => void;
  dateOfBirth?: string | null;
  wellnessScore: WellnessScore | null;
  heightCm?: number;
  weightKg?: number;
};

/**
 * Always-visible entry to the 3D virtual twin on Home. Shows the twin's bio age when we
 * can estimate it, otherwise an invitation to explore.
 */
export default memo(function VirtualTwinCard({ onPress, dateOfBirth, wellnessScore, heightCm, weightKg }: Props) {
  const result = useMemo(() => {
    if (!dateOfBirth || !wellnessScore) return null;
    try {
      return computeBiologicalAge({ dateOfBirth, wellnessScore, heightCm, weightKg });
    } catch {
      return null;
    }
  }, [dateOfBirth, wellnessScore, heightCm, weightKg]);

  let headline = 'Meet your 3D twin';
  let detail = 'A live model of your body, shaped by your wellness score and habits.';
  if (result) {
    const age = Number.isInteger(result.biologicalAge) ? String(result.biologicalAge) : result.biologicalAge.toFixed(1);
    const delta = Math.abs(result.deltaYears).toFixed(1).replace(/\.0$/, '');
    headline = `Your twin is ${age}`;
    detail =
      result.deltaYears === 0
        ? 'Right in line with your actual age. See what moves it.'
        : `${delta} years ${result.deltaYears < 0 ? 'younger' : 'older'} than you. See what moves it.`;
  } else if (wellnessScore && !dateOfBirth) {
    detail = 'Add your date of birth to see your twin’s biological age.';
  }

  return (
    <AnimatedPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${headline}. Open your virtual twin.`}>
      <View style={styles.card}>
        <LinearGradient
          colors={['#2E1240', '#5A2A78']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.glow} pointerEvents="none" />
        <View style={styles.text}>
          <View style={styles.kickerRow}>
            <Ionicons name="body-outline" size={13} color="#E4C9F2" />
            <Text style={styles.kicker}>VIRTUAL TWIN</Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>{headline}</Text>
          <Text style={styles.detail} numberOfLines={3}>{detail}</Text>
          <View style={styles.cta}>
            <Text style={styles.ctaText}>Open twin</Text>
            <Ionicons name="arrow-forward" size={14} color="#2E1240" />
          </View>
        </View>
        <Image source={TWIN_IMAGE} style={styles.twin} resizeMode="contain" />
      </View>
    </AnimatedPressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.xl,
    overflow: 'hidden',
    minHeight: 170,
    paddingLeft: 18,
    ...Shadow.md,
  },
  glow: {
    position: 'absolute',
    right: -30,
    top: 10,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(166, 107, 191, 0.35)',
  },
  text: { flex: 1, paddingVertical: 18, paddingRight: 4, gap: 6 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: '#E4C9F2' },
  title: { fontSize: 20, fontWeight: '700', color: Colors.white },
  detail: { fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.8)' },
  cta: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.white,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  ctaText: { fontSize: 13, fontWeight: '700', color: '#2E1240' },
  twin: { width: 110, height: 170, marginRight: 6 },
});
