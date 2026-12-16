// src/screens/fitness/HealthTrackerScreen.tsx
// One screen for every simple health tracker: log readings (saved on the phone per account),
// see the latest value with what it means, a trend chart, daily totals for goal trackers,
// healthy ranges and tips. No sample data: a new tracker starts empty.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, Radius, Shadow, Spacing, Typography, fitnessModuleIonIcon, tabBarScrollPadding } from '../../theme';
import ScoreGainBanner from '../../components/wellness/ScoreGainBanner';
import { useRecordWellnessAction } from '../../hooks/useRecordWellnessAction';
import type { ScoreAward } from '../../services/scoreEngine';
import AppScreen from '../../components/common/AppScreen';
import { AnimatedPressable, BackButton, IconBadge } from '../../components/ui';
import { useAppStore } from '../../store';
import {
  dailyTotals, dayKey, formatReading, getTracker, trackerStorage,
  type Tone, type TrackerReading,
} from '../../data/healthTrackers';

const TONE_COLOR: Record<Tone, string> = {
  good: Colors.success,
  ok: '#E8A33A',
  warn: Colors.warning,
  alert: Colors.error,
};

function timeLabel(ts: number): string {
  const d = new Date(ts);
  const today = dayKey(Date.now()) === dayKey(ts);
  const yesterday = dayKey(Date.now() - 86400000) === dayKey(ts);
  const hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (today) return `Today ${hm}`;
  if (yesterday) return `Yesterday ${hm}`;
  return `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })} ${hm}`;
}

function TrendChart({ values, color }: { values: number[]; color: string }) {
  const W = 300;
  const H = 110;
  const pad = 10;
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = pad + (i * (W - pad * 2)) / (values.length - 1);
    const y = H - pad - ((v - min) / span) * (H - pad * 2);
    return { x, y };
  });
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
      <Line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} stroke={Colors.border} strokeWidth={1} />
      <Polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
      {pts.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={3} fill={color} />)}
    </Svg>
  );
}

