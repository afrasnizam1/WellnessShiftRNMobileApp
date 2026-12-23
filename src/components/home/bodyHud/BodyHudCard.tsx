/**
 * Body HUD — 3D wellness sphere and category rings.
 * Uses the same wellness score and categories as the score card below it.
 * Tapping a segment selects that category on both.
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sphereEvents, type SphereCelebration } from './sphereEvents';
import type { WellnessCategoryKey, WellnessScore } from '../../../types';
import { WELLNESS_CATEGORIES } from '../../../theme';
import { analyticsHelper } from '../../../services/analyticsHelper';
import WellnessSphereView from './WellnessSphereView';
import {
  HUD_CATEGORY_COUNT,
  buildCategoryHudRings,
  hudRingsClosed,
  wellnessScoreOutOf100,
} from './bodyHudRings';
import { useWeekOverWeek } from './useBodyHudData';
import { pulseHeadline, type TodayPulse } from '../../../utils/todayPulse';
import { useAppStore } from '../../../store';
import { buildOrbFacts } from './sphereFacts';
import { useLiveSphere } from './useLiveSphere';
import { formatScore } from '../../../utils/formatScore';
import { LiveIsland, LiveTiles } from './LiveIsland';

type Props = {
  uid?: string | null;
  wellnessScore: WellnessScore | null;
  selectedCategory: WellnessCategoryKey | null;
  onSelectCategory: (key: WellnessCategoryKey) => void;
  streakDays: number;
  /** Home is the visible screen — drives spin + data refresh. */
  focused: boolean;
  refreshKey?: number;
  /** CSQ screen name for tap events. */
  csqScreen: string;
  /** The Pulse (the beating core): how today is going. */
  todayPulse?: TodayPulse | null;
  /** Opens the "Meet your Wellness Orb" walkthrough (the ⓘ button). */
  onOpenIntro?: () => void;
  /**
   * dark   — sits on a dark surface (default).
   * portal — light page: the sphere sits in its own dark circle, text below is dark.
   * sheet  — the stats sit on a light sheet that rises over the bottom of the dark top.
   */
  variant?: 'dark' | 'portal' | 'sheet';
};

const PULSE_SUMMARY_MS = 6000;

const HUD = {
  card: '#0F1118',
  stage: '#07080D',
  line: 'rgba(255,255,255,0.09)',
  line2: 'rgba(255,255,255,0.16)',
  chip: 'rgba(15,17,24,0.88)',
  text: '#F5F7FA',
  muted: '#A3ACB9',
  dim: '#6B7380',
  track: '#1A1F29',
  accent: '#EC4F96',
  amber: '#F7B267',
  up: '#EC4F96',
  down: '#F2665E',
};

const HOME_CATEGORIES = WELLNESS_CATEGORIES.slice(0, HUD_CATEGORY_COUNT);
/** On the dark sphere Fitness reads best as white; the app theme keeps it blue for light screens. */
const HUD_COLOR_OVERRIDES: Partial<Record<string, string>> = { fitness: '#FFFFFF' };

