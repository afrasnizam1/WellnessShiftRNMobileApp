/**
 * Form Coach live session: camera + skeleton overlay, rep counter, spoken form cues, summary.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Svg, { Circle, Line } from 'react-native-svg';
import { BrandButton } from '../../components/ui';
import { Colors, Radius, Spacing, Typography } from '../../theme';
import { useAppStore } from '../../store';
import { FormCoach, summarize } from '../../formCoach/coach';
import { CUE_TEXT, EXERCISE_BY_ID, RANGE_STEPS, RANGE_STEP_MS } from '../../formCoach/exercises';
import { PoseCamera, speak, stopSpeaking } from '../../formCoach/native';
import { saveFormSession } from '../../services/formCoachStore';
import type { CoachEvent, CueId, ExerciseId, JointName, Pose, SessionSummary } from '../../formCoach/types';

const BONES: [JointName, JointName][] = [
  ['leftShoulder', 'rightShoulder'], ['leftHip', 'rightHip'],
  ['leftShoulder', 'leftElbow'], ['leftElbow', 'leftWrist'],
  ['rightShoulder', 'rightElbow'], ['rightElbow', 'rightWrist'],
  ['leftShoulder', 'leftHip'], ['rightShoulder', 'rightHip'],
  ['leftHip', 'leftKnee'], ['leftKnee', 'leftAnkle'],
  ['rightHip', 'rightKnee'], ['rightKnee', 'rightAnkle'],
  ['neck', 'nose'], ['leftEar', 'leftEye'], ['rightEar', 'rightEye'], ['leftEye', 'nose'], ['rightEye', 'nose'],
];

const GOOD = '#5BE3A8';
const WARN = '#FFB547';
const NEUTRAL = '#FFFFFF';
const COUNTDOWN = 3;

type Phase = 'setup' | 'countdown' | 'live' | 'summary';

export default function FormCoachLiveScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const exercise: ExerciseId = route.params?.exercise ?? 'squat';
  const info = EXERCISE_BY_ID[exercise];
  const uid = useAppStore((s) => s.user?.uid);

  const [phase, setPhase] = useState<Phase>('setup');
  const [count, setCount] = useState(COUNTDOWN);
  const [camera, setCamera] = useState<'front' | 'back'>('front');
  const [muted, setMuted] = useState(false);
  const [pose, setPose] = useState<Pose | null>(null);
  const [, setTick] = useState(0);
  const [cue, setCue] = useState<CueId | null>(null);
  const [flash, setFlash] = useState<'good' | 'warn' | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [stepStart, setStepStart] = useState<number | null>(null);

  const coach = useRef(new FormCoach(exercise));
  const startedAt = useRef(new Date());
  const mutedRef = useRef(false);
  mutedRef.current = muted;
  const cueTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((text: string) => {
    if (!mutedRef.current) speak(text);
  }, []);

  useEffect(() => () => {
    stopSpeaking();
    if (cueTimer.current) clearTimeout(cueTimer.current);
  }, []);

  // 3-2-1
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (count === 0) {
      coach.current = new FormCoach(exercise);
      startedAt.current = new Date();
      setPhase('live');
      say(exercise === 'rangeCheck' ? RANGE_STEPS[0].instruction : 'Go');
      return;
    }
    say(String(count));
    const id = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [phase, count, exercise, say]);

  const finish = useCallback(async () => {
    stopSpeaking();
    const s = summarize(coach.current, startedAt.current, new Date());
    setSummary(s);
    setPhase('summary');
    const worthSaving = s.reps > 0 || s.holdSec > 0 || s.ranges.length > 0;
    if (uid && worthSaving) saveFormSession(uid, s).catch(() => {});
  }, [uid]);

  const handle = useCallback(
    (events: CoachEvent[]) => {
      for (const e of events) {
        if (e.type === 'rep') {
          setFlash(e.rep.good ? 'good' : 'warn');
          setTimeout(() => setFlash(null), 450);
          if (e.rep.good || !e.rep.issues.length) say(String(e.rep.index));
        } else if (e.type === 'cue') {
          setCue(e.cue);
          if (cueTimer.current) clearTimeout(cueTimer.current);
          cueTimer.current = setTimeout(() => setCue(null), 3000);
          say(CUE_TEXT[e.cue].spoken);
        } else if (e.type === 'step') {
          setStepStart(Date.now());
          if (e.step > 0) say(RANGE_STEPS[e.step].instruction);
        } else if (e.type === 'range') {
          say(`${e.result.degrees} degrees`);
        } else if (e.type === 'done') {
          setTimeout(finish, 600);
        }
      }
    },
    [say, finish],
  );

  const onPose = useCallback(
    (e: { nativeEvent: Pose }) => {
      const p = e.nativeEvent;
      setPose(p);
      if (phase !== 'live') return;
      handle(coach.current.update(p));
      setTick((t) => t + 1);
    },
    [phase, handle],
  );

  const st = coach.current.state;

  // ─── Setup ───────────────────────────────────────────────────────────────────────────
  if (phase === 'setup') {
    return (
      <View style={[styles.dark, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        <StatusBar barStyle="light-content" />
        <TopBar onClose={() => navigation.goBack()} title={info.name} />
        <ScrollView contentContainerStyle={styles.setup}>
          <View style={styles.setupIcon}>
            <Ionicons name={info.view === 'side' ? 'phone-portrait-outline' : 'person-outline'} size={44} color="#fff" />
          </View>
          <Text style={styles.setupTitle}>{info.view === 'side' ? 'Stand side-on to your phone' : 'Face your phone'}</Text>
          {info.setup.map((line, i) => (
            <View key={i} style={styles.setupRow}>
              <Text style={styles.setupNum}>{i + 1}</Text>
              <Text style={styles.setupText}>{line}</Text>
            </View>
          ))}
          <Text style={styles.setupNote}>
            Nothing is recorded. The camera tracks your joints on the phone and only the counts and angles are saved.
          </Text>
        </ScrollView>
        <View style={{ paddingHorizontal: Spacing.lg }}>
          <BrandButton label="Start" onPress={() => { setCount(COUNTDOWN); setPhase('countdown'); }} />
        </View>
      </View>
    );
  }

  // ─── Summary ─────────────────────────────────────────────────────────────────────────
  if (phase === 'summary' && summary) {
    const pct = summary.reps ? Math.round((summary.goodReps / summary.reps) * 100) : 0;
    return (
      <View style={[styles.dark, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        <StatusBar barStyle="light-content" />
        <TopBar onClose={() => navigation.goBack()} title="Session summary" />
        <ScrollView contentContainerStyle={styles.setup}>
          {exercise === 'rangeCheck' ? (
            summary.ranges.map((r) => {
              const normal = RANGE_STEPS.find((s) => s.key === r.key)?.normal ?? 180;
              return (
                <View key={r.key} style={styles.sumRow}>
                  <Text style={styles.sumLabel}>{r.label}</Text>
                  <Text style={styles.sumValue}>{r.degrees}°</Text>
                  <Text style={styles.sumHint}>typical {normal}°</Text>
                </View>
              );
            })
          ) : exercise === 'plank' ? (
            <View style={styles.bigStat}>
              <Text style={styles.bigNum}>{summary.holdSec}s</Text>
              <Text style={styles.bigLabel}>held with a straight body</Text>
            </View>
          ) : (
            <>
              <View style={styles.bigStat}>
                <Text style={styles.bigNum}>{summary.reps}</Text>
                <Text style={styles.bigLabel}>reps · {summary.goodReps} with good form ({pct}%)</Text>
              </View>
              <View style={styles.repDots}>
                {summary.repsDetail.map((r) => (
                  <View key={r.index} style={[styles.repDot, { backgroundColor: r.good ? GOOD : WARN }]}>
                    <Text style={styles.repDotText}>{r.index}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
          {summary.topIssues.length ? (
            <View style={{ gap: 8, marginTop: 12 }}>
              <Text style={styles.sumHead}>Focus on next time</Text>
              {summary.topIssues.map((i) => (
                <View key={i} style={styles.setupRow}>
                  <Ionicons name="arrow-forward-circle" size={18} color={WARN} />
                  <Text style={styles.setupText}>{CUE_TEXT[i].short}</Text>
                </View>
              ))}
            </View>
          ) : summary.reps > 0 ? (
            <Text style={[styles.sumHead, { marginTop: 12 }]}>Great form, every rep looked good.</Text>
          ) : null}
          <Text style={styles.setupNote}>
            Form Coach gives guidance from the camera. It isn’t a medical assessment. Stop if anything hurts.
          </Text>
        </ScrollView>
        <View style={{ paddingHorizontal: Spacing.lg, gap: 10 }}>
          <BrandButton label="Done" onPress={() => navigation.goBack()} />
          <BrandButton label="Go again" variant="outline" onPress={() => { setSummary(null); setCount(COUNTDOWN); setPhase('countdown'); }} />
        </View>
      </View>
    );
  }

  // ─── Camera (countdown + live) ───────────────────────────────────────────────────────
  const tone = flash === 'good' ? GOOD : flash === 'warn' ? WARN : exercise === 'plank' && st.inPosition ? GOOD : NEUTRAL;
  const rangeStep = RANGE_STEPS[st.step];
  const stepElapsed = stepStart ? Math.min(1, (Date.now() - stepStart) / RANGE_STEP_MS) : 0;

  return (
    <View style={styles.dark}>
      <StatusBar barStyle="light-content" />
      <PoseCamera
        style={StyleSheet.absoluteFill}
        active
        cameraPosition={camera}
        onPose={onPose}
        onCameraError={(e) => setCameraError(e.nativeEvent.message)}
      />
      {pose ? (
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          {BONES.map(([a, b]) => {
            const ja = pose.joints[a], jb = pose.joints[b];
            if (!ja || !jb || ja.c < 0.3 || jb.c < 0.3) return null;
            return <Line key={`${a}-${b}`} x1={ja.x} y1={ja.y} x2={jb.x} y2={jb.y} stroke={tone} strokeWidth={4} strokeLinecap="round" opacity={0.9} />;
          })}
          {Object.entries(pose.joints).map(([k, j]) =>
            j && j.c >= 0.3 ? <Circle key={k} cx={j.x} cy={j.y} r={6} fill={tone} /> : null,
          )}
        </Svg>
      ) : null}

      <View style={[styles.hudTop, { paddingTop: insets.top + 8 }]}>
        <TopBar
          onClose={() => (phase === 'live' ? finish() : navigation.goBack())}
          title={info.name}
          right={
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <RoundBtn icon={muted ? 'volume-mute' : 'volume-high'} label={muted ? 'Turn voice on' : 'Mute voice'} onPress={() => { setMuted((m) => !m); stopSpeaking(); }} />
              <RoundBtn icon="camera-reverse-outline" label="Switch camera" onPress={() => setCamera((c) => (c === 'front' ? 'back' : 'front'))} />
            </View>
          }
        />
        {phase === 'live' ? (
          <View style={styles.stats}>
            {exercise === 'rangeCheck' ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>{rangeStep ? `STEP ${st.step + 1} OF ${RANGE_STEPS.length}` : 'DONE'}</Text>
                <Text style={styles.stepText}>{rangeStep?.instruction ?? ''}</Text>
                <View style={styles.rangeRow}>
                  <Text style={styles.statNum}>{st.metric != null ? Math.max(0, st.metric) : '–'}°</Text>
                  <Text style={styles.statSub}>best {st.stepBest}°</Text>
                </View>
                <View style={styles.progress}><View style={[styles.progressFill, { width: `${stepElapsed * 100}%` }]} /></View>
              </View>
            ) : (
              <View style={[styles.statBox, { flexDirection: 'row', alignItems: 'flex-end', gap: 14 }]}>
                <View>
                  <Text style={styles.statLabel}>{exercise === 'plank' ? 'HOLD' : 'REPS'}</Text>
                  <Text style={styles.statNum}>
                    {exercise === 'plank' ? `${Math.floor(st.holdMs / 1000)}s` : st.reps.length}
                  </Text>
                </View>
                {exercise !== 'plank' ? (
                  <View style={{ paddingBottom: 8 }}>
                    <Text style={styles.statSub}>{st.reps.filter((r) => r.good).length} good form</Text>
                    {st.metric != null ? <Text style={styles.statSub}>angle {st.metric}°</Text> : null}
                  </View>
                ) : (
                  <Text style={[styles.statSub, { paddingBottom: 8, color: st.inPosition ? GOOD : WARN }]}>
                    {st.visible ? (st.inPosition ? 'Straight line, keep going' : 'Get into position') : ''}
                  </Text>
                )}
              </View>
            )}
          </View>
        ) : null}
      </View>

      {phase === 'countdown' ? (
        <View style={styles.center} pointerEvents="none">
          <Text style={styles.countdown}>{count}</Text>
          <Text style={styles.countdownHint}>{info.view === 'side' ? 'Get side-on' : 'Face the camera'}</Text>
        </View>
      ) : null}

      {cue ? (
        <View style={styles.cue} pointerEvents="none" accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={20} color="#111" />
          <Text style={styles.cueText}>{CUE_TEXT[cue].short}</Text>
        </View>
      ) : null}

      {cameraError ? (
        <View style={styles.center}>
          <Text style={styles.errText}>{cameraError}</Text>
          <BrandButton label="Open Settings" onPress={() => Linking.openSettings()} compact />
        </View>
      ) : null}

      {phase === 'live' && exercise !== 'rangeCheck' ? (
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
          <BrandButton label="Finish" onPress={finish} />
        </View>
      ) : null}
    </View>
  );
}

function TopBar({ title, onClose, right }: { title: string; onClose: () => void; right?: React.ReactNode }) {
  return (
    <View style={styles.topBar}>
      <RoundBtn icon="close" label="Close" onPress={onClose} />
      <Text style={styles.topTitle} numberOfLines={1}>{title}</Text>
      {right ?? <View style={{ width: 44 }} />}
    </View>
  );
}

function RoundBtn({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.round} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <Ionicons name={icon as any} size={20} color="#fff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: '#05060A' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Spacing.md },
  topTitle: { flex: 1, color: '#fff', fontSize: Typography.size.md, fontWeight: '700', textAlign: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  setup: { padding: Spacing.lg, gap: 14 },
  setupIcon: { alignSelf: 'center', width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center', marginVertical: 8 },
  setupTitle: { color: '#fff', fontSize: Typography.size.xl, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  setupRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  setupNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.primary, color: '#fff', textAlign: 'center', lineHeight: 26, fontWeight: '700', overflow: 'hidden' },
  setupText: { flex: 1, color: 'rgba(255,255,255,0.88)', fontSize: Typography.size.base, lineHeight: 22 },
  setupNote: { color: 'rgba(255,255,255,0.55)', fontSize: Typography.size.sm, lineHeight: 19, marginTop: 10 },
  hudTop: { position: 'absolute', top: 0, left: 0, right: 0, gap: 10 },
  stats: { paddingHorizontal: Spacing.md },
  statBox: { alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: Radius.xl, paddingHorizontal: 16, paddingVertical: 10, maxWidth: '100%' },
  statLabel: { color: 'rgba(255,255,255,0.6)', fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1 },
  statNum: { color: '#fff', fontSize: 52, fontWeight: '800', fontVariant: ['tabular-nums'], lineHeight: 58 },
  statSub: { color: 'rgba(255,255,255,0.8)', fontSize: Typography.size.sm, fontWeight: '600' },
  stepText: { color: '#fff', fontSize: Typography.size.md, fontWeight: '700', marginTop: 4, lineHeight: 22 },
  rangeRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  progress: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', marginTop: 6, overflow: 'hidden' },
  progressFill: { height: 5, backgroundColor: GOOD },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 14, padding: Spacing.xl },
  countdown: { color: '#fff', fontSize: 120, fontWeight: '800' },
  countdownHint: { color: '#fff', fontSize: Typography.size.lg, fontWeight: '700', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, overflow: 'hidden' },
  cue: { position: 'absolute', left: Spacing.lg, right: Spacing.lg, bottom: 140, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: WARN, borderRadius: Radius.xl, paddingHorizontal: 16, paddingVertical: 12 },
  cueText: { color: '#111', fontSize: Typography.size.md, fontWeight: '800', flex: 1 },
  errText: { color: '#fff', fontSize: Typography.size.md, textAlign: 'center' },
  bottom: { position: 'absolute', left: Spacing.lg, right: Spacing.lg, bottom: 0 },
  bigStat: { alignItems: 'center', gap: 4, marginTop: 10 },
  bigNum: { color: '#fff', fontSize: 72, fontWeight: '800' },
  bigLabel: { color: 'rgba(255,255,255,0.8)', fontSize: Typography.size.base, textAlign: 'center' },
  repDots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 10 },
  repDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  repDotText: { color: '#111', fontWeight: '800' },
  sumHead: { color: '#fff', fontSize: Typography.size.md, fontWeight: '700' },
  sumRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.15)' },
  sumLabel: { flex: 1, color: '#fff', fontSize: Typography.size.base },
  sumValue: { color: '#fff', fontSize: Typography.size.xl, fontWeight: '800' },
  sumHint: { color: 'rgba(255,255,255,0.5)', fontSize: Typography.size.sm, width: 84, textAlign: 'right' },
});