export default function HealthTrackerScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const uid = useAppStore((s) => s.user?.uid) ?? 'local';
  const tracker = getTracker(route.params?.trackerId ?? 'energy-level');
  const icon = fitnessModuleIonIcon({ id: tracker.id, category: 'trackers' });

  const [items, setItems] = useState<TrackerReading[]>([]);
  const [value, setValue] = useState('');
  const [value2, setValue2] = useState('');
  const [note, setNote] = useState('');
  const [award, setAward] = useState<ScoreAward | null>(null);
  const { recordModule } = useRecordWellnessAction();

  useEffect(() => {
    trackerStorage.list(uid, tracker.id).then(setItems);
  }, [uid, tracker.id]);

  const isDaily = tracker.dailyGoal != null;
  const totals = useMemo(() => (isDaily ? dailyTotals(items) : []), [isDaily, items]);
  const todayTotal = isDaily && totals[0]?.day === dayKey(Date.now()) ? totals[0].total : 0;
  const latest = items[0];
  const verdict = latest ? tracker.interpret(latest) : null;

  const chartValues = useMemo(() => {
    if (isDaily) return totals.slice(0, 14).map((t) => t.total).reverse();
    return items.slice(0, 14).map((r) => r.value).reverse();
  }, [isDaily, totals, items]);

  const save = useCallback(async (v: number, v2?: number) => {
    const next = await trackerStorage.add(uid, tracker.id, {
      ts: Date.now(),
      value: v,
      ...(v2 != null ? { value2: v2 } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    });
    setItems(next);
    setValue('');
    setValue2('');
    setNote('');
    // Logging a reading counts towards the wellness score (once per tracker per day).
    recordModule(tracker.id).then(setAward).catch(() => {});
  }, [uid, tracker.id, note, recordModule]);

  const submit = useCallback(() => {
    const v = parseFloat(value.replace(',', '.'));
    if (!Number.isFinite(v) || v < tracker.min || v > tracker.max) {
      Alert.alert('Check the number', `Enter a value between ${tracker.min} and ${tracker.max}${tracker.unit === '/10' ? '' : ` ${tracker.unit}`}.`);
      return;
    }
    if (tracker.input === 'bp') {
      const d = parseFloat(value2.replace(',', '.'));
      if (!Number.isFinite(d) || d < 30 || d > 160 || d >= v) {
        Alert.alert('Check the reading', 'Enter both numbers: the top (systolic) should be higher than the bottom (diastolic).');
        return;
      }
      save(v, d);
      return;
    }
    save(v);
  }, [value, value2, tracker, save]);

  const confirmDelete = useCallback((r: TrackerReading) => {
    Alert.alert('Delete reading?', `${formatReading(tracker, r)} · ${timeLabel(r.ts)}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => setItems(await trackerStorage.remove(uid, tracker.id, r.id)) },
    ]);
  }, [tracker, uid]);

  const goalPct = isDaily ? Math.min(1, todayTotal / (tracker.dailyGoal ?? 1)) : 0;

  return (
    <AppScreen style={styles.safe}>
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{tracker.title}</Text>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          {/* Latest / today */}
          <View style={[styles.heroCard, { backgroundColor: tracker.color + '14' }]}>
            <IconBadge name={icon} color={tracker.color} size="lg" />
            {isDaily ? (
              <>
                <Text style={styles.heroValue}>
                  {Math.round(todayTotal)}
                  <Text style={styles.heroUnit}> / {tracker.dailyGoal} {tracker.unit}</Text>
                </Text>
                <Text style={styles.heroLabel}>Today</Text>
                <View style={styles.goalTrack}>
                  <View style={[styles.goalFill, { width: `${goalPct * 100}%`, backgroundColor: tracker.color }]} />
                </View>
                {goalPct >= 1 ? <Text style={[styles.verdict, { color: Colors.success }]}>Daily goal reached</Text> : null}
              </>
            ) : latest ? (
              <>
                <Text style={styles.heroValue}>{formatReading(tracker, latest)}</Text>
                <Text style={styles.heroLabel}>Latest · {timeLabel(latest.ts)}</Text>
                {verdict ? (
                  <View style={[styles.pill, { backgroundColor: TONE_COLOR[verdict.tone] + '22' }]}>
                    <Text style={[styles.pillText, { color: TONE_COLOR[verdict.tone] }]}>{verdict.label}</Text>
                  </View>
                ) : null}
              </>
            ) : (
              <>
                <Text style={styles.heroEmpty}>No readings yet</Text>
                <Text style={styles.heroLabel}>Log your first one below</Text>
              </>
            )}
          </View>

          {verdict?.advice ? (
            <View style={[styles.adviceCard, { borderLeftColor: TONE_COLOR[verdict.tone] }]}>
              <Ionicons name={verdict.tone === 'alert' ? 'alert-circle' : 'information-circle'} size={20} color={TONE_COLOR[verdict.tone]} />
              <Text style={styles.adviceText}>{verdict.advice}</Text>
            </View>
          ) : null}

          {/* Log */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{isDaily ? 'Add' : 'Log a reading'}</Text>
            {tracker.input === 'scale' ? (
              <>
                <View style={styles.scaleRow}>
                  {Array.from({ length: tracker.max - tracker.min + 1 }, (_, i) => tracker.min + i).map((n) => (
                    <AnimatedPressable
                      key={n}
                      onPress={() => save(n)}
                      style={[styles.scaleChip, { borderColor: tracker.color + '55' }]}
                      accessibilityRole="button"
                      accessibilityLabel={`${n} out of 10`}
                    >
                      <Text style={[styles.scaleText, { color: tracker.color }]}>{n}</Text>
                    </AnimatedPressable>
                  ))}
                </View>
                <View style={styles.scaleEnds}>
                  <Text style={styles.scaleEnd}>{tracker.scaleLow}</Text>
                  <Text style={styles.scaleEnd}>{tracker.scaleHigh}</Text>
                </View>
              </>
            ) : (
              <>
                {tracker.quickAdd ? (
                  <View style={styles.quickRow}>
                    {tracker.quickAdd.map((q) => (
                      <AnimatedPressable key={q} onPress={() => save(q)} style={[styles.quickChip, { backgroundColor: tracker.color + '18' }]} accessibilityRole="button">
                        <Text style={[styles.quickText, { color: tracker.color }]}>+{q} {tracker.unit}</Text>
                      </AnimatedPressable>
                    ))}
                  </View>
                ) : null}
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder={tracker.label}
                    placeholderTextColor={Colors.textTertiary}
                    value={value}
                    onChangeText={setValue}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                  />
                  {tracker.input === 'bp' ? (
                    <>
                      <Text style={styles.slash}>/</Text>
                      <TextInput
                        style={styles.input}
                        placeholder={tracker.label2}
                        placeholderTextColor={Colors.textTertiary}
                        value={value2}
                        onChangeText={setValue2}
                        keyboardType="number-pad"
                      />
                    </>
                  ) : null}
                </View>
              </>
            )}
            <TextInput
              style={[styles.input, styles.noteInput]}
              placeholder="Note (optional): where, what you were doing…"
              placeholderTextColor={Colors.textTertiary}
              value={note}
              onChangeText={setNote}
            />
            {tracker.input !== 'scale' ? (
              <AnimatedPressable onPress={submit} style={[styles.saveBtn, { backgroundColor: tracker.color }]} accessibilityRole="button">
                <Text style={styles.saveText}>Save</Text>
              </AnimatedPressable>
            ) : null}
          </View>

          <ScoreGainBanner award={award} />

          {/* Trend */}
          {chartValues.length >= 2 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{isDaily ? 'Daily totals' : 'Trend'}</Text>
              <Text style={styles.muted}>Last {chartValues.length} {isDaily ? 'days' : 'readings'}</Text>
              <TrendChart values={chartValues} color={tracker.color} />
            </View>
          ) : null}

          {/* About & ranges */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>About this tracker</Text>
            <Text style={styles.body}>{tracker.about}</Text>
            <View style={styles.ranges}>
              {tracker.ranges.map((r) => (
                <View key={r.label} style={styles.rangeRow}>
                  <View style={[styles.dot, { backgroundColor: TONE_COLOR[r.tone] }]} />
                  <Text style={styles.rangeLabel}>{r.label}</Text>
                  <Text style={styles.rangeDetail}>{r.detail}</Text>
                </View>
              ))}
            </View>
            {tracker.tips.map((t) => (
              <View key={t} style={styles.tipRow}>
                <Ionicons name="bulb-outline" size={16} color={tracker.color} />
                <Text style={styles.tipText}>{t}</Text>
              </View>
            ))}
          </View>

          {/* History */}
          <Text style={styles.sectionTitle}>History</Text>
          {items.length === 0 ? (
            <Text style={styles.muted}>Your readings will appear here.</Text>
          ) : (
            <View style={styles.historyList}>
              {items.slice(0, 60).map((r) => {
                const v = tracker.interpret(r);
                return (
                  <AnimatedPressable key={r.id} onLongPress={() => confirmDelete(r)} style={styles.historyRow} accessibilityHint="Long press to delete">
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyTime}>{timeLabel(r.ts)}</Text>
                      {r.note ? <Text style={styles.historyNote} numberOfLines={2}>{r.note}</Text> : null}
                    </View>
                    <Text style={[styles.historyValue, { color: v ? TONE_COLOR[v.tone] : tracker.color }]}>{formatReading(tracker, r)}</Text>
                  </AnimatedPressable>
                );
              })}
              <Text style={styles.historyHint}>Long-press a reading to delete it</Text>
            </View>
          )}
          <Text style={styles.disclaimer}>General information, not a diagnosis. Follow any targets your clinician has given you.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm, paddingVertical: Spacing.md, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  content: { padding: Spacing.base, gap: Spacing.md, paddingBottom: tabBarScrollPadding },
  heroCard: { borderRadius: Radius.xl, padding: Spacing.xl, alignItems: 'center', gap: Spacing.xs },
  heroValue: { fontSize: Typography.size['3xl'], fontWeight: '800', color: Colors.text, marginTop: Spacing.sm },
  heroUnit: { fontSize: Typography.size.base, fontWeight: '600', color: Colors.textSecondary },
  heroLabel: { fontSize: Typography.size.sm, color: Colors.textSecondary },
  heroEmpty: { fontSize: Typography.size.lg, fontWeight: '700', color: Colors.text, marginTop: Spacing.sm },
  goalTrack: { alignSelf: 'stretch', height: 8, borderRadius: 4, backgroundColor: Colors.white, marginTop: Spacing.sm, overflow: 'hidden' },
  goalFill: { height: 8, borderRadius: 4 },
  verdict: { fontSize: Typography.size.sm, fontWeight: '700', marginTop: Spacing.xs },
  pill: { borderRadius: 999, paddingHorizontal: Spacing.md, paddingVertical: 4, marginTop: Spacing.xs },
  pillText: { fontSize: Typography.size.sm, fontWeight: '700' },
  adviceCard: { flexDirection: 'row', gap: Spacing.sm, backgroundColor: Colors.white, borderRadius: Radius.lg, padding: Spacing.base, borderLeftWidth: 4, ...Shadow.sm },
  adviceText: { flex: 1, fontSize: Typography.size.sm, color: Colors.text, lineHeight: 20 },
  card: { backgroundColor: Colors.white, borderRadius: Radius.lg, padding: Spacing.base, gap: Spacing.sm, ...Shadow.sm },
  cardTitle: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  sectionTitle: { fontSize: Typography.size.lg, fontWeight: '700', color: Colors.text, marginTop: Spacing.sm },
  body: { fontSize: Typography.size.base, color: Colors.textSecondary, lineHeight: 22 },
  muted: { fontSize: Typography.size.sm, color: Colors.textSecondary },
  scaleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  scaleChip: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.white },
  scaleText: { fontSize: Typography.size.md, fontWeight: '700' },
  scaleEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  scaleEnd: { fontSize: Typography.size.xs, color: Colors.textTertiary },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChip: { borderRadius: 999, paddingHorizontal: Spacing.md, paddingVertical: 8 },
  quickText: { fontSize: Typography.size.sm, fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  input: { flex: 1, borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.md, paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, fontSize: Typography.size.base, color: Colors.text },
  noteInput: { flex: 0 },
  slash: { fontSize: Typography.size.xl, color: Colors.textTertiary },
  saveBtn: { borderRadius: Radius.md, paddingVertical: Spacing.md, alignItems: 'center' },
  saveText: { color: Colors.white, fontSize: Typography.size.base, fontWeight: '700' },
  ranges: { gap: 6, marginTop: Spacing.xs },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rangeLabel: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text, minWidth: 92 },
  rangeDetail: { flex: 1, fontSize: Typography.size.sm, color: Colors.textSecondary },
  tipRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  tipText: { flex: 1, fontSize: Typography.size.sm, color: Colors.text, lineHeight: 20 },
  historyList: { backgroundColor: Colors.white, borderRadius: Radius.lg, ...Shadow.sm, overflow: 'hidden' },
  historyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.base, borderBottomWidth: 1, borderBottomColor: Colors.borderLight, gap: Spacing.md },
  historyTime: { fontSize: Typography.size.sm, color: Colors.textSecondary },
  historyNote: { fontSize: Typography.size.xs, color: Colors.textTertiary, marginTop: 2 },
  historyValue: { fontSize: Typography.size.base, fontWeight: '700' },
  historyHint: { fontSize: Typography.size.xs, color: Colors.textTertiary, textAlign: 'center', padding: Spacing.sm },
  disclaimer: { fontSize: Typography.size.xs, color: Colors.textTertiary, textAlign: 'center' },
});
