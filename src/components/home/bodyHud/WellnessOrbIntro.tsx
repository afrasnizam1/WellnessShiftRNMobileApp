/**
 * "Meet your Wellness Orb" — a short walkthrough shown the first time someone reaches Home
 * after the questionnaire (and any time from the ⓘ on the orb card). Uses the real orb with
 * the person's own scores: what the orb is, what each slice means, the Pulse, how it updates.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import WellnessSphereView from './WellnessSphereView';
import OnboardingFilm, { hasSeenWelcomeFilm } from '../../onboarding/OnboardingFilm';
import { HUD_CATEGORY_COUNT, buildCategoryHudRings } from './bodyHudRings';
import { WELLNESS_CATEGORIES } from '../../../theme';
import type { WellnessCategoryKey, WellnessScore } from '../../../types';

const C = {
  bg: '#0B0D12',
  text: '#F5F7FA',
  muted: '#A3ACB9',
  dim: '#6B7380',
  line: 'rgba(255,255,255,0.12)',
  button: '#F5F7FA',
  buttonText: '#0B0D12',
};

/** Everything the orb keeps an eye on, shown on the "always on" step. */
const ASSISTANT: { icon: string; color: string; title: string; text: string }[] = [
  { icon: 'heart', color: '#FF4D8D', title: 'Live heart rate', text: 'Spots when your heart rate climbs, switches to Training mode and beats in time with you.' },
  { icon: 'flash', color: '#FFD166', title: 'Workouts and runs', text: 'Knows when you are running or training, with your zone, pace and calories burned.' },
  { icon: 'footsteps', color: '#3DCCF5', title: 'Steps and distance', text: 'Counts every step and kilometre, and celebrates the moment you hit your goal.' },
  { icon: 'moon', color: '#A78BFA', title: 'Sleep', text: 'Reads last night’s sleep and tells you if recovery needs attention.' },
  { icon: 'pulse', color: '#5BE3A8', title: 'Resting heart and HRV', text: 'Tracks your resting heart rate and heart rate variability over time.' },
  { icon: 'happy', color: '#F7B267', title: 'Mood, energy and stress', text: 'Learns from your daily check-ins and builds your streak.' },
  { icon: 'trophy', color: '#F7B267', title: 'Celebrates your wins', text: 'Every point your wellness score goes up, the orb explodes to say well done.' },
  { icon: 'sparkles', color: '#E4C9F2', title: 'Tells you what matters', text: 'Spells your best facts in dots and turns your data into a clear next step.' },
];

const HOME_CATEGORIES = WELLNESS_CATEGORIES.slice(0, HUD_CATEGORY_COUNT);
/** Same as the orb card: Fitness reads best as white on the dark orb. */
const COLOR_OVERRIDES: Partial<Record<string, string>> = { fitness: '#FFFFFF' };
/** How long each slice stays highlighted while the slices step tours them. */
const TOUR_MS = 3200;

type Props = {
  visible: boolean;
  wellnessScore: WellnessScore | null;
  onClose: () => void;
};

