// src/screens/fitness/FitnessHubScreen.tsx
// Modern card-and-grid layout: hero pick, quick tiles, learning carousel, module grid,
// and an Explore tab with category chips.
import { searchFitnessModules } from '../../data/fitnessSearch';
import React, { useState, useMemo, useEffect, useCallback, memo } from 'react';
import { Screen } from '../../navigation/screenNames';
import {
  View, Text, StyleSheet, ScrollView, TextInput, Pressable, FlatList,
  InteractionManager, type ListRenderItem,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import {
  Colors, Typography, Spacing, Radius, Shadow, fitnessModuleIonIcon, tabBarScrollPadding,
} from '../../theme';
import { AnimatedPressable } from '../../components/ui';
import FeaturedGuideCard from '../../components/fitness/FeaturedGuideCard';
import StepsPinnedPreviewCard from '../../components/fitness/StepsPinnedPreviewCard';
import FuturisticModuleGlyph, { hasFuturisticGlyph } from '../../components/fitness/FuturisticModuleGlyph';
import { filterLearningGuides, type LearningGuide } from '../../data/learningGuides';
import { useAppStore } from '../../store';
import {
  FITNESS_MODULES,
  FITNESS_DOMAIN_GROUPS,
  getRecommendedModules,
} from '../../data/fitnessData';
import type { FitnessModule, FitnessHubRecommendation } from '../../types';
import { navigateToFitnessModule, getRouteForModuleId } from '../../utils/fitnessModuleRouter';
import { clinicianService } from '../../services/clinicianService';
import ClinicianRecommendationsCard from '../../components/home/ClinicianRecommendationsCard';
import AppScreen from '../../components/common/AppScreen';
import { onboardingStorage } from '../../services/onboardingStorage';
import { shouldShowWomensHealth } from '../../services/cycleTrackingService';

type Tab = 'recommended' | 'all';
type DomainSection = (typeof FITNESS_DOMAIN_GROUPS)[number];

const MODULE_COUNT = FITNESS_MODULES.length;
const ALL_CHIP = 'All';
const SECTION_CHIPS = [ALL_CHIP, ...FITNESS_DOMAIN_GROUPS.map((s) => String(s.title))];

const LEARNING_ROUTES: Record<string, string> = {
  vitamins: Screen.vitaminsLearning,
  'nutrition-basics': Screen.nutritionBasics,
  'lung-health': Screen.lungHealth,
  'targeted-treatment': Screen.targetedTreatment,
  'multiple-myeloma': Screen.multipleMyeloma,
};

function learningRoute(guideId: string): { screen: string; params?: object } {
  const dedicated = LEARNING_ROUTES[guideId];
  if (dedicated) return { screen: dedicated };
  return { screen: Screen.learningGuide, params: { topicId: guideId } };
}

/** Pairs modules into rows of two so grids render inside FlatList sections cheaply. */
function chunkPairs<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return rows;
}

// ─── Building blocks ──────────────────────────────────────────────────────────

function SectionTitle({
  title,
  caption,
  actionLabel,
  onAction,
}: {
  title: string;
  caption?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHead}>
      <View style={styles.sectionHeadText}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {caption ? <Text style={styles.sectionCaption}>{caption}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8} style={styles.sectionAction}>
          <Text style={styles.sectionActionText}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

function ModuleIcon({ module, size = 40 }: { module: FitnessModule; size?: number }) {
  const glyph = hasFuturisticGlyph(module.id);
  return (
    <View
      style={[
        styles.iconChip,
        { width: size, height: size, borderRadius: size / 2.6, backgroundColor: `${module.color}1F` },
      ]}
    >
      {glyph ? (
        <FuturisticModuleGlyph moduleId={module.id} color={module.color} size={size * 0.62} />
      ) : (
        <Ionicons name={fitnessModuleIonIcon(module) as any} size={size * 0.5} color={module.color} />
      )}
    </View>
  );
}

const ModuleTile = memo(function ModuleTile({
  module,
  onPress,
}: {
  module: FitnessModule;
  onPress: (module: FitnessModule) => void;
}) {
  const handlePress = useCallback(() => onPress(module), [module, onPress]);
  return (
    <AnimatedPressable
      onPress={handlePress}
      style={styles.tile}
      accessibilityRole="button"
      accessibilityLabel={module.title}
    >
      <View style={styles.tileTop}>
        <ModuleIcon module={module} />
        {module.isPremium ? (
          <View style={styles.proBadge}>
            <Text style={styles.proText}>PRO</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.tileTitle} numberOfLines={2}>{module.title}</Text>
      <Text style={styles.tileSub} numberOfLines={2}>{module.subtitle}</Text>
    </AnimatedPressable>
  );
});

const ModuleGrid = memo(function ModuleGrid({
  modules,
  onPress,
}: {
  modules: FitnessModule[];
  onPress: (module: FitnessModule) => void;
}) {
  const rows = useMemo(() => chunkPairs(modules), [modules]);
  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row.map((m) => m.id).join('|')} style={styles.gridRow}>
          {row.map((mod) => (
            <ModuleTile key={mod.id} module={mod} onPress={onPress} />
          ))}
          {row.length === 1 ? <View style={styles.tileSpacer} /> : null}
        </View>
      ))}
    </View>
  );
});

