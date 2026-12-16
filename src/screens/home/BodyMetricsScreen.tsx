import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, BrandButton, ScreenHeader } from '../../components/ui';
import { Colors, Typography, Spacing, Radius, tabBarScrollPadding } from '../../theme';
import { useAppStore } from '../../store';
import { healthKitService } from '../../services/healthkit';
import {
  computeBodyDayMetrics,
} from '../../services/bodyMetricsService';
import { applyLifestyleMetricsToWellnessScore } from '../../services/lifestyleScoreService';
import { Screen } from '../../navigation/screenNames';

export default function BodyMetricsScreen() {
  const navigation = useNavigation<any>();
  const { user, activity, setActivity, setWellnessScore } = useAppStore();
  const [refreshing, setRefreshing] = useState(false);
  const metrics = useMemo(() => computeBodyDayMetrics(activity), [activity]);
  // Everything Apple Health gave us today (or the latest logged value for vitals).
  const vitals = useMemo(() => {
    if (!activity) return [];
    const rows: { icon: string; label: string; value: string }[] = [];
    const add = (show: unknown, icon: string, label: string, value: string) => {
      if (show) rows.push({ icon, label, value });
    };
    add(activity.steps, 'footsteps-outline', 'Steps today', activity.steps.toLocaleString());
    add(activity.distanceKm, 'map-outline', 'Distance', `${activity.distanceKm} km`);
    add(activity.calories, 'flame-outline', 'Active energy', `${activity.calories} kcal`);
    add(activity.exerciseMinutes, 'stopwatch-outline', 'Exercise', `${activity.exerciseMinutes} min`);
    add(activity.flightsClimbed, 'trending-up-outline', 'Flights climbed', `${activity.flightsClimbed}`);
    add(activity.heartRate, 'heart-outline', 'Heart rate (latest)', `${activity.heartRate} bpm`);
    add(activity.restingHeartRate, 'heart-half-outline', 'Resting heart rate', `${activity.restingHeartRate} bpm`);
    add(activity.hrvMs, 'pulse-outline', 'Heart rate variability', `${activity.hrvMs} ms`);
    add(activity.sleepHours, 'moon-outline', 'Sleep last night', `${activity.sleepHours} h`);
    add(activity.bloodOxygenPct, 'water-outline', 'Blood oxygen', `${activity.bloodOxygenPct}%`);
    add(activity.respiratoryRate, 'leaf-outline', 'Respiratory rate', `${activity.respiratoryRate} /min`);
    add(activity.bloodPressure, 'speedometer-outline', 'Blood pressure',
      activity.bloodPressure ? `${activity.bloodPressure.systolic}/${activity.bloodPressure.diastolic} mmHg` : '');
    add(activity.bloodGlucoseMmol, 'analytics-outline', 'Blood glucose', `${activity.bloodGlucoseMmol} mmol/L`);
    add(activity.weightKg, 'barbell-outline', 'Weight', `${activity.weightKg} kg`);
    add(activity.heightCm, 'resize-outline', 'Height', `${activity.heightCm} cm`);
    return rows;
  }, [activity]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const connected = await healthKitService.isConnected();
      if (!connected) return;
      const snapshot = await healthKitService.getTodayActivity();
      setActivity(snapshot);
      if (user) {
        const updated = await applyLifestyleMetricsToWellnessScore(user.uid, snapshot);
        if (updated) setWellnessScore(updated);
      }
    } finally {
      setRefreshing(false);
    }
  }, [user, setActivity, setWellnessScore]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return (
    <AppScreen style={styles.safe}>
      <View style={styles.header}>
        <ScreenHeader
          title="Body metrics"
          subtitle="Sleep, recovery & strain from Apple Health"
          onBack={() => navigation.goBack()}
        />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <AppCard style={styles.hero}>
          <View style={styles.scoreGrid}>
            <View style={styles.scoreCell}>
              <Text style={styles.scoreValue}>{metrics.recoveryScore || '—'}</Text>
              <Text style={styles.scoreLabel}>Recovery</Text>
              <Text style={styles.scoreHint}>0–100 readiness</Text>
            </View>
            <View style={styles.scoreCell}>
              <Text style={[styles.scoreValue, { color: Colors.fitness }]}>
                {metrics.strainScore.toFixed(1)}
              </Text>
              <Text style={styles.scoreLabel}>Strain</Text>
              <Text style={styles.scoreHint}>0–21 daily load</Text>
            </View>
          </View>
          <View style={styles.sleepRow}>
            <Ionicons name="moon-outline" size={18} color={Colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.sleepTitle}>
                {metrics.hasHealthSleep
                  ? `${metrics.sleepHours} hours last night`
                  : 'Sleep not synced yet'}
              </Text>
              <Text style={styles.sleepSub}>{metrics.sleepQualityLabel}</Text>
            </View>
          </View>
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={styles.cardTitle}>From Apple Health</Text>
          {vitals.length ? (
            vitals.map((v) => (
              <View key={v.label} style={styles.vitalRow}>
                <Ionicons name={v.icon} size={16} color={Colors.primary} />
                <Text style={styles.vitalLabel}>{v.label}</Text>
                <Text style={styles.vitalValue}>{v.value}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.cardBody}>
              No readings yet. Connect Apple Health below, or check that Wellness Shift is allowed
              to read your data in the Health app (Profile → Apps → Wellness Shift).
            </Text>
          )}
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={styles.cardTitle}>Recovery</Text>
          <Text style={styles.cardBody}>{metrics.recoverySummary}</Text>
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={styles.cardTitle}>Strain</Text>
          <Text style={styles.cardBody}>{metrics.strainSummary}</Text>
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={styles.cardTitle}>How this affects you</Text>
          <Text style={styles.cardBody}>
            Sleep and recovery update your sleep category. Strain nudges fitness. Together they
            move your wellness score, and your biological age estimate on Home.
          </Text>
        </AppCard>

        <BrandButton
          label="Open Apple Health permissions"
          variant="outline"
          onPress={() =>
            navigation.getParent()?.navigate(Screen.tabHome, {
              screen: Screen.healthPermissions,
            })
          }
        />
        <BrandButton
          label="Log a meal with photo"
          onPress={() => navigation.navigate(Screen.foodScan)}
        />
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm },
  content: { padding: Spacing.base, gap: Spacing.md, paddingBottom: tabBarScrollPadding },
  hero: { gap: Spacing.md },
  scoreGrid: { flexDirection: 'row', gap: Spacing.sm },
  scoreCell: {
    flex: 1,
    backgroundColor: Colors.surfaceSecondary ?? Colors.primaryLight,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  scoreValue: {
    fontSize: Typography.size['3xl'],
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: -1,
  },
  scoreLabel: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text },
  scoreHint: { fontSize: Typography.size.xs, color: Colors.textSecondary },
  sleepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.md,
    padding: Spacing.sm,
  },
  sleepTitle: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text },
  sleepSub: { fontSize: Typography.size.xs, color: Colors.textSecondary, marginTop: 2 },
  card: { gap: Spacing.xs },
  vitalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderLight,
  },
  vitalLabel: { flex: 1, fontSize: Typography.size.sm, color: Colors.text },
  vitalValue: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text },
  cardTitle: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  cardBody: { fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 20 },
});
