/**
 * Wellness Labs: an optional, experimental screen that puts a classical exact optimiser and a
 * simulated quantum circuit (QAOA) side by side on the user's own daily-plan choices.
 *
 * Everything runs on this phone (src/quantum). No health data leaves the device, nothing is
 * saved, and nothing here changes the real daily plan. Results are exact simulations, not
 * quantum hardware, and the screen says so.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { InteractionManager, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, ScreenHeader, SegmentedControl } from '../../components/ui';
import { Colors, Radius, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { useAppStore } from '../../store';
import type { WellnessCategoryKey, WellnessScore } from '../../types';
import {
  buildPlanProblem, quboDiagonal, runQaoa, solveExact, type Circuit, type Gate, type PlanCandidate, type PlanInputs, type QaoaResult,
  type ExactResult, type PlanProblem,
} from '../../quantum';
import DnaLoader from '../../components/ui/DnaLoader';

const PINK = '#F56389';
const AMBER = '#E8833A';
const PURPLE = '#8B42A3';

const SHORT: Record<WellnessCategoryKey, string> = {
  physical: 'Body check', nutrition: 'Food', mental: 'Mood', social: 'Connect', environment: 'Outdoors',
  fitness: 'Move', sleep: 'Wind-down', mindfulness: 'Mindful', stress: 'Breathe', workLife: 'Boundary',
};
const shortName = (c: PlanCandidate) => (c.kind === 'carePlan' ? `Care: ${c.title}` : SHORT[c.category]);

/** Synthetic profile for people without an assessment yet (clearly labelled as demo). */
const DEMO_SCORE: WellnessScore = {
  overall: 5.4,
  date: 'demo',
  categories: {
    physical: 6.1, nutrition: 4.2, mental: 5.5, social: 3.8, environment: 7.4,
    fitness: 4.6, sleep: 4.0, mindfulness: 6.8, stress: 5.1, workLife: 6.3,
  },
};

type Layers = '1 layer' | '2 layers';
/** What guessing uniformly at random would score: the fair baseline for every QAOA number. */
type Baseline = { ratio: number; pBest: number; pValid: number };
type Run = { exact: ExactResult; qaoa: QaoaResult; problem: PlanProblem; random?: Baseline };

