// src/screens/insights/InsightsFeedScreen.tsx
import { getEffectiveTier } from '../../services/iap';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Screen } from '../../navigation/screenNames';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Pressable } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';
import { Colors, Typography, Spacing, Radius, Shadow, WELLNESS_CATEGORIES, tabBarScrollPadding } from '../../theme';
import { AnimatedPressable } from '../../components/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store';
import { aiService, type AnalyticsAiSummary } from '../../services/ai';
import { healthKitService } from '../../services/healthkit';
import { getEngagementStats } from '../../services/analyticsService';
import { getInsightsPersonalizationNote } from '../../services/insightRecommendationService';
import { navigateToLinkedModule } from '../../utils/fitnessNavigation';
import type { AIInsight, InsightType, WellnessCategoryKey } from '../../types';
import AppScreen from '../../components/common/AppScreen';
import DnaLoader from '../../components/ui/DnaLoader';

const FILTER_TABS: { key: InsightType | 'All'; label: string }[] = [
  { key: 'All', label: 'All' },
  { key: 'Workout', label: 'Workout' },
  { key: 'Nutrition', label: 'Nutrition' },
  { key: 'Recovery', label: 'Recovery' },
  { key: 'Lifestyle', label: 'Lifestyle' },
  { key: 'Mental', label: 'Mental' },
];

const SEVERITY_COLORS = {
  Low: Colors.severityLow,
  Medium: Colors.severityMedium,
  High: Colors.severityHigh,
};

function mergeCompletionState(generated: AIInsight[], previous: AIInsight[]): AIInsight[] {
  return generated.map((insight) => {
    const existing = previous.find((p) => p.id === insight.id);
    return existing?.isComplete ? { ...insight, isComplete: true } : insight;
  });
}

