/**
 * Home "Your progress" card — answers what's CHANGED, which the Wellness Index above
 * (today's score and categories) doesn't: overall vs about a week ago, the recent
 * trend, and the categories that moved most. "What to do" lives in the score
 * improvement card further down, so this only points at the area to focus on.
 */
import React, { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGradient, Path, Polygon, Polyline, Stop, Text as SvgText } from 'react-native-svg';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { format } from 'date-fns';
import { Colors, Spacing, Typography } from '../../theme';
import { AppCard, AnimatedPressable } from '../ui';
import { wellnessService } from '../../services/firebase';
import { analyticsHelper } from '../../services/analyticsHelper';
import type { WellnessScore } from '../../types';
import { buildScoreProgress, formatDelta, type CategoryMove } from '../../utils/scoreProgress';

type Props = {
  uid?: string | null;
  wellnessScore: WellnessScore | null;
  /** Bumps on pull-to-refresh. */
  refreshKey?: number;
  onOpenAnalytics: () => void;
  onTakeAssessment: () => void;
  csqScreen: string;
};

const SPARK_H = 150;
const SPARK_PAD = 5;
/** Chart margins: room for score labels on the left, dates below, arrows above/below points. */
const M = { left: 30, right: 10, top: 18, bottom: 22 };