export default function WellnessLabsScreen() {
  const navigation = useNavigation<any>();
  const user = useAppStore((s) => s.user);
  const wellnessScore = useAppStore((s) => s.wellnessScore);
  const carePlan = useAppStore((s) => s.carePlan);
  const [layers, setLayers] = useState<Layers>('2 layers');
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);
  const runId = useRef(0);

  const demo = !wellnessScore;
  const inputs: PlanInputs = useMemo(
    () => ({
      wellnessScore: wellnessScore ?? DEMO_SCORE,
      carePlan: demo ? null : carePlan,
      primaryGoal: demo ? 'sleep' : user?.primaryGoal ?? undefined,
      options: demo ? undefined : { experienceLevel: user?.experienceLevel, trainingDaysPerWeek: user?.trainingDaysPerWeek },
    }),
    [wellnessScore, carePlan, user?.primaryGoal, user?.experienceLevel, user?.trainingDaysPerWeek, demo],
  );
  const problem = useMemo(() => buildPlanProblem(inputs), [inputs]);

  const start = useCallback(() => {
    const id = ++runId.current;
    setRunning(true);
    setError(null);
    // Let the spinner draw first; the run itself is short (tens of ms) and capped at 3 s.
    InteractionManager.runAfterInteractions(() => {
      setTimeout(() => {
        try {
          const diag = quboDiagonal(problem.qubo);
          const exact = solveExact(problem.qubo, diag);
          let mean = 0, valid = 0;
          for (let k = 0; k < diag.length; k++) { mean += diag[k] / diag.length; if (problem.isFeasible(k)) valid++; }
          const range = exact.maxEnergy - exact.minEnergy || 1;
          const random = { ratio: (exact.maxEnergy - mean) / range, pBest: exact.ties / diag.length, pValid: valid / diag.length };
          const qaoa = runQaoa(problem.qubo, { p: layers === '1 layer' ? 1 : 2, isFeasible: problem.isFeasible, timeBudgetMs: 3000 });
          if (runId.current === id) setRun({ exact, qaoa, problem, random });
        } catch (e) {
          if (runId.current === id) setError('The experiment could not run on this device. Your app is not affected.');
        } finally {
          if (runId.current === id) setRunning(false);
        }
      }, 30);
    });
  }, [problem, layers]);

  const best = run ? run.problem.decode(run.exact.bestIndex) : [];

  return (
    <AppScreen>
      <View style={styles.header}>
        <ScreenHeader title="Wellness Labs" subtitle="Experimental · runs on this phone" onBack={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppCard style={styles.card}>
          <Text style={styles.eyebrow}>WHAT THIS IS</Text>
          <Text style={styles.body}>
            Choosing today's tasks is a small optimisation problem: pick the best {problem.k} of {problem.candidates.length}{' '}
            options. Here, a classical solver and a simulated quantum circuit (QAOA) solve the same problem side by side.
          </Text>
          <View style={styles.legend}>
            <Legend color={PURPLE} label="Classical (exact): checks every option" />
            <Legend color={PINK} label="Simulated quantum circuit: exact maths on this phone, not quantum hardware" />
          </View>
          <Text style={styles.small}>
            Your data stays on this phone and nothing is saved. Your real daily plan is not changed by Labs.
          </Text>
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={styles.eyebrow}>{demo ? 'DEMO PROBLEM' : "TODAY'S PROBLEM"}</Text>
          <Text style={styles.title}>
            Pick {problem.k} of {problem.candidates.length} tasks · {problem.candidates.length} qubits
          </Text>
          {demo ? <Text style={styles.small}>Demo scores, because you haven't taken the wellness assessment yet.</Text> : null}
          <View style={styles.chips}>
            {problem.candidates.map((c) => (
              <View key={c.index} style={styles.chip}>
                <Text style={styles.chipText} numberOfLines={1}>{shortName(c)}</Text>
                <View style={styles.needTrack}>
                  <View style={[styles.needFill, { width: `${Math.round(Math.min(1, c.value / 1.5) * 100)}%` }]} />
                </View>
              </View>
            ))}
          </View>
          <Text style={styles.small}>Bars show how much each task is worth to you today (lower scores and your goal count more).</Text>

          <View style={styles.controls}>
            <SegmentedControl options={['1 layer', '2 layers'] as Layers[]} value={layers} onChange={setLayers} compact />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Run the experiment"
              onPress={start}
              disabled={running}
              style={({ pressed }) => [styles.runBtn, (pressed || running) && styles.runBtnPressed]}
            >
              {running ? <DnaLoader color="#fff" /> : <Text style={styles.runText}>{run ? 'Run again' : 'Run experiment'}</Text>}
            </Pressable>
          </View>
          {error ? <Text style={[styles.small, { color: Colors.error }]}>{error}</Text> : null}
        </AppCard>

        {run ? (
          <>
            <AppCard style={styles.card}>
              <Text style={[styles.eyebrow, { color: PURPLE }]}>CLASSICAL (EXACT)</Text>
              <Text style={styles.title}>{best.map(shortName).join(' · ')}</Text>
              <Text style={styles.body}>
                Checked all {run.exact.evaluated.toLocaleString()} combinations in {fmtMs(run.exact.ms)}. This is the
                guaranteed best plan for this problem.
              </Text>
            </AppCard>

            <AppCard style={styles.card}>
              <Text style={[styles.eyebrow, { color: PINK }]}>SIMULATED QUANTUM CIRCUIT · QAOA</Text>
              <Text style={styles.title}>
                {run.qaoa.top[0] && Math.abs(run.qaoa.mostLikely.energy - run.exact.minEnergy) < 1e-9
                  ? 'Most likely answer matches the best plan'
                  : 'Most likely answer differs from the best plan'}
              </Text>
              <Text style={styles.body}>{labelFor(run.problem, run.qaoa.mostLikely.index)}</Text>
              <View style={styles.grid}>
                <Stat label="Qubits" value={String(run.qaoa.stats.qubits)} />
                <Stat label="Layers" value={String(run.qaoa.p)} />
                <Stat label="Gates" value={`${run.qaoa.stats.gates}`} />
                <Stat label="2-qubit gates" value={`${run.qaoa.stats.twoQubitGates}`} />
                <Stat label="Depth" value={`${run.qaoa.stats.depth}`} />
                <Stat label="Run time" value={fmtMs(run.qaoa.ms)} />
                <Stat label="Approx. ratio" value={run.qaoa.approximationRatio.toFixed(2)} hint="1.00 = always best" />
                <Stat label="P(best plan)" value={pct(run.qaoa.probOptimal)} />
                <Stat label={`P(${run.problem.k} tasks)`} value={pct(run.qaoa.probFeasible)} />
              </View>
              {run.random ? (
                <Text style={styles.small}>
                  Random guessing would score: approx. ratio {run.random.ratio.toFixed(2)} · P(best plan){' '}
                  {pct(run.random.pBest)} · P({run.problem.k} tasks) {pct(run.random.pValid)}.
                </Text>
              ) : null}
              <Text style={styles.small}>
                {run.qaoa.evaluations} circuit runs tuned by a classical optimiser (hybrid loop).
                {run.qaoa.timedOut ? ' Stopped at the 3-second limit.' : ''}
              </Text>
            </AppCard>

            <AppCard style={styles.card}>
              <Text style={styles.eyebrow}>MEASUREMENT PROBABILITIES</Text>
              <Text style={styles.small}>The 8 most likely outcomes if this circuit were measured.</Text>
              {run.qaoa.top.map((s) => {
                const optimal = Math.abs(s.energy - run.exact.minEnergy) < 1e-9;
                const feasible = run.problem.isFeasible(s.index);
                const max = run.qaoa.top[0].prob || 1;
                return (
                  <View key={s.index} style={styles.barRow} accessible accessibilityLabel={`${labelFor(run.problem, s.index)}, ${pct(s.prob)}${optimal ? ', best plan' : ''}`}>
                    <Text style={[styles.barLabel, !feasible && styles.muted]} numberOfLines={1}>
                      {labelFor(run.problem, s.index)}
                    </Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${(s.prob / max) * 100}%`, backgroundColor: optimal ? PINK : feasible ? PURPLE : '#B9BDC7' }]} />
                    </View>
                    <Text style={styles.barPct}>{pct(s.prob)}</Text>
                  </View>
                );
              })}
              <View style={styles.legend}>
                <Legend color={PINK} label="Best plan" />
                <Legend color={PURPLE} label={`Valid plan (${run.problem.k} tasks)`} />
                <Legend color="#B9BDC7" label="Breaks the rules" />
              </View>
            </AppCard>

            <AppCard style={styles.card}>
              <Text style={styles.eyebrow}>THE CIRCUIT (LAYER 1)</Text>
              <Text style={styles.small}>
                H puts every qubit in superposition, RZ and RZZ encode your task values and overlaps, RX mixes. Scroll sideways.
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <CircuitDiagram circuit={run.qaoa.circuit} labels={run.problem.candidates.map(shortName)} />
              </ScrollView>
            </AppCard>

            <AppCard style={styles.card}>
              <Text style={styles.eyebrow}>WHAT THIS SHOWS, HONESTLY</Text>
              <Text style={styles.body}>
                At this size the classical solver is faster and always right; the simulated circuit is a research
                experiment, not an improvement. No quantum advantage is claimed. Results are deterministic: the same
                inputs give the same numbers every time.
              </Text>
            </AppCard>
          </>
        ) : null}
      </ScrollView>
    </AppScreen>
  );
}

function labelFor(problem: PlanProblem, index: number): string {
  const picked = problem.decode(index);
  if (!problem.isFeasible(index)) return `${picked.length} tasks (needs ${problem.k})`;
  return picked.map(shortName).join(' · ');
}

const pct = (x: number) => `${(x * 100).toFixed(x < 0.01 ? 2 : 1)}%`;
const fmtMs = (ms: number) => (ms < 1 ? `${ms.toFixed(2)} ms` : `${Math.round(ms)} ms`);

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendRow}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.small}>{label}</Text>
    </View>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value}${hint ? `, ${hint}` : ''}`}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/** Draws the first QAOA layer: one wire per task, gates in columns. */
function CircuitDiagram({ circuit, labels }: { circuit: Circuit; labels: string[] }) {
  const n = circuit.n;
  // Gates of layer 1: H's, then cost (RZ, RZZ), then the first RX block.
  const gates: Gate[] = [];
  let rxSeen = 0;
  for (const g of circuit.gates) {
    gates.push(g);
    if (g.op === 'rx' && ++rxSeen === n) break;
  }
  const cols: Gate[][] = [];
  const colOf = (g: Gate) => (g.op === 'h' ? 'h' : g.op === 'rz' ? 'rz' : g.op === 'rx' ? 'rx' : 'rzz');
  // H, RZ, RX each share one column; every RZZ gets its own column.
  const fixed: Record<string, Gate[]> = { h: [], rz: [], rx: [] };
  const rzz: Gate[][] = [];
  for (const g of gates) {
    const c = colOf(g);
    if (c === 'rzz') rzz.push([g]);
    else fixed[c].push(g);
  }
  cols.push(fixed.h, fixed.rz, ...rzz, fixed.rx);

  const LABEL_W = 86, COL_W = 26, ROW_H = 24, TOP = 8;
  const width = LABEL_W + cols.length * COL_W + 16;
  const height = TOP * 2 + n * ROW_H;
  const y = (q: number) => TOP + q * ROW_H + ROW_H / 2;
  const x = (c: number) => LABEL_W + c * COL_W + COL_W / 2;

  return (
    <Svg width={width} height={height} accessibilityLabel={`Quantum circuit, ${n} qubits, ${gates.length} gates in the first layer`}>
      {Array.from({ length: n }, (_, q) => (
        <React.Fragment key={`w${q}`}>
          <SvgText x={0} y={y(q) + 4} fontSize={10} fill="#8A93A3">{`q${q} ${labels[q] ?? ''}`.slice(0, 15)}</SvgText>
          <Line x1={LABEL_W - 4} y1={y(q)} x2={width - 8} y2={y(q)} stroke="#C9CDD5" strokeWidth={1} />
        </React.Fragment>
      ))}
      {cols.map((col, c) =>
        col.map((g, k) => {
          if (g.op === 'rzz') {
            const [a, b] = g.q;
            return (
              <React.Fragment key={`g${c}-${k}`}>
                <Line x1={x(c)} y1={y(a)} x2={x(c)} y2={y(b)} stroke={AMBER} strokeWidth={1.5} />
                <Circle cx={x(c)} cy={y(a)} r={4} fill={AMBER} />
                <Circle cx={x(c)} cy={y(b)} r={4} fill={AMBER} />
              </React.Fragment>
            );
          }
          const fill = g.op === 'h' ? PURPLE : g.op === 'rz' ? PINK : '#4A5468';
          const label = g.op === 'h' ? 'H' : g.op === 'rz' ? 'Z' : 'X';
          return (
            <React.Fragment key={`g${c}-${k}`}>
              <Rect x={x(c) - 9} y={y(g.q) - 9} width={18} height={18} rx={4} fill={fill} />
              <SvgText x={x(c)} y={y(g.q) + 4} fontSize={10} fontWeight="700" fill="#fff" textAnchor="middle">{label}</SvgText>
            </React.Fragment>
          );
        }),
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.md },
  content: { padding: Spacing.md, paddingBottom: tabBarScrollPadding, gap: Spacing.sm },
  card: { gap: Spacing.xs },
  eyebrow: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1, color: Colors.eyebrow },
  title: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  body: { fontSize: Typography.size.base, lineHeight: 22, color: Colors.text },
  small: { fontSize: Typography.size.sm, lineHeight: 18, color: Colors.textSecondary, flexShrink: 1 },
  muted: { color: Colors.textTertiary },
  legend: { gap: 6, marginTop: 4 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: {
    width: '31%',
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: Colors.primaryLight,
    gap: 6,
  },
  chipText: { fontSize: Typography.size.sm, fontWeight: '600', color: Colors.text },
  needTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(139,66,163,0.15)', overflow: 'hidden' },
  needFill: { height: 4, borderRadius: 2, backgroundColor: PINK },
  controls: { gap: Spacing.sm, marginTop: Spacing.xs },
  runBtn: { height: 48, borderRadius: 24, backgroundColor: PURPLE, alignItems: 'center', justifyContent: 'center' },
  runBtnPressed: { opacity: 0.75 },
  runText: { color: '#fff', fontSize: Typography.size.base, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  stat: { width: '31%', borderRadius: Radius.md, padding: 10, backgroundColor: Colors.backgroundAlt },
  statValue: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: Typography.size.xs, color: Colors.textSecondary, marginTop: 2 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  barLabel: { width: 130, fontSize: Typography.size.xs, color: Colors.text },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: Colors.backgroundAlt, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5 },
  barPct: { width: 48, textAlign: 'right', fontSize: Typography.size.xs, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
});
