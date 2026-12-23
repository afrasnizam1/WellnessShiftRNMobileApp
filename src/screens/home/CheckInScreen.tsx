import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Animated, Vibration, KeyboardAvoidingView } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { sphereEvents } from '../../components/home/bodyHud/sphereEvents';
import { useNavigation } from '@react-navigation/native';
import { Colors, Typography, Spacing, Radius, Shadow, tabBarScrollPadding } from '../../theme';
import { useAppStore } from '../../store';
import { checkInService } from '../../services/checkInService';
import { gamificationService } from '../../services/gamificationService';
import { useRecordWellnessAction } from '../../hooks/useRecordWellnessAction';
import { CHECKIN_CATEGORIES } from '../../services/scoreRules';
import type { ScoreAward } from '../../services/scoreEngine';
import ScoreGainBanner from '../../components/wellness/ScoreGainBanner';
import type { MoodLevel } from '../../types';
import AppScreen from '../../components/common/AppScreen';
import EmojiIcon from '../../components/ui/EmojiIcon';
import DnaLoader from '../../components/ui/DnaLoader';

const MOODS: { emoji: string; label: string; value: MoodLevel; numeric: number }[] = [
  { emoji: '😢', label: 'Struggling', value: 'veryLow', numeric: 1 },
  { emoji: '😔', label: 'Low', value: 'low', numeric: 2 },
  { emoji: '😐', label: 'Okay', value: 'neutral', numeric: 3 },
  { emoji: '🙂', label: 'Good', value: 'good', numeric: 4 },
  { emoji: '😄', label: 'Great', value: 'great', numeric: 5 },
];

const ENERGY = [
  { emoji: '😴', label: 'Exhausted', value: 1 },
  { emoji: '🪫', label: 'Low', value: 2 },
  { emoji: '🔋', label: 'Good', value: 4 },
  { emoji: '⚡', label: 'High', value: 5 },
];

const STRESS = [
  { emoji: '😌', label: 'Low', value: 2 },
  { emoji: '😐', label: 'Medium', value: 5 },
  { emoji: '😰', label: 'High', value: 8 },
];