function ScoreProgressCard({ uid, wellnessScore, refreshKey = 0, onOpenAnalytics, onTakeAssessment, csqScreen }: Props) {
  const [history, setHistory] = useState<WellnessScore[]>([]);
  const [sparkW, setSparkW] = useState(0);

  // Re-read history only when the account, the latest score or a pull-to-refresh changes.
  useEffect(() => {
    if (!uid || !wellnessScore) {
      setHistory([]);
      return;
    }
    let cancelled = false;
    wellnessService
      .getScoreHistory(uid, 30)
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [uid, wellnessScore?.date, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const progress = useMemo(
    () => (wellnessScore ? buildScoreProgress(wellnessScore, history) : null),
    [wellnessScore, history],
  );

  if (!wellnessScore || !progress) {
    return (
      <AppCard>
        <AnimatedPressable style={styles.quizCTA} onPress={onTakeAssessment} accessibilityRole="button">
          <Ionicons name="clipboard-outline" size={18} color={Colors.primary} />
          <Text style={styles.quizCTAText}>Take the wellness assessment to get your score</Text>
          <Ionicons name="arrow-forward" size={16} color={Colors.primary} />
        </AnimatedPressable>
      </AppCard>
    );
  }

  const { baseline, delta, trend, trendDates, biggestGain, biggestDrop, focus } = progress;
  const comparisonLabel = baseline
    ? baseline.daysAgo >= 6 && baseline.daysAgo <= 8
      ? 'vs last week'
      : `since ${format(new Date(baseline.date), 'd MMM')}`
    : null;

  const openAnalytics = () => {
    analyticsHelper.trackFeatureInteraction('Score Progress', 'open_analytics', csqScreen);
    onOpenAnalytics();
  };

  return (
    <AppCard>
      <View style={styles.header}>
        <Text style={styles.title}>Your progress</Text>
        {comparisonLabel ? <Text style={styles.headerMeta}>{comparisonLabel}</Text> : null}
      </View>

      {baseline && delta != null ? (
        <View
          style={styles.heroRow}
          accessible
          accessibilityLabel={`Wellness score ${progress.current.toFixed(1)}, ${formatDelta(delta)} ${comparisonLabel}`}
        >
          <Text style={styles.heroValue}>{progress.current.toFixed(1)}</Text>
          <DeltaChip delta={delta} />
        </View>
      ) : (
        <Text style={styles.empty}>
          This is your first score. Check in again over the next few days to see what’s changing.
        </Text>
      )}

      {trend.length >= 2 ? (
        <View
          style={styles.spark}
          onLayout={(e: LayoutChangeEvent) => setSparkW(Math.round(e.nativeEvent.layout.width))}
          accessible
          accessibilityLabel={`Trend over your last ${trend.length} scores, from ${trend[0].toFixed(1)} to ${trend[
            trend.length - 1
          ].toFixed(1)}`}
        >
          {sparkW > 0 ? <TrendChart values={trend} dates={trendDates} width={sparkW} height={SPARK_H} /> : null}
        </View>
      ) : null}
      {trend.length >= 2 ? <TrendStats values={trend} /> : null}

      {biggestGain || biggestDrop ? (
        <View style={styles.moves}>
          {biggestGain ? <MoveRow label="Biggest gain" move={biggestGain} /> : null}
          {biggestDrop ? <MoveRow label="Slipped most" move={biggestDrop} /> : null}
        </View>
      ) : baseline ? (
        <Text style={styles.steady}>Your categories have held steady.</Text>
      ) : null}

      {focus ? (
        <View style={styles.focusRow}>
          <View style={[styles.dot, { backgroundColor: focus.color }]} />
          <Text style={styles.focusText} numberOfLines={2}>
            Focus next on <Text style={styles.strong}>{focus.label}</Text> ({focus.score.toFixed(1)}): see
            how to improve it below.
          </Text>
        </View>
      ) : null}

      <AnimatedPressable style={styles.analyticsLink} onPress={openAnalytics} accessibilityRole="button">
        <Text style={styles.analyticsLinkText}>View full analytics</Text>
        <Ionicons name="chevron-forward" size={14} color={Colors.primary} />
      </AnimatedPressable>
    </AppCard>
  );
}

function DeltaChip({ delta }: { delta: number }) {
  const text = formatDelta(delta);
  const flat = text === '0.0';
  const up = delta > 0;
  return (
    <View style={styles.deltaChip}>
      {flat ? null : (
        <Ionicons name={up ? 'arrow-up' : 'arrow-down'} size={13} color={up ? Colors.success : Colors.error} />
      )}
      <Text style={styles.deltaText}>{flat ? 'No change' : text}</Text>
    </View>
  );
}

function MoveRow({ label, move }: { label: string; move: CategoryMove }) {
  const up = move.delta > 0;
  return (
    <View style={styles.moveRow}>
      <Text style={styles.moveLabel}>{label}</Text>
      <View style={styles.moveValue}>
        <View style={[styles.dot, { backgroundColor: move.color }]} />
        <Text style={styles.moveName} numberOfLines={1}>
          {move.label}
        </Text>
        <Ionicons name={up ? 'arrow-up' : 'arrow-down'} size={12} color={up ? Colors.success : Colors.error} />
        <Text style={styles.moveDelta}>{formatDelta(move.delta)}</Text>
      </View>
    </View>
  );
}

/** High / low / average / count under the chart. */
function TrendStats({ values }: { values: number[] }) {
  const hi = Math.max(...values);
  const lo = Math.min(...values);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const cells: [string, string][] = [
    ['High', hi.toFixed(1)],
    ['Low', lo.toFixed(1)],
    ['Average', avg.toFixed(1)],
    ['Scores', String(values.length)],
  ];
  return (
    <View style={styles.statsRow}>
      {cells.map(([k, v]) => (
        <View key={k} style={styles.statCell}>
          <Text style={styles.statValue}>{v}</Text>
          <Text style={styles.statLabel}>{k}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Trend chart: shaded area, light grid with score labels, a dot per score,
 * a green ▲ / red ▼ with the change wherever the score moved, and start / end dates.
 */
function TrendChart({ values, dates, width, height }: { values: number[]; dates: string[]; width: number; height: number }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const lo = Math.max(0, Math.floor((min - span * 0.25) * 2) / 2);
  const hi = Math.min(10, Math.ceil((max + span * 0.25) * 2) / 2);
  const w = width - M.left - M.right;
  const h = height - M.top - M.bottom;
  const x = (i: number) => M.left + (values.length === 1 ? w / 2 : (i * w) / (values.length - 1));
  const y = (v: number) => M.top + (1 - (v - lo) / Math.max(0.5, hi - lo)) * h;
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const area = `${M.left},${M.top + h} ${pts.join(' ')} ${x(values.length - 1).toFixed(1)},${M.top + h}`;
  const grid = [lo, (lo + hi) / 2, hi];
  const label = (iso: string | undefined, isLast: boolean) => {
    if (isLast) return 'Today';
    try {
      return format(new Date(iso ?? ''), 'd MMM');
    } catch {
      return '';
    }
  };
  // Only label moves that matter, so small wobbles don't clutter it.
  const moves = values.map((v, i) => (i === 0 ? 0 : v - values[i - 1]));
  const showLabels = values.length <= 8;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <SvgGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={Colors.primary} stopOpacity={0.22} />
          <Stop offset="1" stopColor={Colors.primary} stopOpacity={0} />
        </SvgGradient>
      </Defs>
      {grid.map((g, i) => (
        <React.Fragment key={i}>
          <Line x1={M.left} x2={width - M.right} y1={y(g)} y2={y(g)} stroke="#E3E5EA" strokeWidth={1} strokeDasharray={i === 1 ? '3,4' : undefined} />
          <SvgText fontFamily="Figtree-SemiBold" x={M.left - 6} y={y(g) + 3.5} fontSize={10} fill={Colors.textTertiary} textAnchor="end">
            {g.toFixed(1)}
          </SvgText>
        </React.Fragment>
      ))}
      <Polygon points={area} fill="url(#progressFill)" />
      <Polyline points={pts.join(' ')} fill="none" stroke={Colors.primary} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) => {
        const d = moves[i];
        const up = d > 0;
        const big = Math.abs(d) >= 0.1;
        const cx = x(i);
        const cy = y(v);
        const last = i === values.length - 1;
        return (
          <React.Fragment key={i}>
            <Circle cx={cx} cy={cy} r={last ? 5 : 3.5} fill={last ? Colors.primary : '#FFFFFF'} stroke={Colors.primary} strokeWidth={2} />
            {big ? (
              <>
                {/* Small triangle above a rise, below a drop. */}
                <Path
                  d={up
                    ? `M ${cx - 4} ${cy - 9} L ${cx + 4} ${cy - 9} L ${cx} ${cy - 15} Z`
                    : `M ${cx - 4} ${cy + 9} L ${cx + 4} ${cy + 9} L ${cx} ${cy + 15} Z`}
                  fill={up ? Colors.success : Colors.error}
                />
                {showLabels ? (
                  <SvgText fontFamily="Figtree-SemiBold"
                    x={cx}
                    y={up ? cy - 18 : cy + 25}
                    fontSize={9.5}
                    fontWeight="700"
                    fill={up ? Colors.success : Colors.error}
                    textAnchor="middle"
                  >
                    {`${up ? '+' : '−'}${Math.abs(d).toFixed(1)}`}
                  </SvgText>
                ) : null}
              </>
            ) : null}
          </React.Fragment>
        );
      })}
      <SvgText fontFamily="Figtree-SemiBold" x={x(0)} y={height - 4} fontSize={10} fill={Colors.textTertiary} textAnchor="start">
        {label(dates[0], false)}
      </SvgText>
      <SvgText fontFamily="Figtree-SemiBold" x={x(values.length - 1)} y={height - 4} fontSize={10} fill={Colors.textTertiary} textAnchor="end">
        {label(dates[dates.length - 1], true)}
      </SvgText>
    </Svg>
  );
}

/** Single-series trend line: 2px stroke, end-point marker, no axes. */
function Sparkline({ values, width, height }: { values: number[]; width: number; height: number }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.5, max - min); // keep tiny wobbles from looking dramatic
  const mid = (min + max) / 2;
  const lo = mid - span / 2;
  const x = (i: number) => SPARK_PAD + (i * (width - SPARK_PAD * 2)) / (values.length - 1);
  const y = (v: number) => SPARK_PAD + (1 - (v - lo) / span) * (height - SPARK_PAD * 2);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const lastX = x(values.length - 1);
  const lastY = y(values[values.length - 1]);
  return (
    <Svg width={width} height={height}>
      <Polyline
        points={points}
        fill="none"
        stroke={Colors.primary}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Circle cx={lastX} cy={lastY} r={4} fill={Colors.primary} stroke={Colors.surface} strokeWidth={2} />
    </Svg>
  );
}

export default memo(ScoreProgressCard);

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Spacing.sm },
  title: { fontSize: Typography.size.lg, fontWeight: '700', color: Colors.text },
  headerMeta: { fontSize: Typography.size.sm, color: Colors.textSecondary },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xs },
  heroValue: {
    fontSize: Typography.size['3xl'],
    fontWeight: '800',
    color: Colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  deltaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: Colors.surfaceSecondary,
  },
  deltaText: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text },
  empty: { fontSize: Typography.size.sm, color: Colors.textSecondary, marginTop: Spacing.xs, lineHeight: 19 },
  spark: { height: SPARK_H, marginTop: Spacing.sm },
  statsRow: { flexDirection: 'row', marginTop: 10, paddingVertical: 10, borderRadius: 14, backgroundColor: '#F4F5F8' },
  statCell: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 15, fontWeight: '700', color: Colors.text },
  statLabel: { fontSize: 11, color: Colors.textSecondary, marginTop: 1 },
  moves: { marginTop: Spacing.sm, gap: 6 },
  moveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  moveLabel: { fontSize: Typography.size.sm, color: Colors.textSecondary },
  moveValue: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  moveName: { fontSize: Typography.size.sm, fontWeight: '600', color: Colors.text, flexShrink: 1 },
  moveDelta: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  steady: { fontSize: Typography.size.sm, color: Colors.textSecondary, marginTop: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  focusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  focusText: { flex: 1, fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 19 },
  strong: { fontWeight: '700', color: Colors.text },
  analyticsLink: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: Spacing.sm, alignSelf: 'flex-start' },
  analyticsLinkText: { fontSize: Typography.size.sm, color: Colors.primary, fontWeight: '600' },
  quizCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    borderRadius: 14,
    padding: Spacing.md,
  },
  quizCTAText: { flex: 1, fontSize: Typography.size.sm, color: Colors.primary, fontWeight: '600' },
});
