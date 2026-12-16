/**
 * Looping animated demo of a stretch or exercise (an original illustrated figure), plus an
 * optional "Watch a video demo" link to real-person videos on YouTube.
 */
import React, { memo, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Linking } from 'react-native';
import Svg, { Line, Circle, Rect, Path } from 'react-native-svg';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors } from '../../theme';
import { FRONT_POSES, videoSearchUrl, type ExercisePose, type PoseFrame, type Pt } from '../../data/exercisePoses';

const KEYS: (keyof PoseFrame)[] = ['head', 'neck', 'mid', 'ns', 'ne', 'nh', 'fs', 'fe', 'fh', 'np', 'nk', 'nf', 'fp', 'fk', 'ff'];

function lerpFrame(a: PoseFrame, b: PoseFrame, t: number): PoseFrame {
  const out: any = {};
  for (const k of KEYS) {
    const pa = a[k] as Pt | undefined;
    const pb = (b[k] as Pt | undefined) ?? pa;
    if (!pa || !pb) continue;
    out[k] = [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t];
  }
  if (!a.mid && b.mid) out.mid = [b.mid[0], b.mid[1]];
  return out as PoseFrame;
}

/** Hold at each end, ease in between: start → hold → end → hold → back. */
function phase(sec: number, period: number): number {
  const u = (sec % period) / period;
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
  if (u < 0.15) return 0;
  if (u < 0.45) return ease((u - 0.15) / 0.3);
  if (u < 0.65) return 1;
  if (u < 0.95) return 1 - ease((u - 0.65) / 0.3);
  return 0;
}

type Props = {
  pose: ExercisePose;
  /** Name used for the video search (defaults to the pose label). */
  name?: string;
  size?: number;
  color?: string;
  showVideoLink?: boolean;
  compact?: boolean;
};

function ExerciseDemo({ pose, name, size = 150, color = Colors.purple, showVideoLink = true, compact = false }: Props) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = Date.now();
    let last = 0;
    const tick = () => {
      const now = Date.now();
      // ~30 fps is plenty for a demo figure.
      if (now - last > 33) {
        last = now;
        setT(phase((now - start) / 1000, pose.period));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pose.period]);

  const fr = lerpFrame(pose.frames[0], pose.frames[1], t);
  const front = FRONT_POSES.has(pose.id);
  const g = pose.ground ?? 92;
  const near = color;
  const far = front ? color : color + '55';
  const line = (a: Pt | undefined, b: Pt | undefined, c: string, w = 3.4, key?: string) =>
    a && b ? <Line key={key} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeLinecap="round" /> : null;
  const pelvis: Pt = front ? [(fr.np[0] + fr.fp[0]) / 2, (fr.np[1] + fr.fp[1]) / 2] : fr.np;

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <View style={[styles.stage, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Rect x={0} y={0} width={100} height={100} rx={10} fill={color + '0F'} />
          {pose.props?.includes('mat') ? <Rect x={6} y={g + 0.5} width={88} height={3} rx={1.5} fill={color + '26'} /> : null}
          <Line x1={4} y1={g + 1.6} x2={96} y2={g + 1.6} stroke={color + '33'} strokeWidth={1.2} />
          {pose.props?.includes('wall') ? <Rect x={82} y={8} width={4} height={g - 6} fill={color + '1F'} /> : null}
          {pose.props?.includes('door') ? <Rect x={37.5} y={4} width={2.6} height={g - 2} fill={color + '26'} /> : null}
          {pose.props?.includes('chair') ? (
            <Path d="M27 66 H48 M30 66 V92 M46 66 V92 M27 66 V40" stroke={color + '40'} strokeWidth={2.4} fill="none" strokeLinecap="round" />
          ) : null}
          {/* Far side first so the near limbs sit on top. */}
          {line(fr.fs, fr.fe, far, 3.4, 'fa1')}
          {line(fr.fe, fr.fh, far, 3.4, 'fa2')}
          {line(fr.fp, fr.fk, far, 3.6, 'fl1')}
          {line(fr.fk, fr.ff, far, 3.6, 'fl2')}
          {fr.mid ? [line(fr.neck, fr.mid, near, 4, 's1'), line(fr.mid, pelvis, near, 4, 's2')] : line(fr.neck, pelvis, near, 4, 's')}
          {front ? line(fr.np, fr.fp, near, 3.4, 'hips') : null}
          {line(fr.ns, fr.fs, near, 2.6, 'sh')}
          {line(fr.np, fr.nk, near, 3.6, 'nl1')}
          {line(fr.nk, fr.nf, near, 3.6, 'nl2')}
          {line(fr.ns, fr.ne, near, 3.4, 'na1')}
          {line(fr.ne, fr.nh, near, 3.4, 'na2')}
          <Circle cx={fr.head[0]} cy={fr.head[1]} r={5.8} fill={near} />
        </Svg>
      </View>
      {showVideoLink ? (
        <Pressable
          onPress={() => Linking.openURL(videoSearchUrl(name ?? pose.label)).catch(() => {})}
          style={styles.videoBtn}
          accessibilityRole="link"
          accessibilityLabel={`Watch a video demo of ${name ?? pose.label}`}
          hitSlop={6}
        >
          <Ionicons name="logo-youtube" size={14} color="#FF0033" />
          <Text style={styles.videoText}>Watch a video demo</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default memo(ExerciseDemo);

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8 },
  wrapCompact: { gap: 6 },
  stage: { borderRadius: 14, overflow: 'hidden' },
  videoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 0, 51, 0.07)',
  },
  videoText: { fontSize: 12, fontWeight: '600', color: Colors.text },
});
