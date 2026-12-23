import React, { useEffect, useMemo, useRef, useState } from 'react';
import ExerciseDemo from '../../components/fitness/ExerciseDemo';
import { poseFor } from '../../data/exercisePoses';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Vibration } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../../store';
import { trackerStorage } from '../../data/healthTrackers';
import type { GuidedStep } from '../../data/guidedProgramContent';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Colors, Typography, Spacing, Radius, Shadow, tabBarScrollPadding } from '../../theme';
import type { FitnessModule } from '../../types';
import { getGuidedProgram } from '../../data/guidedProgramContent';
import AppScreen from '../../components/common/AppScreen';
import MindfulnessToolkit from '../../components/fitness/MindfulnessToolkit';
import ModuleCompleteButton from '../../components/wellness/ModuleCompleteButton';
import EmojiIcon from '../../components/ui/EmojiIcon';
import { fitnessModuleIonIcon } from '../../theme/fitnessModuleIcons';


/** Seconds for a step from text like "1 min", "30s", "10–15 min", "30s each leg". Null when it is reps. */
function stepSeconds(duration?: string): number | null {
  if (!duration) return null;
  const d = duration.toLowerCase();
  if (/×|x\s*\d/.test(d) && !/min|sec|s\b/.test(d)) return null;
  const n = parseFloat(d);
  if (!Number.isFinite(n)) return null;
  if (d.includes('min')) return Math.round(n * 60);
  if (/\d\s*s\b|sec/.test(d)) return Math.round(n);
  return null;
}

