/**
 * Training mode on Home ("Live island", design A).
 *
 *  - LiveIsland: a black pill above the orb, like the iPhone's Dynamic Island:
 *    beating heart + live bpm · zone · time since training started.
 *    Running without a watch heart rate: bolt + distance · time.
 *  - LiveTiles: three glass tiles under the orb (energy, distance, wellness score)
 *    that take the place of the usual pulse / streak / at-10 stats while you train.
 *
 * Only the app palette: pink #F56389 for the heart, amber #E8833A for the zone.
 */
import React, { memo, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { LiveWorkout } from './useLiveSphere';

const PINK = '#F56389';
const AMBER = '#E8833A';

function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

const km = (n: number) => (n >= 10 ? n.toFixed(1) : n.toFixed(2));

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

function useBeat(bpm: number | undefined) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled || reduce || !bpm) return;
        const period = Math.max(300, Math.min(1500, 60000 / bpm));
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.22, duration: period * 0.14, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(scale, { toValue: 1, duration: period * 0.16, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(scale, { toValue: 1.08, duration: period * 0.12, useNativeDriver: true }),
            Animated.timing(scale, { toValue: 1, duration: period * 0.58, useNativeDriver: true }),
          ]),
        );
        loop.start();
      });
    return () => {
      cancelled = true;
      loop?.stop();
      scale.setValue(1);
    };
  }, [bpm, scale]);
  return scale;
}

function LiveIslandImpl({ workout, light }: { workout: LiveWorkout; light?: boolean }) {
  const now = useNow(true);
  const scale = useBeat(workout.bpm);
  const hasHr = typeof workout.bpm === 'number';
  const time = elapsed(now - workout.startedAt);
  const label = hasHr
    ? `Training. Heart rate ${workout.bpm} beats per minute${workout.zone ? `, zone ${workout.zone}` : ''}. ${time} so far.`
    : `Training. ${km(workout.km)} kilometres today. ${time} so far.`;

  return (
    <View style={styles.islandRow} pointerEvents="none">
      <View style={[styles.island, light && styles.islandOnLight]} accessible accessibilityLabel={label} testID="live_island">
        <View style={styles.iconWell}>
          <Animated.View style={{ transform: [{ scale }] }}>
            <Ionicons name={hasHr ? 'heart' : 'flash'} size={15} color={hasHr ? PINK : AMBER} />
          </Animated.View>
        </View>
        <Text style={styles.big}>{hasHr ? workout.bpm : km(workout.km)}</Text>
        {!hasHr ? <Text style={styles.unit}>km</Text> : null}
        {hasHr && workout.zone ? (
          <>
            <View style={styles.sep} />
            <Text style={styles.zone}>Zone {workout.zone}</Text>
          </>
        ) : null}
        <View style={styles.sep} />
        <Text style={styles.time}>{time}</Text>
      </View>
    </View>
  );
}

function LiveTilesImpl({
  workout,
  score,
  delta,
  light,
}: {
  workout: LiveWorkout;
  score: string;
  delta: number | null;
  light?: boolean;
}) {
  const showDelta = delta != null && Math.abs(delta) >= 0.05;
  return (
    <View style={styles.tiles} testID="live_tiles">
      <Tile light={light} label="Energy" value={String(Math.round(workout.kcal))} unit="kcal" />
      <Tile light={light} label="Distance" value={km(workout.km)} unit="km" />
      <Tile
        light={light}
        label="Score"
        value={score}
        unit={showDelta ? `${delta! > 0 ? '▲' : '▼'}${Math.abs(delta!).toFixed(1)}` : undefined}
      />
    </View>
  );
}

function Tile({ label, value, unit, light }: { label: string; value: string; unit?: string; light?: boolean }) {
  return (
    <View style={[styles.tile, light && styles.tileLight]} accessible accessibilityLabel={`${label} ${value}${unit ? ` ${unit}` : ''}`}>
      <Text style={[styles.tileLabel, light && styles.tileLabelLight]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.tileValue, light && styles.tileValueLight]} numberOfLines={1}>
        {value}
        {unit ? <Text style={[styles.tileUnit, light && styles.tileLabelLight]}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

export const LiveIsland = memo(LiveIslandImpl);
export const LiveTiles = memo(LiveTilesImpl);

const styles = StyleSheet.create({
  islandRow: { alignItems: 'flex-start', marginBottom: 6 },
  island: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#000000',
    borderRadius: 999,
    paddingLeft: 8,
    paddingRight: 16,
    paddingVertical: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 0,
  },
  islandOnLight: { shadowOpacity: 0.2 },
  iconWell: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(245,99,137,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  big: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '500', marginLeft: -6 },
  sep: { width: StyleSheet.hairlineWidth, height: 16, backgroundColor: 'rgba(255,255,255,0.25)' },
  zone: { color: AMBER, fontSize: 14, fontWeight: '600' },
  time: { color: '#C9CDD5', fontSize: 14, fontVariant: ['tabular-nums'] },

  tiles: { flexDirection: 'row', gap: 10, marginTop: 4 },
  tile: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  tileLight: { backgroundColor: 'rgba(38,46,63,0.04)', borderColor: 'rgba(38,46,63,0.1)' },
  tileLabel: { color: '#A3ACB9', fontSize: 12 },
  tileLabelLight: { color: '#5B6472' },
  tileValue: { color: '#FFFFFF', fontSize: 21, fontWeight: '700', marginTop: 3, fontVariant: ['tabular-nums'] },
  tileValueLight: { color: '#1E1226' },
  tileUnit: { color: '#A3ACB9', fontSize: 12, fontWeight: '500' },
});