function HeroPick({ module, onPress }: { module: FitnessModule; onPress: (m: FitnessModule) => void }) {
  return (
    <AnimatedPressable onPress={() => onPress(module)} scaleTo={0.98} accessibilityRole="button">
      <LinearGradient
        colors={['#8B42A3', '#C2448F', '#F56389']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroGlowA} />
        <View style={styles.heroGlowB} />
        <View style={styles.heroBody}>
          <View style={styles.heroText}>
            <View style={styles.heroEyebrowPill}>
              <Ionicons name="sparkles" size={11} color={Colors.white} />
              <Text style={styles.heroEyebrow}>TODAY&apos;S PICK</Text>
            </View>
            <Text style={styles.heroTitle} numberOfLines={2}>{module.title}</Text>
            <Text style={styles.heroSub} numberOfLines={2}>{module.subtitle}</Text>
          </View>
          <View style={styles.heroIconWrap}>
            <Ionicons name={fitnessModuleIonIcon(module) as any} size={34} color={Colors.white} />
          </View>
        </View>
        <View style={styles.heroCta}>
          <Text style={styles.heroCtaText}>Start now</Text>
          <Ionicons name="arrow-forward" size={15} color={Colors.primary} />
        </View>
      </LinearGradient>
    </AnimatedPressable>
  );
}

function QuickTile({
  icon,
  title,
  subtitle,
  tint,
  onPress,
}: {
  icon: string;
  title: string;
  subtitle: string;
  tint: string;
  onPress: () => void;
}) {
  return (
    <AnimatedPressable onPress={onPress} style={styles.quickTile} accessibilityRole="button">
      <View style={[styles.quickIcon, { backgroundColor: `${tint}1F` }]}>
        <Ionicons name={icon as any} size={20} color={tint} />
      </View>
      <Text style={styles.quickTitle}>{title}</Text>
      <Text style={styles.quickSub} numberOfLines={2}>{subtitle}</Text>
    </AnimatedPressable>
  );
}

const LearningGuideItem = memo(function LearningGuideItem({
  guide,
  onOpen,
}: {
  guide: LearningGuide;
  onOpen: (id: string) => void;
}) {
  const onPress = useCallback(() => onOpen(guide.id), [guide.id, onOpen]);
  return <FeaturedGuideCard guide={guide} onPress={onPress} />;
});