function GuidedSessionPlayer({ steps, color, title, visible, onClose, onComplete }: {
  steps: GuidedStep[]; color: string; title: string; visible: boolean; onClose: () => void; onComplete: (minutes: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);
  const startedAt = useRef(Date.now());
  const step = steps[index];
  const total = stepSeconds(step?.duration);

  useEffect(() => {
    if (!visible) return;
    setIndex(0); setDone(false); setPaused(false); startedAt.current = Date.now();
  }, [visible]);

  useEffect(() => { setLeft(total); setPaused(false); }, [index, total]);

  useEffect(() => {
    if (!visible || done || paused || left == null) return;
    if (left <= 0) { Vibration.vibrate(400); return; }
    const t = setTimeout(() => setLeft((v) => (v == null ? v : v - 1)), 1000);
    return () => clearTimeout(t);
  }, [visible, done, paused, left]);

  const next = () => {
    if (index < steps.length - 1) setIndex(index + 1);
    else {
      setDone(true);
      onComplete(Math.max(1, Math.round((Date.now() - startedAt.current) / 60000)));
    }
  };
  const mmss = (v: number) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[player.wrap, { paddingTop: insets.top + Spacing.sm, paddingBottom: insets.bottom + Spacing.base }]}>
        <View style={player.top}>
          <TouchableOpacity accessibilityRole="button" onPress={onClose} hitSlop={12} accessibilityLabel="Close session">
            <Ionicons name="close" size={28} color={Colors.text} />
          </TouchableOpacity>
          <Text style={player.topTitle} numberOfLines={1}>{title}</Text>
          <Text style={player.count}>{done ? '' : `${index + 1}/${steps.length}`}</Text>
        </View>
        <View style={player.progressTrack}>
          <View style={[player.progressFill, { backgroundColor: color, width: `${((done ? steps.length : index) / steps.length) * 100}%` }]} />
        </View>
        {done ? (
          <View style={player.center}>
            <Ionicons name="checkmark-circle" size={88} color={Colors.success} />
            <Text style={player.stepTitle}>Session complete</Text>
            <Text style={player.stepBody}>Nice work. Notice how your body feels now compared with when you started.</Text>
            <TouchableOpacity accessibilityRole="button" onPress={onClose} style={[player.primary, { backgroundColor: color }]}>
              <Text style={player.primaryText}>Finish</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={player.center}>
              <Text style={[player.stepNum, { color }]}>Step {index + 1}</Text>
              <Text style={player.stepTitle}>{step.title}</Text>
              {(() => {
                const pose = poseFor(step.title, step.description);
                return pose ? <ExerciseDemo pose={pose} name={step.title} size={170} color={color} /> : null;
              })()}
              {left != null ? (
                <Text style={[player.timer, { color: left <= 0 ? Colors.success : Colors.text }]}>{left <= 0 ? 'Done' : mmss(left)}</Text>
              ) : step.duration ? (
                <Text style={[player.reps, { color }]}>{step.duration}</Text>
              ) : null}
              <ScrollView style={{ maxHeight: 220 }}>
                <Text style={player.stepBody}>{step.description}</Text>
              </ScrollView>
            </View>
            <View style={player.controls}>
              <TouchableOpacity accessibilityRole="button" onPress={() => index > 0 && setIndex(index - 1)} style={player.round} disabled={index === 0} accessibilityLabel="Previous step">
                <Ionicons name="play-back" size={24} color={index === 0 ? Colors.textTertiary : Colors.text} />
              </TouchableOpacity>
              {left != null && left > 0 ? (
                <TouchableOpacity accessibilityRole="button" onPress={() => setPaused((p) => !p)} style={[player.bigRound, { backgroundColor: color }]} accessibilityLabel={paused ? 'Resume' : 'Pause'}>
                  <Ionicons name={paused ? 'play' : 'pause'} size={32} color={Colors.white} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity accessibilityRole="button" onPress={next} style={[player.bigRound, { backgroundColor: color }]} accessibilityLabel="Next step">
                  <Ionicons name={index === steps.length - 1 ? 'checkmark' : 'arrow-forward'} size={32} color={Colors.white} />
                </TouchableOpacity>
              )}
              <TouchableOpacity accessibilityRole="button" onPress={next} style={player.round} accessibilityLabel="Skip to next step">
                <Ionicons name="play-forward" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

export default function GuidedProgramScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const module: FitnessModule | undefined = route.params?.module;
  const uid = useAppStore((st) => st.user?.uid) ?? 'local';
  const [playing, setPlaying] = useState(false);
  const program = useMemo(() => (module ? getGuidedProgram(module) : null), [module]);
  if (!module || !program) return null;
  if (module.id === 'mindfulness-toolkit') return <MindfulnessToolkit />;

  const sessionSteps: GuidedStep[] = [
    ...(program.warmup ? [{ title: 'Warm-up', description: program.warmup }] : []),
    ...program.steps,
    ...(program.cooldown ? [{ title: 'Cool-down', description: program.cooldown }] : []),
  ];
  const onComplete = (minutes: number) => {
    if (module.category === 'mindBody') {
      trackerStorage.add(uid, 'mindfulness-tracker', { ts: Date.now(), value: minutes, note: module.title }).catch(() => {});
    }
  };

  return (
    <AppScreen style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{module.title}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { backgroundColor: module.color + '15' }]}>
          <EmojiIcon emoji={module.icon} name={fitnessModuleIonIcon(module)} color={module.color} size={76} style={styles.heroIcon} />
          <Text style={[styles.heroTitle, { color: module.color }]}>{module.title}</Text>
          <Text style={styles.heroSub}>{program.intro}</Text>
          <TouchableOpacity onPress={() => setPlaying(true)} style={[styles.startBtn, { backgroundColor: module.color }]} accessibilityRole="button">
            <Ionicons name="play" size={18} color={Colors.white} />
            <Text style={styles.startText}>Start guided session</Text>
          </TouchableOpacity>
        </View>

        {program.warmup ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Warm-up</Text>
            <Text style={styles.cardBody}>{program.warmup}</Text>
          </View>
        ) : null}

        {program.steps.map((step, index) => (
          <View key={`${step.title}-${index}`} style={styles.stepCard}>
            <View style={styles.stepHeader}>
              <View style={[styles.stepNum, { backgroundColor: module.color }]}>
                <Text style={styles.stepNumText}>{index + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>{step.title}</Text>
                {step.duration ? (
                  <Text style={styles.stepDuration}>{step.duration}</Text>
                ) : null}
              </View>
            </View>
            <Text style={styles.stepBody}>{step.description}</Text>
            {(() => {
              const pose = poseFor(step.title, step.description);
              return pose ? (
                <View style={styles.demoRow}>
                  <ExerciseDemo pose={pose} name={step.title} size={132} color={module.color} compact />
                </View>
              ) : null;
            })()}
          </View>
        ))}

        {program.cooldown ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Cool-down</Text>
            <Text style={styles.cardBody}>{program.cooldown}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Tips</Text>
          {program.tips.map((tip) => (
            <View key={tip} style={styles.tipRow}>
              <Text style={styles.tipBullet}>•</Text>
              <Text style={styles.tipText}>{tip}</Text>
            </View>
          ))}
        </View>

        <ModuleCompleteButton moduleId={module.id} label="I've done this session" />

        <View style={{ height: Spacing.xl }} />
      </ScrollView>
      <GuidedSessionPlayer
        steps={sessionSteps}
        color={module.color}
        title={module.title}
        visible={playing}
        onClose={() => setPlaying(false)}
        onComplete={onComplete}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  demoRow: { alignItems: 'center', marginTop: 10 },
  safe: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { width: 40 },
  backText: { fontSize: 32, color: Colors.primary, lineHeight: 38 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  content: { padding: Spacing.base, gap: Spacing.md, paddingBottom: tabBarScrollPadding },
  hero: { borderRadius: Radius.xl, padding: Spacing.xl, alignItems: 'center', gap: Spacing.sm },
  heroIcon: { marginBottom: 4 },
  heroTitle: { fontSize: Typography.size.xl, fontWeight: '700', textAlign: 'center' },
  heroSub: { fontSize: Typography.size.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  card: { backgroundColor: Colors.white, borderRadius: Radius.lg, padding: Spacing.base, ...Shadow.sm, gap: Spacing.sm },
  cardLabel: { fontSize: Typography.size.xs, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  cardBody: { fontSize: Typography.size.base, color: Colors.text, lineHeight: 22 },
  stepCard: { backgroundColor: Colors.white, borderRadius: Radius.lg, padding: Spacing.base, ...Shadow.sm, gap: Spacing.sm },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  stepNum: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: Colors.white, fontWeight: '700', fontSize: Typography.size.sm },
  stepTitle: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  stepDuration: { fontSize: Typography.size.xs, color: Colors.primary, fontWeight: '600', marginTop: 2 },
  stepBody: { fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 20 },
  tipRow: { flexDirection: 'row', gap: Spacing.sm },
  tipBullet: { color: Colors.primary, fontWeight: '700' },
  tipText: { flex: 1, fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 20 },
  startBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, marginTop: Spacing.sm },
  startText: { color: Colors.white, fontSize: Typography.size.base, fontWeight: '700' },
});

const player = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing.base },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  topTitle: { flex: 1, textAlign: 'center', fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  count: { width: 40, textAlign: 'right', fontSize: Typography.size.sm, color: Colors.textSecondary },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: Colors.border, marginTop: Spacing.md, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, paddingHorizontal: Spacing.sm },
  stepNum: { fontSize: Typography.size.sm, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  stepTitle: { fontSize: Typography.size['2xl'], fontWeight: '800', color: Colors.text, textAlign: 'center' },
  timer: { fontSize: 64, fontWeight: '800', fontVariant: ['tabular-nums'] },
  reps: { fontSize: Typography.size.xl, fontWeight: '700' },
  stepBody: { fontSize: Typography.size.base, color: Colors.textSecondary, textAlign: 'center', lineHeight: 24 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xl, paddingVertical: Spacing.lg },
  round: { width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  bigRound: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  primary: { borderRadius: 999, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md, marginTop: Spacing.md },
  primaryText: { color: Colors.white, fontSize: Typography.size.base, fontWeight: '700' },
});
