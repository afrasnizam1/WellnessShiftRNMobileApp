/**
 * Form Coach hub: pick an exercise, see recent sessions and your latest shoulder/neck range.
 */
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { format } from 'date-fns';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, ScreenHeader } from '../../components/ui';
import { Colors, Radius, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { Screen } from '../../navigation/screenNames';
import { useAppStore } from '../../store';
import { EXERCISES, EXERCISE_BY_ID, RANGE_STEPS } from '../../formCoach/exercises';
import { FORM_COACH_SUPPORTED } from '../../formCoach/native';
import { listFormSessions, type SavedFormSession } from '../../services/formCoachStore';

export default function FormCoachScreen() {
  const navigation = useNavigation<any>();
  const uid = useAppStore((s) => s.user?.uid);
  const [sessions, setSessions] = useState<SavedFormSession[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (uid) listFormSessions(uid).then(setSessions).catch(() => {});
    }, [uid]),
  );

  const ranges = sessions.filter((s) => s.exercise === 'rangeCheck' && s.ranges.length);
  const latest = ranges[0];
  const first = ranges[ranges.length - 1];

  return (
    <AppScreen>
      <View style={styles.header}>
        <ScreenHeader title="Form Coach" subtitle="Your camera checks your technique" onBack={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.hero}>
          <Ionicons name="scan-outline" size={26} color={Colors.primary} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.heroTitle}>Counts your reps and coaches your form</Text>
            <Text style={styles.small}>
              Prop your phone up and the camera tracks your joints as you move. Everything happens on your phone: no
              video is recorded or uploaded, only your rep counts and angles are saved.
            </Text>
          </View>
        </AppCard>

        {!FORM_COACH_SUPPORTED ? (
          <AppCard>
            <Text style={styles.body}>Form Coach is on iPhone for now. Android is coming soon.</Text>
          </AppCard>
        ) : null}

        <Text style={styles.section}>EXERCISES</Text>
        {EXERCISES.map((e) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            accessibilityLabel={`${e.name}. ${e.subtitle}`}
            disabled={!FORM_COACH_SUPPORTED}
            onPress={() => navigation.navigate(Screen.formCoachLive, { exercise: e.id })}
          >
            <AppCard style={styles.row}>
              <View style={styles.icon}>
                <Ionicons name={e.icon as any} size={22} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{e.name}</Text>
                <Text style={styles.small}>{e.subtitle}</Text>
                <Text style={styles.tag}>{e.view === 'side' ? 'Side-on to the camera' : 'Facing the camera'}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
            </AppCard>
          </Pressable>
        ))}

        {latest ? (
          <>
            <Text style={styles.section}>YOUR RANGE</Text>
            <AppCard style={{ gap: 8 }}>
              <Text style={styles.small}>
                Latest check {format(new Date(latest.startedAt), 'd MMM')}
                {first && first.id !== latest.id ? ` · compared with ${format(new Date(first.startedAt), 'd MMM')}` : ''}
              </Text>
              {RANGE_STEPS.map((step) => {
                const now = latest.ranges.find((r) => r.key === step.key)?.degrees;
                const then = first && first.id !== latest.id ? first.ranges.find((r) => r.key === step.key)?.degrees : undefined;
                if (now == null) return null;
                const pct = Math.min(1, now / step.normal);
                const change = then != null ? now - then : null;
                return (
                  <View key={step.key} style={{ gap: 4 }}>
                    <View style={styles.rangeHead}>
                      <Text style={styles.body}>{step.label}</Text>
                      <Text style={styles.rangeVal}>
                        {now}°{change ? <Text style={{ color: change > 0 ? Colors.success : Colors.error }}>{`  ${change > 0 ? '▲' : '▼'}${Math.abs(change)}°`}</Text> : null}
                      </Text>
                    </View>
                    <View style={styles.bar}>
                      <View style={[styles.barFill, { width: `${pct * 100}%` }]} />
                    </View>
                  </View>
                );
              })}
              <Text style={styles.tiny}>
                The bar compares with a typical full range. Camera angles are estimates, not a clinical measurement.
              </Text>
            </AppCard>
          </>
        ) : null}

        {sessions.length ? (
          <>
            <Text style={styles.section}>RECENT SESSIONS</Text>
            {sessions.slice(0, 10).map((s) => {
              const info = EXERCISE_BY_ID[s.exercise];
              const detail =
                s.exercise === 'plank'
                  ? `${s.holdSec}s held`
                  : s.exercise === 'rangeCheck'
                    ? s.ranges.map((r) => `${r.degrees}°`).join(' · ')
                    : `${s.reps} reps · ${s.goodReps} good form`;
              return (
                <AppCard key={s.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{info?.name ?? s.exercise}</Text>
                    <Text style={styles.small}>{detail}</Text>
                  </View>
                  <Text style={styles.small}>{format(new Date(s.startedAt), 'd MMM HH:mm')}</Text>
                </AppCard>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.md },
  content: { padding: Spacing.md, paddingBottom: tabBarScrollPadding, gap: Spacing.sm },
  hero: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  heroTitle: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  section: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1, color: Colors.eyebrow, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: Radius.md, backgroundColor: Colors.primaryBg, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  body: { fontSize: Typography.size.base, color: Colors.text },
  small: { fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 18 },
  tiny: { fontSize: Typography.size.xs, color: Colors.textTertiary, lineHeight: 16 },
  tag: { fontSize: Typography.size.xs, color: Colors.primary, fontWeight: '600', marginTop: 2 },
  rangeHead: { flexDirection: 'row', justifyContent: 'space-between' },
  rangeVal: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  bar: { height: 8, borderRadius: 4, backgroundColor: Colors.borderLight, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: Colors.primary },
});