export default function WellnessOrbIntro({ visible, wellnessScore, onClose }: Props) {
  const insets = useSafeAreaInsets();
  // Short phones: the orb gives up height so the explanation still has room.
  const { height: winH } = useWindowDimensions();
  const orbHeight = Math.min(340, Math.round(winH * 0.4));
  const [step, setStep] = useState(0);
  // The welcome film plays first only if it hasn't played on this device yet (it normally
  // played on first open), then the walkthrough. null = still checking.
  const [cinematic, setCinematic] = useState<boolean | null>(null);
  const [sel, setSel] = useState(0);
  const [fill, setFill] = useState<{ index: number; n: number; label: string } | null>(null);

  const rings = useMemo(
    () =>
      buildCategoryHudRings(
        HOME_CATEGORIES.map((cat) => ({
          key: cat.key as WellnessCategoryKey,
          label: cat.label,
          color: COLOR_OVERRIDES[cat.key] ?? cat.color,
        })),
        wellnessScore?.categories,
      ),
    [wellnessScore?.categories],
  );
  const pcts = useMemo(() => rings.map((r) => r.pct), [rings]);
  const colors = useMemo(() => rings.map((r) => r.color), [rings]);
  const overall = wellnessScore ? Math.max(0, Math.min(10, wellnessScore.overall)).toFixed(1) : '';

  const highlight = (index: number) => {
    const r = rings[index];
    if (!r) return;
    setSel(index);
    setFill((f) => ({ index, n: (f?.n ?? 0) + 1, label: r.hasData ? r.valueLabel : '' }));
  };

  // Start fresh each time it opens.
  useEffect(() => {
    if (visible) {
      setCinematic(null);
      hasSeenWelcomeFilm().then((seen) => setCinematic(!seen));
      setStep(0);
      setSel(0);
      setFill(null);
    }
  }, [visible]);

  // On the slices step, tour the slices one by one so each fills to 100% and shows its score.
  useEffect(() => {
    if (!visible || step !== 1) return;
    let i = 0;
    highlight(i);
    const timer = setInterval(() => {
      i = (i + 1) % rings.length;
      highlight(i);
    }, TOUR_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, step, rings.length]);

  const steps = [
    {
      title: 'Welcome to your Wellness Orb',
      body: (
        <Text style={styles.body}>
          This is a living picture of your wellbeing, built from your questionnaire answers.
          {overall ? ` Your overall wellness score is ${overall} out of 10.` : ''} Every few
          seconds the dots gather to spell it out.
        </Text>
      ),
    },
    {
      title: '8 slices, 8 parts of your life',
      body: (
        <>
          <Text style={styles.body}>
            Each coloured slice is one area of your wellness. The more of it that's lit, the higher
            your score there, out of 10. Tap a slice or a name to see it.
          </Text>
          <View style={styles.legend}>
            {rings.map((r, i) => (
              <Pressable
                key={r.id}
                onPress={() => highlight(i)}
                style={[styles.legendItem, sel === i && { borderColor: r.color }]}
                accessibilityRole="button"
                accessibilityLabel={`${r.name}: ${r.hasData ? `${r.valueLabel} out of 10` : 'no score yet'}`}
              >
                <View style={[styles.dot, { backgroundColor: r.color }]} />
                <Text style={styles.legendName} numberOfLines={1}>
                  {r.name}
                </Text>
                <Text style={styles.legendValue}>{r.hasData ? r.valueLabel : '—'}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ),
    },
    {
      title: 'The core is your daily Pulse',
      body: (
        <Text style={styles.body}>
          The glowing centre shows how today is going. Every healthy action you log (a check-in,
          a workout, water, a good night's sleep) makes it glow brighter and beat stronger. Tap
          the middle of the orb to see your overall score and today's progress.
        </Text>
      ),
    },
    {
      title: 'Your always-on health assistant',
      body: (
        <View style={styles.assistList}>
          <Text style={[styles.body, styles.assistIntro]}>
            Connect Apple Health and an Apple Watch, and the orb watches over you all day:
          </Text>
          {ASSISTANT.map((a) => (
            <View key={a.title} style={styles.assistRow}>
              <View style={[styles.assistIcon, { backgroundColor: a.color + '26', borderColor: a.color + '55' }]}>
                <Ionicons name={a.icon} size={16} color={a.color} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.assistTitle}>{a.title}</Text>
                <Text style={styles.assistText}>{a.text}</Text>
              </View>
            </View>
          ))}
        </View>
      ),
    },
    {
      title: 'It grows with you',
      body: (
        <View style={styles.list}>
          {[
            'Check-ins and questionnaires update your slice scores.',
            'Apple Health adds your steps, sleep and heart rate automatically.',
            'Finishing your daily plan lifts the slices it is linked to.',
            'The orb refreshes every time you open Home, so you can watch it fill up.',
          ].map((line) => (
            <View key={line} style={styles.listRow}>
              <Text style={styles.bullet}>•</Text>
              <Text style={[styles.body, styles.listText, styles.flex]}>{line}</Text>
            </View>
          ))}
        </View>
      ),
    },
  ];
  const last = step === steps.length - 1;
  // The slices step lists all 8 areas, so the orb shrinks there to keep everything on one screen.
  const compact = step === 1;
  // The assistant step is a list: no orb there, so every line fits on one screen.
  const noOrb = step === 3;
  const orbH = noOrb ? 0 : compact ? Math.min(230, Math.round(winH * 0.26)) : orbHeight;

  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.topRow}>
          <Text style={styles.stepCount}>
            {step + 1} / {steps.length}
          </Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Skip introduction">
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        </View>

        <View style={[styles.orb, { height: orbH, marginTop: noOrb ? 0 : compact ? 4 : orbHeight < 300 ? 12 : 28 }, noOrb && styles.orbHidden]}>
          <WellnessSphereView
            pcts={pcts}
            colors={colors}
            selected={sel}
            paused={false}
            active={visible && cinematic === false}
            onPick={highlight}
            fill={fill}
            scoreLabel={overall}
          />
        </View>

        <ScrollView style={styles.flex} contentContainerStyle={[styles.copy, noOrb && styles.copyTop]}>
          <Text style={[styles.title, (compact || noOrb) && styles.titleCompact]}>{steps[step].title}</Text>
          {steps[step].body}
        </ScrollView>

        <View style={styles.dots}>
          {steps.map((s, i) => (
            <View key={s.title} style={[styles.pageDot, i === step && styles.pageDotOn]} />
          ))}
        </View>
        <View style={styles.buttons}>
          {step > 0 ? (
            <Pressable onPress={() => setStep(step - 1)} style={[styles.btn, styles.btnGhost]} accessibilityRole="button">
              <Text style={styles.btnGhostText}>Back</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => (last ? onClose() : setStep(step + 1))}
            style={[styles.btn, styles.btnMain]}
            accessibilityRole="button"
            testID="orb_intro_next"
          >
            <Text style={styles.btnMainText}>{last ? 'Start exploring' : 'Next'}</Text>
          </Pressable>
        </View>
        {cinematic === null ? <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} /> : null}
        {cinematic ? (
          <OnboardingFilm onDone={() => setCinematic(false)} doneLabel="Meet your orb" />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  assistList: { gap: 7 },
  assistIntro: { marginBottom: 2 },
  assistRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  assistIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assistTitle: { color: '#F5F7FA', fontSize: 14, fontWeight: '700' },
  assistText: { color: '#A3ACB9', fontSize: 12, lineHeight: 16, marginTop: 1 },
  root: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 20 },
  flex: { flex: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepCount: { color: C.dim, fontSize: 12, letterSpacing: 1 },
  skip: { color: C.muted, fontSize: 15, fontWeight: '600' },
  // Bigger orb, a little lower on the screen.
  orb: { height: 340, marginTop: 28 },
  // Text sits in the middle of the space between the orb and the buttons.
  // Text sits right under the orb instead of floating mid-way down.
  copy: { flexGrow: 1, justifyContent: 'center', paddingTop: 8, paddingBottom: 12, gap: 12 },
  copyTop: { justifyContent: 'center', paddingTop: 4, gap: 10 },
  orbHidden: { overflow: 'hidden', opacity: 0 },
  title: { color: C.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.4, textAlign: 'center' },
  body: { color: C.muted, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  titleCompact: { fontSize: 23 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 7 },
  legendItem: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendName: { flex: 1, color: C.text, fontSize: 13, fontWeight: '600' },
  legendValue: { color: C.text, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  list: { gap: 8 },
  listRow: { flexDirection: 'row', gap: 8 },
  listText: { textAlign: 'left' },
  bullet: { color: C.text, fontSize: 15, lineHeight: 22 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 14 },
  pageDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.line },
  pageDotOn: { width: 18, backgroundColor: C.text },
  buttons: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  btnMain: { backgroundColor: C.button },
  btnMainText: { color: C.buttonText, fontSize: 16, fontWeight: '700' },
  btnGhost: { borderWidth: 1, borderColor: C.line },
  btnGhostText: { color: C.text, fontSize: 16, fontWeight: '600' },
});