export default function InsightsFeedScreen() {
  const navigation = useNavigation<any>();
  const {
    insights,
    setInsights,
    markInsightComplete,
    subscriptionTier,
    wellnessScore,
    activity,
    checkInStreak,
    user,
  } = useAppStore(
    useShallow((s) => ({
      insights: s.insights,
      setInsights: s.setInsights,
      markInsightComplete: s.markInsightComplete,
      subscriptionTier: s.subscriptionTier,
      wellnessScore: s.wellnessScore,
      activity: s.activity,
      checkInStreak: s.checkInStreak,
      user: s.user,
    })),
  );
  const [activeFilter, setActiveFilter] = useState<InsightType | 'All'>('All');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [aiSummary, setAiSummary] = useState<AnalyticsAiSummary | null>(null);
  const [summarising, setSummarising] = useState(false);
  const [planCompletionRate, setPlanCompletionRate] = useState<number | null>(null);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {
      const authorized = await healthKitService.isAvailable();
      const { wellnessScore: score, activity, insights: previous } = useAppStore.getState();
      const generated = await aiService.generateInsights(score, activity, authorized);
      const merged = mergeCompletionState(generated, previous);
      setInsights(merged);
      // Start tidy: only the top focus insight is open; the rest show a short preview.
      const top = merged
        .filter((i) => !i.isComplete)
        .sort((x, y) => (x.categoryScore ?? 99) - (y.categoryScore ?? 99))[0];
      setExpandedIds(new Set(top ? [top.id] : []));
      setLastRefreshed(new Date());
    } finally {
      setLoading(false);
    }
  }, [setInsights]);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  useEffect(() => {
    if (!user?.uid) return;
    getEngagementStats(user.uid).then((stats) => {
      setPlanCompletionRate(stats.planCompletionRate);
    });
  }, [user?.uid]);

  const runAiSummary = useCallback(async () => {
    setSummarising(true);
    try {
      const summary = await aiService.summarizeAnalytics({
        wellnessScore,
        activity,
        engagement: {
          checkInStreak,
          planCompletionRate,
        },
      });
      setAiSummary(summary);
    } finally {
      setSummarising(false);
    }
  }, [wellnessScore, activity, checkInStreak, planCompletionRate]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadInsights();
    setRefreshing(false);
  };

  const filtered = useMemo(
    () => (activeFilter === 'All' ? insights : insights.filter((i) => i.type === activeFilter)),
    [insights, activeFilter]
  );

  // Insights grouped by wellness category, lowest score first, so focus areas lead.
  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; color: string; score: number | null; items: AIInsight[] }>();
    for (const insight of filtered) {
      const cat = WELLNESS_CATEGORIES.find((c) => c.key === insight.linkedCategory);
      const key = cat?.key ?? 'general';
      if (!map.has(key)) {
        map.set(key, {
          key,
          label: cat?.label ?? 'General wellbeing',
          color: cat?.color ?? Colors.primary,
          score: insight.categoryScore ?? null,
          items: [],
        });
      }
      map.get(key)!.items.push(insight);
    }
    return [...map.values()].sort((a, b) => (a.score ?? 99) - (b.score ?? 99));
  }, [filtered]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const completed = insights.filter((i) => i.isComplete).length;
  const total = insights.length;
  const personalizationNote = getInsightsPersonalizationNote(wellnessScore);

  const tierIsFree = getEffectiveTier(subscriptionTier) === 'free';
  const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <AppScreen style={styles.safe} mesh={false} backgroundColor={Colors.backgroundAlt}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.titleText}>
            <Text style={styles.kicker}>YOUR WELLNESS COACH</Text>
            <Text style={styles.headerTitle}>Coach</Text>
            <Text style={styles.headerSub}>
              {lastRefreshed
                ? `Updated ${lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : "Refreshes with today's activity"}
            </Text>
          </View>
          <Pressable
            onPress={onRefresh}
            style={styles.roundBtn}
            accessibilityRole="button"
            accessibilityLabel="Refresh insights"
            hitSlop={6}
          >
            <Ionicons name="refresh" size={18} color={Colors.text} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <DnaLoader color={Colors.primary} size="large" />
          <Text style={styles.loadingText}>Analysing your wellness data…</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Hero: chat entry + today's progress */}
          <AnimatedPressable
            onPress={() => navigation.navigate(Screen.aiHealthCoach)}
            scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel="Chat with your Wellness Coach"
          >
            <LinearGradient
              colors={['#8B42A3', '#C2448F', '#F56389']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <View style={styles.heroGlowA} />
              <View style={styles.heroGlowB} />
              <View style={styles.heroTop}>
                <View style={styles.heroAvatar}>
                  <Ionicons name="sparkles" size={22} color={Colors.white} />
                </View>
                <View style={styles.heroPill}>
                  <View style={styles.onlineDot} />
                  <Text style={styles.heroPillText}>{tierIsFree ? '5 free messages a day' : 'Unlimited'}</Text>
                </View>
              </View>
              <Text style={styles.heroTitle}>Ask your coach anything</Text>
              <Text style={styles.heroSub}>Sleep, stress, food, movement. Guidance shaped by your scores.</Text>
              <View style={styles.heroInput}>
                <Text style={styles.heroInputText}>Type a question…</Text>
                <View style={styles.heroSend}>
                  <Ionicons name="arrow-up" size={16} color={Colors.primary} />
                </View>
              </View>
            </LinearGradient>
          </AnimatedPressable>

          {total > 0 && (
            <View style={styles.statRow}>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>
                  {completed}
                  <Text style={styles.statOf}>/{total}</Text>
                </Text>
                <Text style={styles.statLabel}>Insights done</Text>
                <View style={styles.statTrack}>
                  <LinearGradient
                    colors={['#8B42A3', '#F56389']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.statFill, { width: `${Math.max(progressPct, 4)}%` }]}
                  />
                </View>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{groups.length}</Text>
                <Text style={styles.statLabel}>Focus areas</Text>
                <Text style={styles.statHint} numberOfLines={1}>
                  {groups[0] ? `Start with ${groups[0].label.split(' ')[0]}` : 'All balanced'}
                </Text>
              </View>
            </View>
          )}

          {/* Your focus + the coach summary in one card. */}
          <View style={styles.aiCard}>
            <View style={styles.aiCardHead}>
              <View style={styles.aiIcon}>
                <Ionicons name="compass-outline" size={18} color={Colors.primary} />
              </View>
              <Text style={styles.aiCardTitle}>Your focus</Text>
            </View>
            <Text style={styles.personalizationText}>{personalizationNote}</Text>
            <Pressable
              onPress={runAiSummary}
              disabled={summarising}
              style={({ pressed }) => [styles.summaryBtn, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
            >
              {summarising ? (
                <DnaLoader size="small" color={Colors.white} />
              ) : (
                <Ionicons name="sparkles" size={15} color={Colors.white} />
              )}
              <Text style={styles.summaryBtnText}>
                {summarising ? 'Summarising…' : aiSummary ? 'Refresh summary' : 'Summarise with Coach'}
              </Text>
            </Pressable>
            {aiSummary ? (
              <View style={styles.aiResult}>
                <Text style={styles.aiHeadline}>{aiSummary.headline}</Text>
                <Text style={styles.aiBody}>{aiSummary.body}</Text>
                {aiSummary.strengths.length > 0 ? (
                  <View style={styles.aiSection}>
                    <Text style={styles.aiSectionLabel}>Doing well</Text>
                    {aiSummary.strengths.map((line) => (
                      <View key={line} style={styles.aiBulletRow}>
                        <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                        <Text style={styles.aiBullet}>{line}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {aiSummary.improvements.length > 0 ? (
                  <View style={styles.aiSection}>
                    <Text style={styles.aiSectionLabel}>Needs improvement</Text>
                    {aiSummary.improvements.map((line) => (
                      <View key={line} style={styles.aiBulletRow}>
                        <Ionicons name="arrow-up-circle" size={16} color={Colors.warning} />
                        <Text style={styles.aiBullet}>{line}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.listHead}>
            <Text style={styles.listTitle}>Your insights</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{filtered.length}</Text>
            </View>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
            style={styles.bleed}
          >
            {FILTER_TABS.map((tab) => {
              const active = activeFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveFilter(tab.key)}
                  style={[styles.chip, active && styles.chipActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {filtered.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="checkmark-done" size={30} color={Colors.success} />
              </View>
              <Text style={styles.emptyTitle}>All caught up</Text>
              <Text style={styles.emptySub}>
                No {activeFilter !== 'All' ? activeFilter.toLowerCase() : ''} insights right now.
              </Text>
            </View>
          ) : (
            <>
              {groups.map((g) => (
                <View key={g.key} style={styles.group}>
                  <View style={styles.groupHead}>
                    <View style={[styles.groupDot, { backgroundColor: g.color }]} />
                    <Text style={styles.groupTitle}>{g.label}</Text>
                    {g.score != null ? (
                      <View style={[styles.groupScorePill, { backgroundColor: `${g.color}1F` }]}>
                        <Text style={[styles.groupScore, { color: g.color }]}>
                          {g.score.toFixed(1)}
                          <Text style={styles.groupOf}> /10</Text>
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {g.items.map((insight) => (
                    <InsightCard
                      key={insight.id}
                      insight={insight}
                      expanded={expandedIds.has(insight.id)}
                      onToggle={() => toggleExpanded(insight.id)}
                      onComplete={() => markInsightComplete(insight.id)}
                      onNavigate={() => navigation.navigate(Screen.insightDetail, { insight })}
                      onOpenModule={() => navigateToLinkedModule(navigation, insight.linkedModule)}
                    />
                  ))}
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </AppScreen>
  );
}

function InsightCard({
  insight, expanded, onToggle, onComplete, onNavigate, onOpenModule,
}: {
  insight: AIInsight;
  expanded: boolean;
  onToggle: () => void;
  onComplete: () => void;
  onNavigate: () => void;
  onOpenModule: () => void;
}) {
  const cat = WELLNESS_CATEGORIES.find((c) => c.key === insight.linkedCategory);
  const severityColor = SEVERITY_COLORS[insight.severity];

  return (
    <View style={[styles.insightCard, insight.isComplete && styles.insightCardDone]}>
      <TouchableOpacity accessibilityRole="button" style={styles.insightHeader} onPress={onToggle} activeOpacity={0.7}>
        <View style={[styles.insightIconWrap, { backgroundColor: `${cat?.color ?? Colors.primary}1F` }]}>
          <Ionicons
            name={(insight.isComplete ? 'checkmark' : cat?.ionIcon ?? 'bulb-outline') as any}
            size={18}
            color={insight.isComplete ? Colors.success : cat?.color ?? Colors.primary}
          />
        </View>
        <View style={styles.insightMeta}>
          <View style={styles.insightTags}>
            <Text style={styles.insightType}>{insight.type}</Text>
            <View style={[styles.sevPill, { backgroundColor: `${severityColor}1F` }]}>
              <Text style={[styles.sevText, { color: severityColor }]}>{insight.severity}</Text>
            </View>
          </View>
          <Text style={[styles.insightTitle, insight.isComplete && styles.insightTitleDone]}>
            {insight.title}
          </Text>
          {!expanded ? (
            <Text style={styles.insightPreview} numberOfLines={2}>
              {insight.description}
            </Text>
          ) : null}
        </View>
        <View style={styles.chevronWrap}>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.textSecondary} />
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.insightBody}>
          <Text style={styles.insightDesc}>{insight.description}</Text>

          {insight.summary ? (
            <View style={styles.detailBlock}>
              <Text style={styles.detailLabel}>Summary</Text>
              <Text style={styles.detailText}>{insight.summary}</Text>
            </View>
          ) : null}

          {insight.categoryScore != null && insight.targetScore != null && (
            <View style={styles.scoreRow}>
              <View style={styles.scorePill}>
                <Text style={styles.scorePillLabel}>Current</Text>
                <Text style={[styles.scorePillValue, { color: cat?.color ?? Colors.brand }]}>
                  {insight.categoryScore.toFixed(1)}
                </Text>
              </View>
              <Ionicons name="arrow-forward" size={14} color={Colors.textTertiary} />
              <View style={styles.scorePill}>
                <Text style={styles.scorePillLabel}>Target</Text>
                <Text style={styles.scorePillValue}>{insight.targetScore.toFixed(1)}</Text>
              </View>
            </View>
          )}

          {insight.basedOn && insight.basedOn.length > 0 && (
            <View style={styles.detailBlock}>
              <Text style={styles.detailLabel}>Based on your data</Text>
              {insight.basedOn.map((line) => (
                <View key={line} style={styles.bulletRow}>
                  <View style={[styles.bulletDot, { backgroundColor: cat?.color ?? Colors.brand }]} />
                  <Text style={styles.bulletText}>{line}</Text>
                </View>
              ))}
            </View>
          )}

          {insight.whyItMatters ? (
            <View style={styles.detailBlock}>
              <Text style={styles.detailLabel}>Why it matters</Text>
              <Text style={styles.detailText}>{insight.whyItMatters}</Text>
            </View>
          ) : null}

          {insight.actionSteps && insight.actionSteps.length > 0 && (
            <View style={styles.detailBlock}>
              <Text style={styles.detailLabel}>Action steps</Text>
              {insight.actionSteps.map((step, idx) => (
                <View key={step} style={styles.stepRow}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>{idx + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}
            </View>
          )}

          {insight.tip ? (
            <View style={styles.tipBox}>
              <Ionicons name="bulb-outline" size={16} color={Colors.primary} />
              <Text style={styles.tipText}>{insight.tip}</Text>
            </View>
          ) : null}

          <View style={styles.insightFooter}>
            <View style={styles.insightLinks}>
              {cat && (
                <TouchableOpacity accessibilityRole="button" onPress={onNavigate}>
                  <Text style={[styles.insightLink, { color: cat.color }]}>{cat.label}</Text>
                </TouchableOpacity>
              )}
              {insight.linkedModule ? (
                <TouchableOpacity accessibilityRole="button" onPress={onOpenModule}>
                  <Text style={styles.moduleLink}>Open {insight.linkedModule} →</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <TouchableOpacity accessibilityRole="button"
              style={[styles.completeBtn, insight.isComplete && styles.completeBtnDone]}
              onPress={onComplete}
              disabled={insight.isComplete}
            >
              <Ionicons
                name={insight.isComplete ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={insight.isComplete ? Colors.success : Colors.white}
              />
              <Text style={[styles.completeBtnText, insight.isComplete && { color: Colors.success }]}>
                {insight.isComplete ? 'Completed' : 'Mark complete'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.backgroundAlt },
  header: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, paddingBottom: Spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  titleText: { flex: 1 },
  kicker: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1.2, color: Colors.primary, marginBottom: 2 },
  headerTitle: { fontSize: Typography.size['2xl'], fontWeight: '700', color: Colors.text, letterSpacing: -0.6 },
  headerSub: { fontSize: Typography.size.xs, color: Colors.textTertiary, fontWeight: '600', marginTop: 2 },
  roundBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface,
    alignItems: 'center', justifyContent: 'center', marginBottom: 4, ...Shadow.card,
  },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, gap: Spacing.md, paddingBottom: tabBarScrollPadding },

  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  loadingText: { fontSize: Typography.size.base, color: Colors.textSecondary },

  // Hero
  hero: { borderRadius: Radius['2xl'], padding: Spacing.lg, overflow: 'hidden', gap: 6, ...Shadow.glow('#8B42A3') },
  heroGlowA: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.12)', top: -80, right: -50 },
  heroGlowB: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.08)', bottom: -50, left: -30 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  heroAvatar: {
    width: 46, height: 46, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center',
  },
  heroPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 5,
  },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#7CF5B0' },
  heroPillText: { fontSize: 11, fontWeight: '700', color: Colors.white },
  heroTitle: { fontSize: Typography.size.xl, fontWeight: '800', color: Colors.white, letterSpacing: -0.5 },
  heroSub: { fontSize: Typography.size.sm, color: 'rgba(255,255,255,0.85)', lineHeight: 19 },
  heroInput: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white, borderRadius: Radius.pill,
    paddingLeft: 16, paddingRight: 5, paddingVertical: 5, marginTop: 10,
  },
  heroInputText: { flex: 1, fontSize: Typography.size.sm, color: Colors.textTertiary },
  heroSend: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },

  // Stats
  statRow: { flexDirection: 'row', gap: 12 },
  statCard: { flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.md, gap: 2, ...Shadow.card },
  statValue: { fontSize: Typography.size['2xl'], fontWeight: '800', color: Colors.text, letterSpacing: -0.8 },
  statOf: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.textTertiary },
  statLabel: { fontSize: Typography.size.xs, fontWeight: '700', color: Colors.textSecondary },
  statHint: { fontSize: Typography.size.xs, color: Colors.primary, fontWeight: '700', marginTop: 8 },
  statTrack: { height: 6, borderRadius: 3, backgroundColor: Colors.backgroundAlt, overflow: 'hidden', marginTop: 10 },
  statFill: { height: 6, borderRadius: 3 },

  // Focus card
  aiCard: { backgroundColor: Colors.surface, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.sm, ...Shadow.card },
  aiCardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aiIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  aiCardTitle: { fontSize: Typography.size.md, fontWeight: '800', color: Colors.text },
  personalizationText: { fontSize: Typography.size.sm + 1, color: Colors.textSecondary, lineHeight: 21 },
  summaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.text, borderRadius: Radius.pill, paddingVertical: 12, marginTop: 4,
  },
  summaryBtnText: { fontSize: Typography.size.sm, fontWeight: '800', color: Colors.white },
  aiResult: { gap: Spacing.sm, marginTop: Spacing.xs, paddingTop: Spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  aiHeadline: { fontSize: Typography.size.lg, fontWeight: '800', color: Colors.text, letterSpacing: -0.3 },
  aiBody: { fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 21 },
  aiSection: { gap: Spacing.xs, marginTop: Spacing.xs },
  aiSectionLabel: { fontSize: Typography.size.xs, fontWeight: '800', color: Colors.text, textTransform: 'uppercase', letterSpacing: 0.6 },
  aiBulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.xs },
  aiBullet: { flex: 1, fontSize: Typography.size.sm, color: Colors.text, lineHeight: 20 },

  // Insights list
  listHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: Spacing.sm },
  listTitle: { fontSize: Typography.size.lg, fontWeight: '800', color: Colors.text, letterSpacing: -0.4 },
  countBadge: { backgroundColor: Colors.text, borderRadius: Radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  countBadgeText: { fontSize: Typography.size.xs, fontWeight: '800', color: Colors.white },
  bleed: { marginHorizontal: -Spacing.base, marginTop: -4 },
  filterRow: { paddingHorizontal: Spacing.base, gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.pill, backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },

  group: { gap: 10 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: Spacing.sm },
  groupDot: { width: 8, height: 8, borderRadius: 4 },
  groupTitle: { flex: 1, fontSize: Typography.size.md, fontWeight: '800', color: Colors.text },
  groupScorePill: { borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  groupScore: { fontSize: Typography.size.sm, fontWeight: '800', fontVariant: ['tabular-nums'] },
  groupOf: { fontSize: Typography.size.xs, fontWeight: '600', color: Colors.textTertiary },

  insightCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: 'hidden', ...Shadow.card },
  insightCardDone: { opacity: 0.65 },
  insightHeader: { flexDirection: 'row', alignItems: 'flex-start', padding: Spacing.md, gap: 12 },
  insightIconWrap: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  insightMeta: { flex: 1, gap: 4 },
  insightTags: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  insightType: { fontSize: Typography.size.xs, fontWeight: '700', color: Colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.6 },
  sevPill: { borderRadius: Radius.pill, paddingHorizontal: 7, paddingVertical: 2 },
  sevText: { fontSize: 10, fontWeight: '800' },
  insightTitle: { fontSize: Typography.size.base + 1, fontWeight: '800', color: Colors.text, letterSpacing: -0.2 },
  insightPreview: { fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 19 },
  insightTitleDone: { textDecorationLine: 'line-through', color: Colors.textSecondary },
  chevronWrap: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.backgroundAlt, alignItems: 'center', justifyContent: 'center' },

  insightBody: {
    paddingHorizontal: Spacing.md, paddingBottom: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, gap: Spacing.md,
  },
  insightDesc: { fontSize: Typography.size.sm, color: Colors.text, lineHeight: 20, paddingTop: Spacing.md, fontWeight: '500' },
  detailBlock: { gap: Spacing.xs },
  detailLabel: { fontSize: Typography.size.xs, fontWeight: '800', color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6 },
  detailText: { fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 20 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.md, paddingVertical: Spacing.xs },
  scorePill: { alignItems: 'center', backgroundColor: Colors.backgroundAlt, borderRadius: Radius.lg, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, minWidth: 88 },
  scorePillLabel: { fontSize: Typography.size.xs, color: Colors.textTertiary, fontWeight: '700' },
  scorePillValue: { fontSize: Typography.size.xl, fontWeight: '800', color: Colors.text },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, paddingTop: 2 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  bulletText: { flex: 1, fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 20 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, paddingTop: 4 },
  stepNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontSize: Typography.size.xs, fontWeight: '800', color: Colors.primary },
  stepText: { flex: 1, fontSize: Typography.size.sm, color: Colors.text, lineHeight: 20 },
  tipBox: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, backgroundColor: Colors.primaryBg, borderRadius: Radius.lg, padding: Spacing.md },
  tipText: { flex: 1, fontSize: Typography.size.sm, color: Colors.text, lineHeight: 20 },

  insightFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: Spacing.xs, gap: Spacing.sm },
  insightLinks: { flex: 1, gap: 6 },
  insightLink: { fontSize: Typography.size.sm, fontWeight: '700' },
  moduleLink: { fontSize: Typography.size.sm, fontWeight: '800', color: Colors.primary },
  completeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.primary,
    borderRadius: Radius.pill, paddingHorizontal: 14, paddingVertical: 9,
  },
  completeBtnDone: { backgroundColor: Colors.successLight },
  completeBtnText: { fontSize: Typography.size.sm, color: Colors.white, fontWeight: '800' },

  emptyState: { alignItems: 'center', paddingTop: Spacing['2xl'], gap: Spacing.xs },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: Colors.successLight, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xs },
  emptyTitle: { fontSize: Typography.size.lg, fontWeight: '800', color: Colors.text },
  emptySub: { fontSize: Typography.size.sm, color: Colors.textSecondary },
});
