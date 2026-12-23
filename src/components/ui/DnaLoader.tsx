/**
 * DnaLoader: the app's loading indicator. Two strands of dots twist around each other like a DNA
 * helix, with faint rungs between them. Drop-in replacement for ActivityIndicator
 * (same size / color / animating / hidesWhenStopped / style props). Runs on the native driver.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  size?: 'small' | 'large' | number;
  /** One colour for both strands (e.g. white on a coloured button). Default: brand pink + cyan. */
  color?: string;
  animating?: boolean;
  hidesWhenStopped?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
};

const PAIRS = 5;
const STEPS = 24;
const PINK = '#F56389';
const CYAN = '#3DCCF5';
const RUNG = '#B9A3D9';

export default function DnaLoader({
  size = 'small',
  color,
  animating = true,
  hidesWhenStopped = true,
  style,
  accessibilityLabel = 'Loading',
  testID,
}: Props) {
  const h = typeof size === 'number' ? size : size === 'large' ? 36 : 20;
  const w = Math.round(h * 1.7);
  const dot = Math.max(3, Math.round(h * 0.22));
  const amp = (h - dot) / 2;
  const t = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
  }, []);

  useEffect(() => {
    if (!animating) return;
    t.setValue(0);
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: reduceMotion ? 3200 : 1500, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [animating, reduceMotion, t]);

  if (!animating && hidesWhenStopped) return null;

  const input = Array.from({ length: STEPS + 1 }, (_, k) => k / STEPS);
  const colA = color ?? PINK;
  const colB = color ?? CYAN;
  const gap = (w - dot) / (PAIRS - 1);

  return (
    <View
      style={[styles.wrap, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <View style={{ width: w, height: h }}>
        {Array.from({ length: PAIRS }, (_, i) => {
          const phase = (i / PAIRS) * Math.PI * 1.25;
          const at = (k: number) => 2 * Math.PI * input[k] + phase;
          const yA = input.map((_, k) => Math.sin(at(k)) * amp);
          const depth = input.map((_, k) => Math.cos(at(k)));       // +1 front, -1 back
          const left = i * gap;
          const ty = (vals: number[]) => t.interpolate({ inputRange: input, outputRange: vals });
          return (
            <React.Fragment key={i}>
              {/* rung */}
              <Animated.View
                style={[
                  styles.rung,
                  {
                    left: left + dot / 2 - 0.75,
                    top: h / 2 - amp,
                    height: amp * 2,
                    backgroundColor: color ?? RUNG,
                    transform: [{ scaleY: ty(yA.map((y) => Math.max(0.04, Math.abs(y) / amp))) }],
                  },
                ]}
              />
              {/* strand A */}
              <Animated.View
                style={[
                  styles.dot,
                  {
                    width: dot, height: dot, borderRadius: dot / 2, left, top: h / 2 - dot / 2, backgroundColor: colA,
                    opacity: ty(depth.map((d) => 0.45 + 0.55 * (d + 1) / 2)),
                    transform: [{ translateY: ty(yA) }, { scale: ty(depth.map((d) => 0.7 + 0.3 * (d + 1) / 2)) }],
                  },
                ]}
              />
              {/* strand B (opposite side of the helix) */}
              <Animated.View
                style={[
                  styles.dot,
                  {
                    width: dot, height: dot, borderRadius: dot / 2, left, top: h / 2 - dot / 2, backgroundColor: colB,
                    opacity: ty(depth.map((d) => (color ? 0.6 : 1) * (0.45 + 0.55 * (1 - d) / 2))),
                    transform: [{ translateY: ty(yA.map((y) => -y)) }, { scale: ty(depth.map((d) => 0.7 + 0.3 * (1 - d) / 2)) }],
                  },
                ]}
              />
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute' },
  rung: { position: 'absolute', width: 1.5, opacity: 0.28, borderRadius: 1 },
});