const DomainSectionItem = memo(function DomainSectionItem({
  section,
  onPress,
}: {
  section: DomainSection;
  onPress: (module: FitnessModule) => void;
}) {
  return (
    <View style={styles.exploreSection}>
      <SectionTitle
        title={String(section.title)}
        caption={`${section.data.length} ${section.data.length === 1 ? 'module' : 'modules'}`}
      />
      <ModuleGrid modules={section.data} onPress={onPress} />
    </View>
  );
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function FitnessHubScreen() {
  const navigation = useNavigation<any>();
  const user = useAppStore((s) => s.user);
  const wellnessScore = useAppStore((s) => s.wellnessScore);
  const subscriptionTier = useAppStore((s) => s.subscriptionTier);

  const [activeTab, setActiveTab] = useState<Tab>('recommended');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeChip, setActiveChip] = useState<string>(ALL_CHIP);
  const [clinicianRec, setClinicianRec] = useState<FitnessHubRecommendation | null>(null);
  const [showWomensHealth, setShowWomensHealth] = useState(false);
  /** Mount Explore list once, then keep it alive so tab switches are instant. */
  const [exploreMounted, setExploreMounted] = useState(false);

  useEffect(() => {
    if (!user) return;
    let unsub: (() => void) | undefined;
    const task = InteractionManager.runAfterInteractions(() => {
      unsub = clinicianService.watchFitnessHubRecommendations(user.uid, setClinicianRec);
    });
    return () => {
      task.cancel();
      unsub?.();
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!user) return;
    onboardingStorage.getUserGender(user.uid).then((stored) => {
      setShowWomensHealth(shouldShowWomensHealth(user.gender ?? stored));
    });
  }, [user?.uid, user?.gender]);

  const recommendedModules = useMemo(
    () => getRecommendedModules(wellnessScore, 11),
    [wellnessScore]
  );
  const heroModule = recommendedModules[0];
  const gridModules = useMemo(() => recommendedModules.slice(1), [recommendedModules]);

  const domainSections = useMemo(() => {
    const q = searchQuery.trim();
    if (q) {
      const hits = searchFitnessModules(q).map((r) => r.module);
      return hits.length > 0 ? [{ title: `Best matches for "${q}"`, data: hits }] : [];
    }
    if (activeChip === ALL_CHIP) return FITNESS_DOMAIN_GROUPS;
    return FITNESS_DOMAIN_GROUPS.filter((s) => String(s.title) === activeChip);
  }, [searchQuery, activeChip]);

  const learningGuides = useMemo(() => filterLearningGuides(''), []);

  const navigateToModule = useCallback((module: FitnessModule) => {
    navigateToFitnessModule(navigation, module, subscriptionTier);
  }, [navigation, subscriptionTier]);

  const openLearningGuide = useCallback((guideId: string) => {
    const route = learningRoute(guideId);
    navigation.navigate(route.screen, route.params);
  }, [navigation]);

  const openClinicianModule = useCallback((moduleId: string) => {
    const route = getRouteForModuleId(moduleId);
    if (route) navigation.navigate(route.screen, route.params);
  }, [navigation]);

  const openSteps = useCallback(() => navigation.navigate(Screen.stepsDetail), [navigation]);
  const openActivityDashboard = useCallback(
    () => navigation.navigate(Screen.activityDashboard),
    [navigation]
  );
  const openProgressTracking = useCallback(
    () => navigation.navigate(Screen.tabAnalytics, { screen: Screen.progressTracking }),
    [navigation]
  );
  const openWomensHealth = useCallback(
    () => navigation.navigate(Screen.tabMore, { screen: Screen.womensHealth }),
    [navigation]
  );

  const openAllLearningGuides = useCallback(() => {
    // Push onto the Fitness stack (sibling of Fitness Hub).
    if (typeof navigation.push === 'function') {
      navigation.push(Screen.learningGuides);
    } else {
      navigation.navigate(Screen.learningGuides);
    }
  }, [navigation]);

  const selectTab = useCallback((next: Tab) => {
    if (next === 'all') setExploreMounted(true);
    setActiveTab(next);
  }, []);

  const onSearchChange = useCallback((text: string) => {
    if (text.length > 0) setExploreMounted(true);
    setSearchQuery(text);
  }, []);

  const clearSearch = useCallback(() => setSearchQuery(''), []);

  const showExplore = activeTab === 'all' || searchQuery.length > 0;

  const renderDomainSection = useCallback<ListRenderItem<DomainSection>>(
    ({ item }) => <DomainSectionItem section={item} onPress={navigateToModule} />,
    [navigateToModule]
  );

  const keyExtractor = useCallback((item: DomainSection) => String(item.title), []);

  const exploreEmpty = useMemo(
    () => (
      <View style={styles.emptyState}>
        <View style={styles.emptyIconWrap}>
          <Ionicons name="search-outline" size={30} color={Colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>Nothing found yet</Text>
        <Text style={styles.emptyText}>
          Try a body part or feeling, like &quot;tight shoulders&quot;, &quot;hip&quot;, &quot;can&apos;t sleep&quot; or &quot;memory&quot;
        </Text>
      </View>
    ),
    []
  );

  const chipsHeader = useMemo(
    () =>
      searchQuery.length > 0 ? null : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
          style={styles.chipsScroll}
        >
          {SECTION_CHIPS.map((chip) => {
            const active = chip === activeChip;
            return (
              <Pressable
                key={chip}
                onPress={() => setActiveChip(chip)}
                style={[styles.chip, active && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ),
    [activeChip, searchQuery.length]
  );

  return (
    <AppScreen style={styles.safe} mesh={false} backgroundColor={Colors.backgroundAlt}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View>
            <Text style={styles.eyebrow}>MOVE · LEARN · RECOVER</Text>
            <Text style={styles.headerTitle}>Fitness Hub</Text>
          </View>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{MODULE_COUNT}</Text>
            <Text style={styles.countPillLabel}>modules</Text>
          </View>
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={18} color={Colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search a symptom, body part or topic"
            placeholderTextColor={Colors.textTertiary}
            value={searchQuery}
            onChangeText={onSearchChange}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={clearSearch} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
            </Pressable>
          )}
        </View>

        {searchQuery.length === 0 ? (
          <View style={styles.tabs}>
            {(['recommended', 'all'] as Tab[]).map((t) => {
              const active = activeTab === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => selectTab(t)}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Ionicons
                    name={t === 'recommended' ? 'sparkles-outline' : 'grid-outline'}
                    size={14}
                    color={active ? Colors.white : Colors.textSecondary}
                  />
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {t === 'recommended' ? 'For you' : 'Explore'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View
          style={[styles.pane, showExplore && styles.paneHidden]}
          pointerEvents={showExplore ? 'none' : 'auto'}
        >
          <ScrollView
            automaticallyAdjustKeyboardInsets
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {heroModule ? <HeroPick module={heroModule} onPress={navigateToModule} /> : null}

            <SectionTitle title="Your activity" />
            <View style={styles.stepsCard}>
              <StepsPinnedPreviewCard onPress={openSteps} />
            </View>
            <View style={styles.quickRow}>
              <QuickTile
                icon="analytics-outline"
                title="Activity"
                subtitle="Goals, heart points & metrics"
                tint={Colors.primary}
                onPress={openActivityDashboard}
              />
              <QuickTile
                icon="trending-up-outline"
                title="Progress"
                subtitle="Charts & body composition"
                tint={Colors.warning}
                onPress={openProgressTracking}
              />
            </View>

            <AnimatedPressable
              onPress={() => navigation.navigate(Screen.formCoach)}
              style={styles.banner}
              accessibilityRole="button"
              accessibilityLabel="Form Coach. Your camera counts reps and checks your technique"
              testID="fitness_form_coach"
            >
              <View style={[styles.quickIcon, { backgroundColor: Colors.primaryBg }]}>
                <Ionicons name="scan-outline" size={20} color={Colors.primary} />
              </View>
              <View style={styles.bannerText}>
                <Text style={styles.bannerTitle}>Form Coach</Text>
                <Text style={styles.bannerSub}>Your camera counts reps and checks your technique</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
            </AnimatedPressable>

            {showWomensHealth && (
              <AnimatedPressable onPress={openWomensHealth} style={styles.banner} accessibilityRole="button">
                <View style={[styles.quickIcon, { backgroundColor: Colors.brandMuted }]}>
                  <Ionicons name="calendar-outline" size={20} color={Colors.brand} />
                </View>
                <View style={styles.bannerText}>
                  <Text style={styles.bannerTitle}>Cycle & period tracker</Text>
                  <Text style={styles.bannerSub}>Log periods, flow, symptoms and phase tips</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
              </AnimatedPressable>
            )}

            {clinicianRec && (
              <View style={styles.block}>
                <ClinicianRecommendationsCard
                  recommendation={clinicianRec}
                  onModulePress={openClinicianModule}
                />
              </View>
            )}

            {learningGuides.length > 0 ? (
              <>
                <SectionTitle
                  title="Learn"
                  caption="Short visual guides"
                  actionLabel="See all"
                  onAction={openAllLearningGuides}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.featuredRow}
                  style={styles.bleed}
                  decelerationRate="fast"
                  snapToInterval={216}
                  snapToAlignment="start"
                >
                  {learningGuides.map((g) => (
                    <LearningGuideItem key={g.id} guide={g} onOpen={openLearningGuide} />
                  ))}
                </ScrollView>
              </>
            ) : null}

            {gridModules.length > 0 ? (
              <>
                <SectionTitle
                  title="Recommended for you"
                  caption="Based on your wellness check-in"
                  actionLabel="Explore all"
                  onAction={() => selectTab('all')}
                />
                <ModuleGrid modules={gridModules} onPress={navigateToModule} />
              </>
            ) : null}
          </ScrollView>
        </View>

        {exploreMounted ? (
          <View
            style={[styles.pane, !showExplore && styles.paneHidden]}
            pointerEvents={showExplore ? 'auto' : 'none'}
          >
            {chipsHeader}
            <FlatList
              data={domainSections}
              keyExtractor={keyExtractor}
              renderItem={renderDomainSection}
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={2}
              maxToRenderPerBatch={2}
              windowSize={5}
              removeClippedSubviews
              ListEmptyComponent={exploreEmpty}
            />
          </View>
        ) : null}
      </View>
    </AppScreen>
  );
}

const TILE_GAP = 12;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.backgroundAlt },
  body: { flex: 1 },
  pane: { flex: 1 },
  paneHidden: { display: 'none' },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.xs,
    paddingBottom: tabBarScrollPadding,
  },

  // Header
  header: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  eyebrow: {
    fontSize: Typography.size.xs,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: Colors.primary,
    marginBottom: 2,
  },
  headerTitle: { fontSize: Typography.size['2xl'], fontWeight: '700', color: Colors.text, letterSpacing: -0.6 },
  countPill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 4,
    ...Shadow.card,
  },
  countPillText: { fontSize: Typography.size.sm, fontWeight: '800', color: Colors.text },
  countPillLabel: { fontSize: Typography.size.xs, fontWeight: '600', color: Colors.textSecondary },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    gap: Spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    ...Shadow.card,
  },
  searchInput: { flex: 1, fontSize: Typography.size.base, color: Colors.text, padding: 0 },

  tabs: { flexDirection: 'row', gap: Spacing.xs },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  tabPillActive: { backgroundColor: Colors.text, borderColor: Colors.text },
  tabText: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.textSecondary },
  tabTextActive: { color: Colors.white },

  // Sections
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  sectionHeadText: { flex: 1, gap: 2 },
  sectionTitle: {
    fontSize: Typography.size.lg,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.4,
  },
  sectionCaption: { fontSize: Typography.size.xs, color: Colors.textTertiary, fontWeight: '600' },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingBottom: 2 },
  sectionActionText: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.primary },
  block: { marginTop: Spacing.xl },

  // Hero
  hero: {
    borderRadius: Radius['2xl'],
    padding: Spacing.lg,
    overflow: 'hidden',
    marginTop: Spacing.xs,
    ...Shadow.glow('#8B42A3'),
  },
  heroGlowA: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.12)',
    top: -60,
    right: -40,
  },
  heroGlowB: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.08)',
    bottom: -50,
    left: -30,
  },
  heroBody: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  heroText: { flex: 1, gap: 6 },
  heroEyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1, color: Colors.white },
  heroTitle: {
    fontSize: Typography.size.xl,
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: -0.5,
    marginTop: 4,
  },
  heroSub: { fontSize: Typography.size.sm, color: 'rgba(255,255,255,0.85)', lineHeight: 18 },
  heroIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: Colors.white,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: Spacing.md,
  },
  heroCtaText: { fontSize: Typography.size.sm, fontWeight: '800', color: Colors.primary },

  // Activity
  stepsCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    ...Shadow.card,
  },
  quickRow: { flexDirection: 'row', gap: TILE_GAP, marginTop: TILE_GAP },
  quickTile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: 4,
    ...Shadow.card,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickTitle: { fontSize: Typography.size.base, fontWeight: '800', color: Colors.text },
  quickSub: { fontSize: Typography.size.xs, color: Colors.textSecondary, lineHeight: 15 },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    marginTop: TILE_GAP,
    ...Shadow.card,
  },
  bannerText: { flex: 1, gap: 2 },
  bannerTitle: { fontSize: Typography.size.base, fontWeight: '800', color: Colors.text },
  bannerSub: { fontSize: Typography.size.xs, color: Colors.textSecondary },

  // Learning carousel bleeds to the screen edge
  bleed: { marginHorizontal: -Spacing.base },
  featuredRow: { paddingHorizontal: Spacing.base },

  // Module grid
  grid: { gap: TILE_GAP },
  gridRow: { flexDirection: 'row', gap: TILE_GAP },
  tile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 14,
    minHeight: 136,
    ...Shadow.card,
  },
  tileSpacer: { flex: 1 },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  iconChip: { alignItems: 'center', justifyContent: 'center' },
  proBadge: {
    backgroundColor: Colors.brandSubtle,
    borderRadius: Radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  proText: { fontSize: 9, fontWeight: '800', color: Colors.brand, letterSpacing: 0.6 },
  tileTitle: {
    fontSize: Typography.size.sm + 1,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.2,
    marginTop: Spacing.sm,
    lineHeight: 18,
  },
  tileSub: {
    fontSize: Typography.size.xs,
    color: Colors.textSecondary,
    lineHeight: 15,
    marginTop: 4,
  },

  // Explore
  chipsScroll: { flexGrow: 0 },
  chipsRow: { paddingHorizontal: Spacing.base, paddingBottom: Spacing.sm, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
  exploreSection: { paddingBottom: Spacing.xs },

  // Empty
  emptyState: { alignItems: 'center', paddingTop: Spacing['3xl'], gap: Spacing.xs, paddingHorizontal: Spacing.lg },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  emptyTitle: { fontSize: Typography.size.lg, fontWeight: '800', color: Colors.text },
  emptyText: { fontSize: Typography.size.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 19 },
});