export default function CheckInScreen() {
  const navigation = useNavigation<any>();
  const { user, setCheckInMeta } = useAppStore();
  const [mood, setMood] = useState<MoodLevel | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedStreak, setSavedStreak] = useState(0);
  const pop = useRef(new Animated.Value(0)).current;
  const [award, setAward] = useState<ScoreAward | null>(null);
  const { record } = useRecordWellnessAction();

  useEffect(() => {
    if (!user) return;
    checkInService.getTodaysCheckIn(user.uid).then((existing) => {
      if (!existing) return;
      setMood(existing.mood);
      setEnergy(existing.energy);
      setStress(existing.stress);
      setNotes(existing.notes ?? '');
    });
  }, [user?.uid]);

  const handleSave = async () => {
    if (!user || mood == null || energy == null || stress == null) return;
    setSaving(true);
    try {
      await checkInService.saveCheckIn(user.uid, {
        mood,
        energy,
        stress,
        notes: notes.trim() || undefined,
      });
      const [streak, checkedIn, todaysCheckIn] = await Promise.all([
        checkInService.getCheckInStreak(user.uid),
        checkInService.hasCheckedInToday(user.uid),
        checkInService.getTodaysCheckIn(user.uid),
      ]);
      setCheckInMeta({ streak, hasCheckedInToday: checkedIn, todaysCheckIn });
      gamificationService.evaluateAchievements(user.uid).catch(() => {});
      // Checking in counts towards the wellness score (once per day).
      const checkInAward = await record({
        source: 'checkin',
        sourceId: 'daily',
        category: CHECKIN_CATEGORIES[0],
      }).catch(() => null);
      setAward(checkInAward && checkInAward.points > 0 ? checkInAward : null);
      setSavedStreak(streak);
      setSaved(true);
      Vibration.vibrate([0, 40, 60, 40]);
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
      // The Home sphere celebrates when you get back.
      sphereEvents.celebrate({
        label: 'Done',
        icon: 'star',
        color: '#5BE3A8',
        caption:
          streak > 1
            ? `Check-in done! That's a ${streak}-day streak. Your sphere just got stronger.`
            : 'Check-in done! Your sphere just got stronger. Come back tomorrow to start a streak.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (saved) {
    const moodLabel = MOODS.find((m) => m.value === mood)?.label ?? '';
    return (
      <AppScreen style={[styles.safe, styles.centered]}>
        <Animated.View
          style={[
            styles.doneBadge,
            { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }], opacity: pop },
          ]}
        >
          <Ionicons name="checkmark" size={54} color={Colors.white} />
        </Animated.View>
        <Text style={styles.savedTitle}>Check-in done</Text>
        <Text style={styles.savedSub}>
          {savedStreak > 1 ? `${savedStreak}-day streak. Brilliant consistency.` : 'Nice start. Check in again tomorrow to build a streak.'}
        </Text>
        <View style={styles.savedChips}>
          {moodLabel ? <Text style={styles.savedChip}>Mood · {moodLabel}</Text> : null}
          <Text style={styles.savedChip}>Energy · {ENERGY.find((e) => e.value === energy)?.label}</Text>
          <Text style={styles.savedChip}>Stress · {STRESS.find((x) => x.value === stress)?.label}</Text>
        </View>
        {award ? (
          <View style={styles.savedAward}>
            <ScoreGainBanner award={award} />
          </View>
        ) : null}
        <Text style={styles.savedHint}>This feeds your wellness sphere, streak and Coach summary.</Text>
        <TouchableOpacity accessibilityRole="button" style={[styles.saveBtn, styles.doneBtn]} onPress={() => navigation.goBack()}>
          <Text style={styles.saveBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </AppScreen>
    );
  }

  return (
    <AppScreen style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Daily Check-In</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Android 15+ draws edge-to-edge and no longer resizes for the keyboard: lift the form ourselves. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>How are you feeling today?</Text>
        <Text style={styles.introSub}>Quick check-in to track your wellness</Text>

        <Text style={styles.sectionLabel}>Mood</Text>
        <View style={styles.optionRow}>
          {MOODS.map((m) => (
            <TouchableOpacity accessibilityRole="button"
              key={m.value}
              style={[styles.option, mood === m.value && styles.optionActive]}
              onPress={() => setMood(m.value)}
            >
              <EmojiIcon emoji={m.emoji} size={44} />
              <Text style={[styles.optionLabel, mood === m.value && styles.optionLabelActive]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Energy</Text>
        <View style={styles.optionRow}>
          {ENERGY.map((e) => (
            <TouchableOpacity accessibilityRole="button"
              key={e.value}
              style={[styles.option, energy === e.value && styles.optionActive]}
              onPress={() => setEnergy(e.value)}
            >
              <EmojiIcon emoji={e.emoji} size={44} />
              <Text style={[styles.optionLabel, energy === e.value && styles.optionLabelActive]}>
                {e.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Stress</Text>
        <View style={styles.optionRow}>
          {STRESS.map((s) => (
            <TouchableOpacity accessibilityRole="button"
              key={s.value}
              style={[styles.option, stress === s.value && styles.optionActive]}
              onPress={() => setStress(s.value)}
            >
              <EmojiIcon emoji={s.emoji} size={44} />
              <Text style={[styles.optionLabel, stress === s.value && styles.optionLabelActive]}>
                {s.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Anything to note?</Text>
        <TextInput
          style={styles.notesInput}
          placeholder="Optional note..."
          placeholderTextColor={Colors.textTertiary}
          value={notes}
          onChangeText={setNotes}
          multiline
        />

        <TouchableOpacity accessibilityRole="button"
          style={[
            styles.saveBtn,
            (mood == null || energy == null || stress == null || saving) && styles.saveBtnDisabled,
          ]}
          onPress={handleSave}
          disabled={mood == null || energy == null || stress == null || saving}
        >
          {saving ? (
            <DnaLoader color={Colors.white} />
          ) : (
            <Text style={styles.saveBtnText}>Save Check-In</Text>
          )}
        </TouchableOpacity>
        {mood == null || energy == null || stress == null ? (
          <Text style={styles.missingHint}>
            Pick {[mood == null && 'mood', energy == null && 'energy', stress == null && 'stress'].filter(Boolean).join(', ')} to save
          </Text>
        ) : null}
      </ScrollView>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  centered: { justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { width: 40 },
  backText: { fontSize: 32, color: Colors.primary, lineHeight: 38 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  content: { padding: Spacing.base, gap: Spacing.lg, paddingBottom: tabBarScrollPadding },
  intro: { fontSize: Typography.size.xl, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  introSub: { fontSize: Typography.size.sm, color: Colors.textSecondary, textAlign: 'center', marginTop: -Spacing.sm },
  sectionLabel: { fontSize: Typography.size.xs, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.8 },
  optionRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  option: {
    flexGrow: 1,
    minWidth: '18%',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  optionActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryBg },
  optionEmoji: { fontSize: 28 },
  optionLabel: { fontSize: Typography.size.xs, color: Colors.textSecondary, textAlign: 'center', fontWeight: '500' },
  optionLabelActive: { color: Colors.primary, fontWeight: '700' },
  notesInput: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    minHeight: 90,
    textAlignVertical: 'top',
    fontSize: Typography.size.base,
    color: Colors.text,
  },
  saveBtn: { backgroundColor: Colors.primary, borderRadius: Radius.xl, paddingVertical: Spacing.base, alignItems: 'center', ...Shadow.md },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { color: Colors.white, fontSize: Typography.size.base, fontWeight: '700' },
  savedEmoji: { fontSize: 64 },
  savedTitle: { fontSize: Typography.size.xl, fontWeight: '700', color: Colors.text, marginTop: Spacing.md },
  doneBadge: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: '#2BB673',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    ...Shadow.md,
  },
  savedSub: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', marginTop: 6, paddingHorizontal: Spacing.xl },
  savedChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: Spacing.lg, paddingHorizontal: Spacing.lg },
  savedChip: {
    fontSize: 13,
    color: Colors.text,
    backgroundColor: Colors.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  savedAward: { alignSelf: 'stretch', paddingHorizontal: Spacing.xl, marginTop: Spacing.lg },
  savedHint: { fontSize: 13, color: Colors.textTertiary, textAlign: 'center', marginTop: Spacing.lg, paddingHorizontal: Spacing.xl },
  doneBtn: { alignSelf: 'stretch', marginHorizontal: Spacing.xl, marginTop: Spacing.xl },
  missingHint: { fontSize: 13, color: Colors.textTertiary, textAlign: 'center', marginTop: Spacing.sm },
});