function BodyHudCard({
  uid,
  wellnessScore,
  selectedCategory,
  onSelectCategory,
  streakDays,
  focused,
  csqScreen,
  todayPulse,
  onOpenIntro,
  variant = 'dark',
}: Props) {
  const portal = variant === 'portal';
  const sheet = variant === 'sheet';
  // Stats (and the note under them) are on a light background.
  const lightStats = portal || sheet;
  const rings = useMemo(
    () =>
      buildCategoryHudRings(
        HOME_CATEGORIES.map((cat) => ({
          key: cat.key as WellnessCategoryKey,
          label: cat.label,
          color: HUD_COLOR_OVERRIDES[cat.key] ?? cat.color,
        })),
        wellnessScore?.categories,
      ),
    [wellnessScore?.categories],
  );
  const pcts = useMemo(() => rings.map((r) => r.pct), [rings]);
  const colors = useMemo(() => rings.map((r) => r.color), [rings]);
  const hasScore = wellnessScore != null;
  const overall = hasScore ? Math.max(0, Math.min(10, wellnessScore.overall)) : 0;
  const closed = hudRingsClosed(rings);
  const weekDelta = useWeekOverWeek(uid, wellnessScoreOutOf100(wellnessScore?.overall), hasScore);
  const delta = weekDelta == null ? null : weekDelta / 10;

  const selectedIndex = Math.max(
    0,
    rings.findIndex((r) => r.categoryKey === selectedCategory),
  );
  const [paused, setPaused] = useState(false);
  // Each tap on a category: its fill runs up to 100%, then settles to the score (sphere + tile bar).
  const [fill, setFill] = useState<{ index: number; n: number; label: string } | null>(null);
  // Top readout: the overall score until a category is tapped, then that category. A middle tap goes back.
  const [readIdx, setReadIdx] = useState<number | null>(null);
  const readOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    readOpacity.setValue(0);
    Animated.timing(readOpacity, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [readIdx, fill?.n, readOpacity]);
  const [stageW, setStageW] = useState(0);

  useEffect(() => {
    // Respect Reduce Motion — start paused, the user can still spin it.
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => on && setPaused(true))
      .catch(() => {});
  }, []);

  const readRing = readIdx == null ? null : rings[readIdx] ?? null;

  // Facts from the person's data: the orb picks one at random between scores and spells it in dots.
  const activity = useAppStore((s) => s.activity);
  const facts = useMemo(
    () => buildOrbFacts({ activity, streakDays, todayPulse, rings }),
    [activity, streakDays, todayPulse, rings],
  );
  // Live mode: while you're exercising or walking, the dots show your heart rate / distance now.
  const dob = useAppStore((s) => s.user?.dateOfBirth);
  const age = dob ? Math.floor((Date.now() - Date.parse(dob)) / (365.25 * 864e5)) : undefined;
  const { live: liveReading, burstKey, workout } = useLiveSphere(focused, { restingHr: activity?.restingHeartRate, age });

  // Celebrations (score up a point, check-in done): explosion + a "Well done" message in the dots.
  const [explodeKey, setExplodeKey] = useState(0);
  const [celebration, setCelebration] = useState<SphereCelebration | null>(null);
  const [queued, setQueued] = useState<SphereCelebration | null>(() => sphereEvents.take());
  useEffect(() => sphereEvents.subscribe((c) => setQueued(c)), []);
  useEffect(() => {
    if (!focused || !queued) return;
    sphereEvents.take();
    setQueued(null);
    setCelebration(queued);
    setExplodeKey((k) => k + 1);
    Vibration.vibrate(Platform.OS === 'ios' ? [0, 60, 80, 60] : [0, 60, 80, 60]);
    const t = setTimeout(() => setCelebration(null), 9000);
    return () => clearTimeout(t);
  }, [focused, queued]);

  // Wellness score up by a full point since we last celebrated → celebrate.
  useEffect(() => {
    if (!uid || !hasScore) return;
    const key = `sphereScoreBase:${uid}`;
    let cancelled = false;
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (cancelled) return;
        const base = raw == null ? null : Number(raw);
        if (base == null || Number.isNaN(base) || overall < base) {
          AsyncStorage.setItem(key, String(overall)).catch(() => {});
          return;
        }
        if (overall >= base + 1) {
          const up = overall - base;
          sphereEvents.celebrate({
            label: `+${up.toFixed(1)}`,
            icon: 'star',
            color: '#F7B267',
            caption: `Well done! Your wellness score is up ${up.toFixed(1)} to ${formatScore(overall)}. Keep it going!`,
          });
          AsyncStorage.setItem(key, String(overall)).catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [uid, hasScore, overall]);

  const live = celebration
    ? { key: 'celebrate', label: celebration.label, icon: celebration.icon, color: celebration.color, caption: celebration.caption }
    : liveReading;
  const training = !celebration && (liveReading?.key === 'live_heart' || liveReading?.key === 'live_run');
  const activeMode = !celebration && liveReading?.key === 'live_walk';
  const [factIdx, setFactIdx] = useState<number | null>(null);
  const onFact = useCallback((i: number | null) => setFactIdx(i), []);
  const factCaption =
    factIdx == null
      ? null
      : factIdx === -2
        ? live?.caption ?? null
        : factIdx < 0
        ? hasScore
          ? `Wellness score ${formatScore(overall)} / 10`
          : null
        : facts[factIdx]?.caption ?? null;
  const captionOpacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    captionOpacity.setValue(0);
    if (factCaption) Animated.timing(captionOpacity, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, [factCaption, captionOpacity]);

  const select = useCallback(
    (index: number, source: 'sphere' | 'ring') => {
      const r = rings[index];
      if (!r?.categoryKey) return;
      setFill((f) => ({ index, n: (f?.n ?? 0) + 1, label: r.hasData ? r.valueLabel : '' }));
      setReadIdx(index);
      setFactIdx(null);
      // A second tap on the sphere keeps the wedge selected and facing forward.
      if (source === 'ring' || r.categoryKey !== selectedCategory) onSelectCategory(r.categoryKey);
      analyticsHelper.trackChartCategoryTap({
        screen: csqScreen,
        chart: source === 'sphere' ? 'Body HUD Sphere' : 'Body HUD Rings',
        category: r.name,
        category_key: r.categoryKey,
      });
    },
    [rings, csqScreen, onSelectCategory, selectedCategory],
  );
  const onSpherePick = useCallback((i: number) => select(i, 'sphere'), [select]);
  // Tapping the Pulse replays the intro and shows today's progress for a few seconds.
  const [showPulse, setShowPulse] = useState(false);
  const pulseOpacity = useRef(new Animated.Value(0)).current;
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hidePulse = useCallback(() => {
    Animated.timing(pulseOpacity, { toValue: 0, duration: 350, useNativeDriver: true }).start(() =>
      setShowPulse(false),
    );
  }, [pulseOpacity]);
  const onSphereReplay = useCallback(() => {
    analyticsHelper.trackFeatureInteraction('Body HUD', 'pulse_tap', csqScreen);
    // The sphere spells the overall score itself; the top readout clears back to nothing.
    setReadIdx(null);
  }, [csqScreen]);
  useEffect(
    () => () => {
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
    },
    [],
  );

  const togglePause = useCallback(() => {
    setPaused((p) => {
      analyticsHelper.trackFeatureInteraction('Body HUD', p ? 'resume_spin' : 'pause_spin', csqScreen);
      return !p;
    });
  }, [csqScreen]);

  const onStageLayout = (e: LayoutChangeEvent) => setStageW(Math.round(e.nativeEvent.layout.width));
  // Sphere sits in its own slot. Labels live in bands above and below it,
  // so they never paint over the ring or the core.
  // Sized so the whole dark top of Home takes about half the screen.
  const sphereH = stageW ? Math.round(Math.min(stageW * 0.52, 215)) : 190;
  // Portal: the sphere's own dark circle, as big as fits.
  const portalD = stageW ? Math.round(Math.min(stageW * 0.8, 300)) : 280;

  const missing = hasScore ? rings.filter((r) => !r.hasData).map((r) => r.name) : [];

  return (
    <View style={styles.card} accessibilityLabel="Wellness Index">
      {/* Sphere stage */}
      <View
        style={styles.stage}
        onLayout={onStageLayout}
      >
        {/* Always-visible overall wellness score (the sphere's centre cycles through facts). Its own row, so it never covers the orb. */}
        {training && workout ? (
          <LiveIsland workout={workout} light={portal} />
        ) : (
        <View style={[styles.scoreBadge, portal && [styles.scoreBadgeCentered, styles.scoreBadgeLight]]} pointerEvents="none" testID="body_hud_overall_score">
          <Text style={[styles.scoreBadgeLabel, portal && styles.ltMuted]}>WELLNESS SCORE</Text>
          <View style={styles.scoreBadgeRow}>
            <Text style={[styles.scoreBadgeValue, portal && styles.ltText]}>{hasScore ? formatScore(overall) : '—'}</Text>
            <Text style={[styles.scoreBadgeOf, portal && styles.ltMuted]}>/ 10</Text>
            {hasScore && delta != null && Math.abs(delta) >= 0.05 ? (
              <Text style={[styles.scoreBadgeDelta, { color: delta > 0 ? '#5BE3A8' : '#FF8A8A' }]}>
                {delta > 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}
              </Text>
            ) : null}
          </View>
        </View>
        )}
        <View
          style={[
            styles.sphereSlot,
            portal
              ? [styles.portal, { width: portalD, height: portalD, borderRadius: portalD / 2 }]
              : { height: sphereH },
          ]}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`3D wellness sphere. ${rings
            .map((r) => `${r.name} ${r.hasData ? r.valueLabel : 'no score'} out of 10`)
            .join(', ')}. Wellness score ${hasScore ? formatScore(overall) : 'not set'} out of 10.`}
        >
          <View
            style={
              portal
                ? // The sphere is framed for a wide stage; a wide box clipped by the circle keeps it inside.
                  { position: 'absolute', top: portalD * 0.16, left: -portalD * 0.35, width: portalD * 1.7, height: portalD * 0.68 }
                : StyleSheet.absoluteFill
            }
          >
            <WellnessSphereView
              pcts={pcts}
              colors={colors}
              selected={selectedIndex}
              paused={paused}
              active={focused}
              onPick={onSpherePick}
              onReplay={onSphereReplay}
              pulse={todayPulse?.level ?? 0}
              fill={fill}
              scoreLabel={hasScore ? formatScore(overall) : ''}
              facts={facts}
              onFact={onFact}
              live={live}
              burstKey={burstKey}
              explodeKey={explodeKey}
            />
          </View>
          {activeMode ? (
            <View style={styles.modeBadge} pointerEvents="none" accessibilityLabel="Active">
              <View style={[styles.modeDot, { backgroundColor: '#C18BD6' }]} />
              <Text style={styles.modeText}>ACTIVE</Text>
            </View>
          ) : null}
          {showPulse && todayPulse ? (
            <Animated.View style={[styles.pulseCard, { opacity: pulseOpacity }]}>
              <Pressable onPress={hidePulse} accessibilityRole="button" accessibilityLabel="Close today's pulse">
                <Text style={styles.pulseTitle}>
                  YOUR PULSE · <Text style={styles.pulseHeadline}>{pulseHeadline(todayPulse)}</Text>
                </Text>
                <Text style={styles.pulseExplain}>
                  Your Pulse shows how today is going. Every healthy action you log makes it beat stronger.
                </Text>
                {todayPulse.items.slice(0, 5).map((item) => (
                  <Text key={item.key} style={[styles.pulseItem, item.done && styles.pulseItemDone]} numberOfLines={1}>
                    {item.done ? '✓' : item.fraction > 0 ? '◐' : '○'}  {item.label}
                  </Text>
                ))}
                {todayPulse.items.length > 5 ? (
                  <Text style={styles.pulseItem}>+{todayPulse.items.length - 5} more in your daily plan</Text>
                ) : null}
              </Pressable>
            </Animated.View>
          ) : null}
        </View>

        {/* Under the orb: the tapped category (left), info + pause (right). Never over the orb. */}
        <View style={styles.readout}>
          <Animated.View style={[styles.flexShrink, { opacity: readOpacity }]}>
            {readRing ? (
              <View style={styles.readRow}>
                <View style={[styles.readDot, { backgroundColor: readRing.color }]} />
                <Text style={[styles.readName, portal && styles.ltText]} numberOfLines={1}>
                  {readRing.name}
                </Text>
                <Text style={[styles.readNumSm, { color: readRing.color }]}>
                  {readRing.hasData ? readRing.valueLabel : '—'}
                </Text>
                <Text style={[styles.readOf, portal && styles.ltMuted]}>/ 10</Text>
              </View>
            ) : factCaption ? (
              <Animated.Text style={[styles.factCaption, portal && styles.ltMuted, { opacity: captionOpacity }]} numberOfLines={2}>
                {factCaption}
              </Animated.Text>
            ) : null}
          </Animated.View>
          <View style={styles.readBtns}>
          {onOpenIntro ? (
            <Pressable
              onPress={onOpenIntro}
              hitSlop={10}
              style={({ pressed }) => [styles.pauseBtn, portal && styles.ltBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="What is the Wellness Orb?"
              testID="body_hud_orb_info"
            >
              <Text style={[styles.infoText, portal && styles.ltText]}>i</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={togglePause}
            hitSlop={10}
            style={({ pressed }) => [styles.pauseBtn, portal && styles.ltBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={paused ? 'Resume sphere spin' : 'Pause sphere spin'}
            testID="body_hud_pause_spin"
          >
            {paused ? (
              <View style={[styles.playIcon, portal && styles.ltPlay]} />
            ) : (
              <View style={styles.pauseIcon}>
                <View style={[styles.pauseBar, portal && styles.ltBar]} />
                <View style={[styles.pauseBar, portal && styles.ltBar]} />
              </View>
            )}
          </Pressable>
          </View>
        </View>

        <View style={sheet ? styles.sheetTop : null} pointerEvents="none">
        {sheet ? <View style={styles.sheetHandle} /> : null}
        {training && workout ? (
          <LiveTiles workout={workout} score={hasScore ? formatScore(overall) : '—'} delta={delta} light={lightStats} />
        ) : (
        <View style={styles.stats}>
          <Stat
            light={lightStats}
            value={todayPulse ? `${todayPulse.done}/${todayPulse.total}` : '—'}
            label="Today's pulse"
            valueStyle={todayPulse?.complete ? styles.pulseDone : undefined}
          />
          <View style={[styles.statSep, lightStats && styles.ltSep]} />
          <Stat light={lightStats} value={`${streakDays} ${streakDays === 1 ? 'day' : 'days'}`} label="Streak" />
          <View style={[styles.statSep, lightStats && styles.ltSep]} />
          <Stat light={lightStats} value={`${closed}/${rings.length}`} label="At 10" />
        </View>
        )}
        </View>
      </View>

      {/* Footer note */}
      {!hasScore ? (
        <Text style={[styles.footNote, styles.footSolo, lightStats && styles.ltMuted, sheet && styles.sheetFoot]}>
          Take the wellness assessment to fill the sphere from your category scores.
        </Text>
      ) : missing.length ? (
        <Text style={[styles.footNote, styles.footSolo, lightStats && styles.ltMuted, sheet && styles.sheetFoot]}>
          No score yet for {joinNames(missing)}.
        </Text>
      ) : null}
    </View>
  );
}

function Stat({ value, label, valueStyle, light }: { value: string; label: string; valueStyle?: object; light?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, light && styles.ltText, valueStyle]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.statLabel, light && styles.ltMuted]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function joinNames(names: string[]): string {
  const lower = names.map((n) => (n === 'HRV' ? n : n.toLowerCase()));
  if (lower.length <= 1) return lower.join('');
  return `${lower.slice(0, -1).join(', ')} or ${lower[lower.length - 1]}`;
}

export default memo(BodyHudCard);

const styles = StyleSheet.create({
  modeBadge: {
    position: 'absolute',
    top: 6,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 8, 30, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  modeDot: { width: 7, height: 7, borderRadius: 4 },
  scoreBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginBottom: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  scoreBadgeCentered: { alignSelf: 'center' },
  scoreBadgeLight: { backgroundColor: 'rgba(38,46,63,0.05)', borderColor: 'rgba(38,46,63,0.12)' },
  scoreBadgeLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  scoreBadgeRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  scoreBadgeValue: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', letterSpacing: -0.3, fontVariant: ['tabular-nums'] },
  scoreBadgeOf: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '600' },
  scoreBadgeDelta: { fontSize: 10, fontWeight: '700', marginLeft: 1, fontVariant: ['tabular-nums'] },

  modeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  // Sits straight on the dark top of Home: no box of its own.
  card: {
    backgroundColor: 'transparent',
  },
  flexShrink: { flexShrink: 1 },
  pressed: { opacity: 0.75 },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  logo: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: HUD.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoInner: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: HUD.accent },
  title: { color: HUD.text, fontSize: 14, fontWeight: '800', letterSpacing: 1.2 },
  sub: { color: HUD.muted, fontSize: 11, marginTop: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sampleBadge: {
    borderWidth: 1,
    borderColor: HUD.amber + '99',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  sampleText: { color: HUD.amber, fontSize: 9.5, fontWeight: '700', letterSpacing: 1, fontVariant: ['tabular-nums'] },
  syncRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  syncDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: HUD.accent },
  syncText: { color: HUD.muted, fontSize: 11 },
  pauseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseIcon: { flexDirection: 'row', gap: 3 },
  readBtns: { flexDirection: 'row', gap: 8 },
  infoText: { color: HUD.muted, fontSize: 15, fontWeight: '700', fontStyle: 'italic' },
  pauseBar: { width: 3, height: 11, borderRadius: 1.5, backgroundColor: HUD.muted },
  playIcon: {
    marginLeft: 2,
    width: 0,
    height: 0,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderLeftWidth: 10,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: HUD.muted,
  },
  pauseText: { color: HUD.text, fontSize: 12, fontWeight: '600' },

  stage: {
    paddingTop: 0,
  },
  stats: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: HUD.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statLabel: { color: HUD.muted, fontSize: 11, marginTop: 2 },
  statSep: { width: StyleSheet.hairlineWidth, height: 26, backgroundColor: HUD.line2 },
  readout: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    minHeight: 36,
    marginBottom: 6,
  },
  readTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  readDot: { width: 7, height: 7, borderRadius: 4 },
  readLabel: { color: HUD.muted, fontSize: 10, letterSpacing: 1.4, fontVariant: ['tabular-nums'] },
  readRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  readNum: { color: HUD.text, fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.6 },
  readName: { color: HUD.text, fontSize: 18, fontWeight: '700', letterSpacing: -0.2, flexShrink: 1 },
  readNumSm: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  readOf: { color: HUD.muted, fontSize: 12 },
  // Portal variant (light page).
  portal: {
    alignSelf: 'center',
    overflow: 'hidden',
    backgroundColor: '#0B0D12',
    marginBottom: 12,
    shadowColor: '#1E143C',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
  },
  // Sheet variant: a light sheet with a grab handle rises over the bottom of the dark top.
  sheetTop: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingBottom: 6,
    marginTop: 4,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -8 },
  },
  sheetHandle: { width: 38, height: 5, borderRadius: 3, backgroundColor: '#D5D8DF', alignSelf: 'center', marginTop: 8, marginBottom: 12 },
  sheetFoot: { backgroundColor: '#FFFFFF', marginHorizontal: -16, paddingHorizontal: 16, marginTop: 0, paddingTop: 4 },
  ltText: { color: '#262E3F' },
  ltMuted: { color: '#6B7385' },
  ltBtn: { backgroundColor: '#EEF0F4' },
  ltBar: { backgroundColor: '#262E3F' },
  ltPlay: { borderLeftColor: '#262E3F' },
  ltSep: { backgroundColor: '#E3E5EA' },
  factCaption: { color: HUD.muted, fontSize: 13, lineHeight: 17 },
  stageHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  stageLabel: { color: HUD.muted, fontSize: 9.5, letterSpacing: 1.2, fontVariant: ['tabular-nums'], flexShrink: 1 },
  stageLabelR: { color: HUD.dim, fontSize: 9.5, fontVariant: ['tabular-nums'], flexShrink: 1, textAlign: 'right' },
  chipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sphereSlot: {
    marginVertical: 2,
  },
  chip: {
    backgroundColor: HUD.chip,
    borderWidth: 1,
    borderColor: HUD.line2,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
    flexShrink: 1,
  },
  chipText: { color: HUD.muted, fontSize: 9.5, letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  chipStrong: { fontWeight: '700' },
  chipStrongW: { color: HUD.text, fontWeight: '700' },
  pulseDone: { color: '#5BE3A8' },
  pulseCard: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 6,
    backgroundColor: 'rgba(10,12,18,0.92)',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    padding: 12,
  },
  pulseTitle: { color: HUD.muted, fontSize: 10, letterSpacing: 1.2, fontVariant: ['tabular-nums'], marginBottom: 4 },
  pulseHeadline: { color: HUD.text, fontWeight: '700' },
  pulseExplain: { color: HUD.muted, fontSize: 12, lineHeight: 16, marginBottom: 8 },
  pulseItem: { color: HUD.dim, fontSize: 12.5, marginTop: 2 },
  pulseItemDone: { color: HUD.text },

  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 5,
    paddingTop: 8,
    paddingBottom: 2,
  },
  scoreLabel: { color: HUD.muted, fontSize: 10, letterSpacing: 1.4, fontVariant: ['tabular-nums'] },
  scoreNum: { color: HUD.text, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.6 },
  scoreOf: { color: HUD.muted, fontSize: 12 },
  delta: { fontSize: 12, fontWeight: '600', marginLeft: 4 },

  ringsHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, marginBottom: 6 },
  ringsLabel: { color: HUD.muted, fontSize: 10, letterSpacing: 1.4, fontVariant: ['tabular-nums'] },
  ringsCount: { color: HUD.dim, fontSize: 10, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6 },
  tile: {
    width: '48.8%',
    borderWidth: 1,
    borderColor: HUD.line,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 4,
  },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  tileName: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  tileNameText: { color: HUD.text, fontSize: 12, fontWeight: '700', flexShrink: 1 },
  tilePct: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  bar: { height: 3, borderRadius: 2, backgroundColor: HUD.track, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 2 },

  footNote: { color: HUD.dim, fontSize: 11.5, lineHeight: 16, flex: 1 },
  footSolo: { marginTop: 12 },
});
