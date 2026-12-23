import React, { useEffect, useCallback, useState, useRef, useMemo } from 'react';
import { Screen } from '../../navigation/screenNames';
import { navigationRef } from '../../navigation/navigationRef';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  RefreshControl, Platform, Alert, Pressable,
} from 'react-native';
import AppScreen from '../../components/common/AppScreen';
import { SurfaceToneContext } from '../../theme/surfaceTone';
import { HOME_LOOKS, setHomeLook, useHomeLook } from './homeLook';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppCard, SectionHeader, QuickActionCard, AnimatedPressable, ListRow, IconBadge } from '../../components/ui';
import LinearGradient from 'react-native-linear-gradient';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { Colors, Typography, Spacing, Radius, tabBarScrollPadding } from '../../theme';
import { useAppStore } from '../../store';
import type { WellnessCategoryKey } from '../../types';
import ScoreProgressCard from '../../components/home/ScoreProgressCard';
import { useWellnessScoreChangeFeedback } from '../../hooks/useWellnessScoreChangeFeedback';
import ActivityBar from '../../components/home/ActivityBar';
import TrialCountdownBanner from '../../components/home/TrialCountdownBanner';
import MarketingHero from '../../components/home/MarketingHero';
import StartHereOnboardingModal from '../../components/home/StartHereOnboardingModal';
import DayOneChecklistModal from '../../components/home/DayOneChecklistModal';
import InAppGuideModal, { type InAppGuideDestination } from '../../components/home/InAppGuideModal';
import HomeNextSteps from '../../components/home/HomeNextSteps';
import DailyMotivationQuote from '../../components/home/DailyMotivationQuote';
import DailyPlanCard from '../../components/home/DailyPlanCard';
import CarePlanBanner from '../../components/home/CarePlanBanner';
import MedicalDisclaimerBanner from '../../components/common/MedicalDisclaimerBanner';
import { SensitiveCSQMask } from '../../components/common/SensitiveCSQMask';
import CheckInStreakCard from '../../components/home/CheckInStreakCard';
import TodaysOneThingCard from '../../components/home/TodaysOneThingCard';
import WeeklySummaryCard from '../../components/home/WeeklySummaryCard';
import type { WeekSummary } from '../../utils/weekSummary';
import StreakRecoveryCard from '../../components/home/StreakRecoveryCard';
import GoalReminderCard from '../../components/home/GoalReminderCard';
import WeeklyStepChallenge from '../../components/home/WeeklyStepChallenge';
import BiologicalAgeCard from '../../components/home/BiologicalAgeCard';
import VirtualTwinCard from '../../components/home/VirtualTwinCard';
import RefineWellnessCard from '../../components/home/RefineWellnessCard';
import { isDeeperCheckInComplete } from '../../utils/wellnessAssessmentScoring';
import ScoreImprovementCard from '../../components/wellness/ScoreImprovementCard';
import { getScoreImprovementAdvice } from '../../utils/recommendedModules';
import { navigateToLinkedModule } from '../../utils/fitnessModuleRouter';
import BodyMetricsCard from '../../components/home/BodyMetricsCard';
import HomePurposeLeadCard from '../../components/home/HomePurposeLeadCard';
import HomeCycleCard from '../../components/home/HomeCycleCard';
import ClinicianRecommendationsCard from '../../components/home/ClinicianRecommendationsCard';
import { healthKitService } from '../../services/healthkit';
import BodyHudCard from '../../components/home/bodyHud/BodyHudCard';
import WellnessOrbIntro from '../../components/home/bodyHud/WellnessOrbIntro';
import { analyticsHelper } from '../../services/analyticsHelper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyLifestyleMetricsToWellnessScore } from '../../services/lifestyleScoreService';
import { clinicianService } from '../../services/clinicianService';
import { gamificationService } from '../../services/gamificationService';
import { getRouteForModuleId } from '../../utils/fitnessModuleRouter';
import { greetingName } from '../../utils/greetingName';
import { getOrGeneratePlan } from '../../services/planGenerator';
import {
  wellnessService,
  planService,
  userService,
} from '../../services/firebase';
import { checkInService } from '../../services/checkInService';
import { actionKeyFor, scoreEngine } from '../../services/scoreEngine';
import { useRecordWellnessAction } from '../../hooks/useRecordWellnessAction';
import { onboardingStorage } from '../../services/onboardingStorage';
import type { AppPurpose } from '../../types/onboardingPrefs';
import { format } from 'date-fns';
import { buildTodayPulse } from '../../utils/todayPulse';

const HEALTH_SYNC_MIN_MS = 60_000;
const CSQ_SCREEN = 'Home - Dashboard';

export default function HomeScreen() {
  // Home design being tried. The palette button next to the date switches it.
  const homeLook = useHomeLook();
  // Date of birth / height / weight entered during onboarding, for accounts whose profile
  // doesn't have them yet (e.g. Apple or Google sign-ups): keeps the wellness age showing.
  const [baseline, setBaseline] = useState<{ dateOfBirth?: string; heightCm?: number; weightKg?: number } | null>(null);
  const baselineUid = useAppStore((s) => s.user?.uid);
  useEffect(() => {
    if (!baselineUid) return;
    onboardingStorage.getBaselineMetrics(baselineUid).then(setBaseline).catch(() => {});
  }, [baselineUid]);
  const GLASS = homeLook === 'glass';
  const PORTAL = homeLook === 'portal';
  const AURORA = homeLook === 'aurora';
  const SHEET = homeLook === 'sheet';
  const DUSK = homeLook === 'dusk';
  const pickHomeLook = () => {
    Alert.alert(
      'Home design',
      'Pick a design to try. You can switch back any time.',
      [
        ...HOME_LOOKS.map((l) => ({
          text: l.key === homeLook ? `${l.label}  ✓` : l.label,
          onPress: () => setHomeLook(l.key),
        })),
        { text: 'Cancel', style: 'cancel' as const },
      ],
    );
  };
  const navigation = useNavigation<any>();
  const { record: recordWellnessAction } = useRecordWellnessAction();
  const {
    user,
    wellnessScore,
    lastQuizAnswers,
    dailyPlan,
    activity,
    carePlan,
    setActivity,
    setDailyPlan,
    setWellnessScore,
    setUser,
    markTaskComplete,
    setGymVisit,
    checkInStreak,
    hasCheckedInToday,
    streakFreezes,
    streakBroken,
    longestStreak,
    setCheckInMeta,
    clinicianRecommendations,
    setClinicianRecommendations,
    hasUnseenCarePlan,
  } = useAppStore(
    useShallow((s) => ({
      user: s.user,
      wellnessScore: s.wellnessScore,
      lastQuizAnswers: s.lastQuizAnswers,
      dailyPlan: s.dailyPlan,
      activity: s.activity,
      carePlan: s.carePlan,
      setActivity: s.setActivity,
      setDailyPlan: s.setDailyPlan,
      setWellnessScore: s.setWellnessScore,
      hasUnseenCarePlan: s.hasUnseenCarePlan,
      setUser: s.setUser,
      markTaskComplete: s.markTaskComplete,
      setGymVisit: s.setGymVisit,
      checkInStreak: s.checkInStreak,
      hasCheckedInToday: s.hasCheckedInToday,
      streakFreezes: s.streakFreezes,
      streakBroken: s.streakBroken,
      longestStreak: s.longestStreak,
      setCheckInMeta: s.setCheckInMeta,
      clinicianRecommendations: s.clinicianRecommendations,
      setClinicianRecommendations: s.setClinicianRecommendations,
    })),
  );

  const [refreshing, setRefreshing] = useState(false);
  const [hudRefreshKey, setHudRefreshKey] = useState(0);
  // Tracks whether the Wellness Index card is in the scroll viewport, so the WebGL
  // sphere stops rendering once it's scrolled past (state flips only on change).
  const [hudOnScreen, setHudOnScreen] = useState(true);
  const hudBox = useRef({ top: 0, height: 0 });
  // The sphere sits inside the dark top area, so its offset in the scroll content is hero top + its own y.
  const heroTop = useRef(0);
  const insets = useSafeAreaInsets();
  const hudViewport = useRef({ y: 0, height: 0 });
  const updateHudOnScreen = useCallback(() => {
    const { top, height } = hudBox.current;
    const { y, height: vh } = hudViewport.current;
    if (!height || !vh) return;
    const visible = top < y + vh && top + height > y;
    setHudOnScreen((prev) => (prev === visible ? prev : visible));
  }, []);
  const [showDisclaimer, setShowDisclaimer] = useState(true);
  const [healthAvailable, setHealthAvailable] = useState(false);
  const [weeklySteps, setWeeklySteps] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<WellnessCategoryKey | null>(null);
  const scoreFeedback = useWellnessScoreChangeFeedback(wellnessScore);
  const [showStartHere, setShowStartHere] = useState(false);
  const [showDayOne, setShowDayOne] = useState(false);
  const [weekSummary, setWeekSummary] = useState<WeekSummary | null>(null);
  const [showInAppGuide, setShowInAppGuide] = useState(false);
  // The quick-start tour is decided before anything else opens on a first Home visit.
  const [tourChecked, setTourChecked] = useState(false);
  const [startHereDone, setStartHereDone] = useState(true);
  const [dayOneDone, setDayOneDone] = useState(true);
  const [appPurpose, setAppPurpose] = useState<AppPurpose | null>(null);
  const [screenFocused, setScreenFocused] = useState(true);
  const [storedDeeperComplete, setStoredDeeperComplete] = useState(false);
  const [hideRefinePrompt, setHideRefinePrompt] = useState(false);
  const offeredDayOne = useRef(false);
  const lastHealthSyncAt = useRef(0);
  const healthSyncInFlight = useRef(false);
  const lastHomeInitUid = useRef<string | null>(null);
  const funnelComplete = !!user?.onboardingComplete;
  // "Meet your Wellness Orb": shown once, the first time Home opens after the questionnaire.
  const [showOrbIntro, setShowOrbIntro] = useState(false);
  const orbIntroOpen = useRef(false);
  const dayOneQueued = useRef(false);

  const toggleCategory = useCallback((key: WellnessCategoryKey) => {
    setSelectedCategory((prev) => (prev === key ? null : key));
  }, []);

  const openVirtualTwin = useCallback(() => {
    navigation.navigate(Screen.virtualTwin);
  }, [navigation]);


  const syncHealthKit = useCallback(
    async (opts?: { force?: boolean; applyLifestyle?: boolean }) => {
      if (healthSyncInFlight.current) return;
      const now = Date.now();
      if (!opts?.force && now - lastHealthSyncAt.current < HEALTH_SYNC_MIN_MS) {
        return;
      }

      healthSyncInFlight.current = true;
      try {
        const connected = await healthKitService.isConnected();
        setHealthAvailable(connected);
        if (!connected) {
          lastHealthSyncAt.current = Date.now();
          return;
        }

        const [snapshot, history] = await Promise.all([
          healthKitService.getTodayActivity(),
          healthKitService.getActivityHistory(7),
        ]);
        setActivity(snapshot);
        setWeeklySteps(history.reduce((sum, d) => sum + d.steps, 0));

        if (opts?.applyLifestyle !== false && user?.uid) {
          const updated = await applyLifestyleMetricsToWellnessScore(user.uid, snapshot);
          if (updated) setWellnessScore(updated);
        }
        lastHealthSyncAt.current = Date.now();
      } catch {
        // HealthKit can fail on simulator / denied permission
      } finally {
        healthSyncInFlight.current = false;
      }
    },
    [user?.uid, setActivity, setWellnessScore],
  );

  const loadCheckInMeta = useCallback(async () => {
    if (!user) return;
    try {
      let freezes = user.streakFreezes ?? 0;
      const status = await checkInService.getStreakStatus(user.uid, freezes);
      if (status.broken && freezes > 0) {
        const freezeResult = await checkInService.maybeApplyStreakFreeze(user.uid, freezes);
        if (freezeResult.used) {
          freezes = freezeResult.remaining;
          await userService.updateProfile(user.uid, { streakFreezes: freezes });
          setUser({ ...user, streakFreezes: freezes });
        }
      }
      const [checkedIn, todaysCheckIn] = await Promise.all([
        checkInService.hasCheckedInToday(user.uid),
        checkInService.getTodaysCheckIn(user.uid),
      ]);
      const refreshedStatus = await checkInService.getStreakStatus(user.uid, freezes);
      setCheckInMeta({
        streak: refreshedStatus.current,
        hasCheckedInToday: checkedIn,
        todaysCheckIn,
        streakFreezes: freezes,
        streakBroken: refreshedStatus.broken,
        longestStreak: refreshedStatus.longest,
      });
    } catch {}
  }, [user, setUser, setCheckInMeta]);

  const fetchLatestScore = useCallback(async () => {
    if (!user) return null;
    try {
      const score = await wellnessService.getLatestScore(user.uid);
      if (score) setWellnessScore(score);
      return score;
    } catch {
      return useAppStore.getState().wellnessScore;
    }
  }, [user, setWellnessScore]);

  const initHome = useCallback(async () => {
    await syncHealthKit({ force: true, applyLifestyle: true });
    await loadCheckInMeta();
    let score = await fetchLatestScore();
    const currentUser = useAppStore.getState().user;
    if (currentUser && score) {
      // Neglected areas drift back towards the quiz baseline (at most once a day).
      const decayed = await scoreEngine.runDailyDecay(currentUser.uid);
      if (decayed) {
        score = decayed;
        setWellnessScore(decayed);
      }
      scoreEngine
        .getTodaysActionKeys(currentUser.uid)
        .then((keys) => useAppStore.getState().setTodaysScoreActions(keys))
        .catch(() => {});
      scoreEngine
        .getWeekSummary(currentUser.uid)
        .then((summary) => setWeekSummary(summary))
        .catch(() => {});
    }
    const currentCarePlan = useAppStore.getState().carePlan;
    if (currentUser && score) {
      const plan = await getOrGeneratePlan(
        currentUser.uid,
        score,
        currentCarePlan,
        currentUser.primaryGoal ?? undefined,
        {
          experienceLevel: currentUser.experienceLevel,
          trainingDaysPerWeek: currentUser.trainingDaysPerWeek,
        },
      );
      setDailyPlan(plan);
    }
  }, [syncHealthKit, loadCheckInMeta, fetchLatestScore, setDailyPlan, setWellnessScore]);

  useEffect(() => {
    if (!user?.uid) return;

    if (lastHomeInitUid.current !== user.uid) {
      lastHomeInitUid.current = user.uid;
      lastHealthSyncAt.current = 0;
      initHome();
    }

    let cancelled = false;
    (async () => {
      const done = await onboardingStorage.hasCompletedStartHere(user.uid);
      if (cancelled) return;
      if (
        done ||
        funnelComplete ||
        user.quizComplete ||
        (user.healthGoals?.length ?? 0) > 0 ||
        !!user.primaryGoal
      ) {
        if (!done) await onboardingStorage.markStartHereComplete(user.uid);
        setStartHereDone(true);
        return;
      }
      setStartHereDone(false);
    })();
    onboardingStorage.hasCompletedDayOneChecklist(user.uid).then((done) => {
      if (!cancelled) setDayOneDone(done);
    });
    setTourChecked(false);
    onboardingStorage
      .shouldShowAppTour(user.uid, user.createdAt)
      .then((show) => {
        if (!cancelled && show) setShowInAppGuide(true);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setTourChecked(true);
      });
    (async () => {
      const fromProfile = user.appPurpose as AppPurpose | undefined;
      if (fromProfile) {
        if (!cancelled) setAppPurpose(fromProfile);
        return;
      }
      const stored = await onboardingStorage.getAppPurpose(user.uid);
      if (cancelled) return;
      if (stored) {
        setAppPurpose(stored as AppPurpose);
        return;
      }
      if (user.primaryGoal === 'clinician' || user.healthGoals?.includes('clinician')) {
        setAppPurpose('clinician');
        return;
      }
      if (user.primaryGoal === 'condition' || user.healthGoals?.includes('condition')) {
        setAppPurpose('clinician');
      }
    })();

    // Care plans are watched once for the whole patient app (CarePlanArrivalNotice),
    // which keeps the store's carePlan / unseen flag current for this screen too.
    const unsubRecs = clinicianService.watchFitnessHubRecommendations(
      user.uid,
      setClinicianRecommendations,
    );
    return () => {
      cancelled = true;
      unsubRecs();
    };
    // Intentionally uid-scoped — avoid re-init on array identity churn from setUser.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      // Skip lifestyle rewrite on every tab return — activity refresh only, throttled.
      syncHealthKit({ applyLifestyle: false });
      if (user?.uid) {
        onboardingStorage.hasDeeperCheckInComplete(user.uid).then(setStoredDeeperComplete).catch(() => {});
        onboardingStorage.hasAppTourReplay(user.uid).then((replay) => {
          if (replay) setShowInAppGuide(true);
        }).catch(() => {});
      }
      return () => setScreenFocused(false);
    }, [syncHealthKit, user?.uid]),
  );

  const maybeOfferDayOne = useCallback(() => {
    if (!user || dayOneDone || offeredDayOne.current) return;
    // Wait for the orb introduction to close first (only one modal can show at a time).
    if (orbIntroOpen.current) {
      dayOneQueued.current = true;
      return;
    }
    offeredDayOne.current = true;
    setTimeout(() => setShowDayOne(true), 700);
  }, [user, dayOneDone]);

  const openClinicianModule = useCallback(
    (moduleId: string) => {
      const route = getRouteForModuleId(moduleId);
      if (route) {
        navigation.navigate(Screen.tabFitness, { screen: route.screen, params: route.params });
      } else {
        navigation.navigate(Screen.tabFitness, { screen: Screen.fitnessHub });
      }
    },
    [navigation],
  );

  const handleInAppGuideAction = (destination: InAppGuideDestination) => {
    setShowInAppGuide(false);
    if (user) onboardingStorage.markInAppGuideComplete(user.uid);
    // Only one first-run sheet: the Quick start checklist stays on Home (onDayOne) rather than popping up.
    switch (destination) {
      case 'home':
        navigation.navigate(Screen.tabHome, { screen: Screen.homeDashboard });
        break;
      case 'dailyCheckIn':
        navigation.navigate(Screen.dailyCheckIn);
        break;
      case 'dailyPlan':
        navigation.navigate(Screen.dailyPlan);
        break;
      case 'aiInsights':
        navigation.navigate(Screen.tabAiInsights);
        break;
      case 'fitness':
        navigation.navigate(Screen.tabFitness);
        break;
      case 'foods':
        navigation.navigate(Screen.tabFitness, { screen: Screen.nutritionBasics });
        break;
      case 'clinician':
        navigation.navigate(Screen.tabMyCare, { screen: Screen.connectClinician });
        break;
      case 'analytics':
        navigation.navigate(Screen.tabAnalytics);
        break;
      case 'more':
        navigation.navigate(Screen.tabMore);
        break;
    }
  };

  const dismissInAppGuide = () => {
    setShowInAppGuide(false);
    if (user) onboardingStorage.markInAppGuideComplete(user.uid);
  };

  const loadPlan = async () => {
    if (!user || !wellnessScore) return;
    try {
      const plan = await getOrGeneratePlan(user.uid, wellnessScore, carePlan, user.primaryGoal ?? undefined, {
        experienceLevel: user.experienceLevel,
        trainingDaysPerWeek: user.trainingDaysPerWeek,
      });
      setDailyPlan(plan);
    } catch {}
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setHudRefreshKey((k) => k + 1);
    await initHome();
    setRefreshing(false);
  }, [initHome]);

  const handleTaskComplete = async (taskId: string) => {
    if (!user || !dailyPlan) return;
    const task = dailyPlan.tasks.find((t) => t.id === taskId);
    if (!task || task.status === 'complete') return;

    markTaskComplete(taskId);
    await planService.updateTaskStatus(user.uid, dailyPlan.date, taskId, 'complete');

    const updatedScore = (await recordWellnessAction({
      source: 'task',
      sourceId: task.id,
      category: task.category,
      basePoints: task.scoreBoost,
    }))?.score ?? null;
    if (updatedScore) {
      setWellnessScore(updatedScore);
    }
    gamificationService.recordEvent(user.uid, 'tasksCompleted').catch(() => {});
    if (task.category === 'mental' || task.category === 'sleep') {
      gamificationService.recordEvent(user.uid, 'mindfulnessSessions').catch(() => {});
    }
  };

  const handleGymVisit = async (visited: boolean) => {
    if (!user || !dailyPlan) return;
    setGymVisit(visited);
    await planService.updateGymVisit(user.uid, dailyPlan.date, visited);
    if (visited) {
      const updatedScore = (await recordWellnessAction({ source: 'gym', sourceId: 'visit', category: 'fitness' }))?.score ?? null;
      if (updatedScore) setWellnessScore(updatedScore);
      gamificationService.recordEvent(user.uid, 'gymVisits').catch(() => {});
    }
  };

  const openProfile = useCallback(() => {
    navigation.navigate(Screen.tabMore, { screen: Screen.profile });
  }, [navigation]);

  const openWellnessQuiz = useCallback(() => {
    if (navigationRef.isReady()) {
      navigationRef.navigate(Screen.wellnessQuiz);
    }
  }, []);

  const openDeeperCheckIn = useCallback(() => {
    if (navigationRef.isReady()) {
      navigationRef.navigate(Screen.wellnessQuiz, { mode: 'deeper' });
    }
  }, []);

  const openPurposeLead = useCallback(() => {
    if (appPurpose === 'clinician') {
      navigation.navigate(Screen.tabMyCare, { screen: Screen.connectClinician });
      return;
    }
    if (appPurpose === 'wellness_score' || appPurpose === 'all') {
      navigation.navigate(Screen.tabAnalytics);
      return;
    }
    navigation.navigate(Screen.tabFitness);
  }, [appPurpose, navigation]);

  const openBodyMetrics = useCallback(() => {
    navigation.navigate(Screen.bodyMetrics);
  }, [navigation]);

  const openHealthPermissions = useCallback(() => {
    navigation.navigate(Screen.healthPermissions);
  }, [navigation]);

  const openActivityDashboard = useCallback(() => {
    navigation.navigate(Screen.activityDashboard);
  }, [navigation]);

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const nameForGreeting = greetingName(user);

  const weeklyStepsTotal = weeklySteps || (activity?.steps ?? 0) * 5;
  // The Pulse (the sphere's beating core): today's check-in, steps and plan tasks.
  const todayPulse = useMemo(
    () =>
      buildTodayPulse({
        checkedIn: !!hasCheckedInToday,
        tasks: dailyPlan?.tasks,
        steps: activity?.steps ?? 0,
      }),
    [hasCheckedInToday, dailyPlan, activity?.steps],
  );
  const scoreImproved = wellnessScore && wellnessScore.overall >= 8;
  const hasAssessment = !!wellnessScore;

  const orbIntroKey = user?.uid ? `wellnessOrbIntroSeen:${user.uid}` : null;
  // First Home visit with a score: introduce the orb, once nothing else is on screen.
  // Care-plan notice at the top of Home: the patient can dismiss it. Remembered per
  // plan, so it comes back only when the clinician sends a new plan.
  const planBannerKey = user?.uid ? `carePlanBannerDismissed:${user.uid}` : null;
  const [dismissedPlanBannerId, setDismissedPlanBannerId] = useState<string | null>(null);
  useEffect(() => {
    if (!planBannerKey) return;
    AsyncStorage.getItem(planBannerKey)
      .then((v) => setDismissedPlanBannerId(v))
      .catch(() => {});
  }, [planBannerKey]);
  const dismissPlanBanner = useCallback(
    (planId: string) => {
      setDismissedPlanBannerId(planId);
      if (planBannerKey) AsyncStorage.setItem(planBannerKey, planId).catch(() => {});
    },
    [planBannerKey],
  );

  useEffect(() => {
    if (!orbIntroKey || !hasAssessment || !screenFocused || !tourChecked) return;
    if (showOrbIntro || showDayOne || showStartHere || showInAppGuide) return;
    let cancelled = false;
    AsyncStorage.getItem(orbIntroKey)
      .then((seen) => {
        if (cancelled || seen) return;
        orbIntroOpen.current = true;
        setTimeout(() => !cancelled && setShowOrbIntro(true), 600);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [orbIntroKey, hasAssessment, screenFocused, tourChecked, showOrbIntro, showDayOne, showStartHere, showInAppGuide]);

  const closeOrbIntro = useCallback(() => {
    setShowOrbIntro(false);
    orbIntroOpen.current = false;
    if (orbIntroKey) AsyncStorage.setItem(orbIntroKey, '1').catch(() => {});
    analyticsHelper.trackFeatureInteraction('Body HUD', 'orb_intro_done', CSQ_SCREEN);
    if (dayOneQueued.current) {
      dayOneQueued.current = false;
      setTimeout(() => setShowDayOne(true), 500);
    }
  }, [orbIntroKey]);
  const deeperComplete =
    !!user?.deeperCheckInComplete ||
    storedDeeperComplete ||
    isDeeperCheckInComplete(lastQuizAnswers);
  const showRefinePrompt = hasAssessment && !deeperComplete && !hideRefinePrompt;
  const improvementPlan = useMemo(
    () => getScoreImprovementAdvice(wellnessScore?.categories, 3),
    [wellnessScore?.categories],
  );
  // Today's one thing: the first recommended module for the lowest area.
  const oneThing = useMemo(() => {
    const area = improvementPlan[0];
    const module = area?.modules[0];
    return area && module ? { area, module } : null;
  }, [improvementPlan]);
  const todaysActions = useAppStore((s) => s.todaysScoreActions);
  const oneThingDone = !!oneThing &&
    todaysActions.includes(actionKeyFor({ source: 'module', sourceId: oneThing.module.id }));

  return (
    <AppScreen
      edges={['left', 'right']}
      statusBarStyle={PORTAL ? 'dark-content' : 'light-content'}
      style={GLASS ? styles.glassScreen : undefined}
    >
      {GLASS ? (
        <LinearGradient
          colors={GLASS_BG}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      <SurfaceToneContext.Provider value={GLASS ? 'dark' : null}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        onLayout={(e) => {
          hudViewport.current.height = e.nativeEvent.layout.height;
          updateHudOnScreen();
        }}
        onScroll={(e) => {
          hudViewport.current.y = e.nativeEvent.contentOffset.y;
          updateHudOnScreen();
        }}
        scrollEventThrottle={100}
      >
        {/* Pull-to-refresh: fill above the content in the top's colour, so no white gap shows. */}
        <View
          style={[
            styles.pullFill,
            { backgroundColor: PORTAL ? Colors.background : GLASS ? '#130D26' : DUSK ? '#0D1022' : HOME_DARK },
          ]}
          pointerEvents="none"
        />
        {/* Dark top: greeting and wellness sphere on one edge-to-edge surface. */}
        <View
          style={[styles.hero, GLASS && styles.heroGlass, PORTAL && styles.heroPortal, AURORA && styles.heroAurora, SHEET && styles.heroSheet, DUSK && styles.heroDusk, { paddingTop: insets.top + Spacing.sm }]}
          onLayout={(e) => {
            heroTop.current = e.nativeEvent.layout.y;
          }}
        >
        <View style={[styles.heroOverscroll, GLASS && styles.glassTop, PORTAL && styles.portalTop, DUSK && styles.duskTop]} pointerEvents="none" />
        {DUSK ? (
          <LinearGradient
            colors={DUSK_BG}
            locations={[0, 0.45, 0.76, 0.92, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        ) : null}
        {AURORA ? <AuroraGlow /> : null}
        {AURORA || DUSK ? (
          // Bottom of the dark top melts, glows and all, into the white page.
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', '#FFFFFF']}
            locations={[0, 0.55, 1]}
            style={styles.auroraFade}
            pointerEvents="none"
          />
        ) : null}
        <TrialCountdownBanner />

        {carePlan && dismissedPlanBannerId !== carePlan.id ? (
          <CarePlanBanner
            carePlan={carePlan}
            isNew={hasUnseenCarePlan}
            onDismiss={() => dismissPlanBanner(carePlan.id)}
            onPress={() => {
              if (user?.clinicianId) {
                navigation.navigate(Screen.tabMyCare, { screen: Screen.carePlan });
              } else {
                navigation.navigate(Screen.tabMore, { screen: Screen.carePlan });
              }
            }}
          />
        ) : null}

        {!hasAssessment && (
          <MarketingHero onStartQuiz={openWellnessQuiz} />
        )}

        <View style={styles.greetingRow}>
          <AnimatedPressable
            onPress={openProfile}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <LinearGradient colors={['#F56389', '#F78AA6']} style={styles.avatarCircle}>
              <SensitiveCSQMask>
                <Text style={styles.avatarLetter}>
                  {nameForGreeting[0]?.toUpperCase() ?? 'P'}
                </Text>
              </SensitiveCSQMask>
            </LinearGradient>
          </AnimatedPressable>
          <View style={styles.greetingText}>
            <Text style={[styles.greetingLine, PORTAL && styles.greetingLineLt]}>{greeting()}</Text>
            <SensitiveCSQMask>
              <Text style={[styles.greetingName, PORTAL && styles.greetingNameLt]}>{nameForGreeting}</Text>
            </SensitiveCSQMask>
          </View>
          <View style={[styles.datePill, PORTAL && styles.datePillLt]}>
            <Text style={[styles.dateText, PORTAL && styles.dateTextLt]}>{format(new Date(), 'EEE, d MMM')}</Text>
          </View>
          <Pressable
            onPress={pickHomeLook}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Change Home design"
            testID="home_design_picker"
            style={({ pressed }) => [styles.lookBtn, PORTAL && styles.datePillLt, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="color-palette-outline" size={18} color={PORTAL ? Colors.text : '#C9CDD5'} />
          </Pressable>
        </View>

        <View
          onLayout={(e) => {
            hudBox.current = { top: heroTop.current + e.nativeEvent.layout.y, height: e.nativeEvent.layout.height };
            updateHudOnScreen();
          }}
        >
          <BodyHudCard
            uid={user?.uid}
            wellnessScore={wellnessScore}
            selectedCategory={selectedCategory}
            onSelectCategory={toggleCategory}
            streakDays={checkInStreak}
            todayPulse={todayPulse}
            // The 3D sphere only renders while Home is focused AND the card is on screen.
            focused={screenFocused && hudOnScreen && !showOrbIntro}
            refreshKey={hudRefreshKey}
            csqScreen={CSQ_SCREEN}
            variant={PORTAL ? 'portal' : SHEET ? 'sheet' : 'dark'}
            onOpenIntro={() => {
              orbIntroOpen.current = true;
              setShowOrbIntro(true);
            }}
          />
        </View>
        </View>

        {/* Virtual twin: always shown right under the sphere so it's easy to find. */}
        <VirtualTwinCard
          onPress={openVirtualTwin}
          dateOfBirth={user?.dateOfBirth ?? baseline?.dateOfBirth}
          wellnessScore={wellnessScore}
          heightCm={user?.heightCm ?? baseline?.heightCm}
          weightKg={user?.weightKg ?? baseline?.weightKg}
        />

        {/* Below the sphere, sorted from most to least important. */}
        {/* 0. One clear action for today */}
        {hasAssessment && oneThing ? (
          <TodaysOneThingCard
            areaLabel={oneThing.area.categoryLabel}
            areaColor={oneThing.area.categoryColor}
            areaScore={oneThing.area.score}
            moduleTitle={oneThing.module.title}
            moduleId={oneThing.module.id}
            done={oneThingDone}
            onPress={openClinicianModule}
          />
        ) : null}

        {/* 1. What to do next */}
        <View style={styles.guidanceGroup}>
          {hasAssessment && (
            <HomeNextSteps
              startHereDone={startHereDone || funnelComplete}
              dayOneDone={dayOneDone}
              needsDeeperCheckIn={hasAssessment && !deeperComplete}
              hasCheckedInToday={hasCheckedInToday}
              healthConnected={healthAvailable}
              dailyPlan={dailyPlan}
              carePlan={carePlan}
              onStartHere={() => setShowStartHere(true)}
              onDayOne={() => setShowDayOne(true)}
              onDeeperCheckIn={openDeeperCheckIn}
              onCheckIn={() => navigation.navigate(Screen.dailyCheckIn)}
              onDailyPlan={() => navigation.navigate(Screen.dailyPlan)}
              onCarePlan={() => navigation.navigate(Screen.tabMyCare, { screen: Screen.carePlan })}
              onConnectHealth={() => navigation.navigate(Screen.healthPermissions)}
              onOpenAiInsights={() => navigation.navigate(Screen.tabAiInsights)}
            />
          )}
        </View>

        {scoreImproved && !scoreFeedback && (
          <View style={styles.celebrationBanner}>
            <Text style={styles.celebrationText}>Your wellness score is excellent. Keep it up!</Text>
          </View>
        )}

        {/* 2. Streak / daily check-in */}
        {streakBroken && !hasCheckedInToday ? (
          <StreakRecoveryCard
            longest={longestStreak}
            freezes={streakFreezes}
            onPress={() => navigation.navigate(Screen.dailyCheckIn)}
          />
        ) : (
          <CheckInStreakCard
            streak={checkInStreak}
            needsCheckIn={!hasCheckedInToday}
            onPress={() => navigation.navigate(Screen.dailyCheckIn)}
          />
        )}

        {/* 3. Today's plan */}
        {hasAssessment && dailyPlan ? (
          <DailyPlanCard
            plan={dailyPlan}
            onStart={() => navigation.navigate(Screen.dailyPlan)}
            onTaskPress={(task) => navigation.navigate(Screen.taskDetail, { task })}
            onTaskComplete={handleTaskComplete}
            onGymVisit={handleGymVisit}
          />
        ) : hasAssessment ? (
          <TouchableOpacity accessibilityRole="button" style={styles.planEmptyCTA} onPress={loadPlan}>
            <IconBadge name="calendar-outline" color={Colors.primary} size="md" />
            <View>
              <Text style={styles.planEmptyTitle}>No plan yet</Text>
              <Text style={styles.planEmptySub}>Tap to generate today's plan</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>
        ) : null}

        {/* 3b. Your week */}
        {hasAssessment && weekSummary ? (
          <WeeklySummaryCard summary={weekSummary} sharedWithClinician={!!user?.clinicianId} />
        ) : null}

        {/* 4. From your clinician */}
        {clinicianRecommendations && (
          <ClinicianRecommendationsCard
            recommendation={clinicianRecommendations}
            onModulePress={openClinicianModule}
            onViewAll={() => navigation.navigate(Screen.tabFitness, { screen: Screen.fitnessHub })}
          />
        )}

        {/* 5. Wellness age + virtual twin */}
        <BiologicalAgeCard
          dateOfBirth={user?.dateOfBirth ?? baseline?.dateOfBirth}
          wellnessScore={wellnessScore}
          heightCm={user?.heightCm ?? baseline?.heightCm}
          weightKg={user?.weightKg ?? baseline?.weightKg}
          onImproveScore={showRefinePrompt ? openDeeperCheckIn : undefined}
          showAccuracyPrompt={showRefinePrompt}
          onAddDateOfBirth={openProfile}
          onOpenVirtualTwin={openVirtualTwin}
        />

        {/* 5. Your progress */}
        <ScoreProgressCard
          uid={user?.uid}
          wellnessScore={wellnessScore}
          refreshKey={hudRefreshKey}
          onOpenAnalytics={() => navigation.navigate(Screen.tabAnalytics)}
          onTakeAssessment={openWellnessQuiz}
          csqScreen={CSQ_SCREEN}
        />

        {/* 6. Today's activity */}
        <ActivityBar
          activity={activity}
          onRefresh={() => {
            void syncHealthKit({ force: true, applyLifestyle: true });
          }}
          onPress={openActivityDashboard}
        />

        <BodyMetricsCard
          activity={activity}
          healthConnected={healthAvailable}
          onPress={openBodyMetrics}
          onConnectHealth={openHealthPermissions}
        />

        {/* 8. How to improve your score */}
        {hasAssessment ? (
          <ScoreImprovementCard
            plan={improvementPlan}
            canOpenModules
            onOpenModule={(title) => navigateToLinkedModule(navigation, title)}
          />
        ) : null}

        {showRefinePrompt ? (
          <RefineWellnessCard
            onStart={openDeeperCheckIn}
            onLater={() => setHideRefinePrompt(true)}
          />
        ) : null}

        {/* 9. Goals and focus */}
        {user?.primaryGoal && (
          <GoalReminderCard goal={user.primaryGoal as any} />
        )}

        {appPurpose ? (
          <HomePurposeLeadCard
            purpose={appPurpose}
            linkedToClinician={!!user?.clinicianId}
            onPress={openPurposeLead}
          />
        ) : null}

        {/* 10. This week */}
        {hasAssessment && (
          <View style={styles.groupedSection}>
            <Text style={styles.groupedTitle}>Today's Insights</Text>
            <WeeklyStepChallenge weeklySteps={weeklyStepsTotal} />
          </View>
        )}

        {/* 11. Women's health */}
        <HomeCycleCard />

        {/* 12. Daily quote */}
        <DailyMotivationQuote />

        {/* 13. Medical disclaimer */}
        {showDisclaimer && (
          <MedicalDisclaimerBanner onDismiss={() => setShowDisclaimer(false)} />
        )}

        <SectionHeader title="Quick Access" icon="flash-outline" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickActionsRow}
        >
          {SHORTCUTS.map((s) => (
            <QuickActionCard
              key={s.label}
              label={s.label}
              subtitle={s.subtitle}
              icon={s.icon}
              colors={s.colors}
              onPress={() => navigation.navigate(s.tab, s.params)}
            />
          ))}
        </ScrollView>

        {!healthAvailable && (
          <TouchableOpacity accessibilityRole="button"
            style={styles.hkPrompt}
            onPress={() => navigation.navigate(Screen.healthPermissions)}
          >
            <IconBadge
              name={Platform.OS === 'android' ? 'phone-portrait-outline' : 'heart-outline'}
              color={Colors.brand}
              size="sm"
            />
            <Text style={styles.hkPromptText}>
              {Platform.OS === 'android'
                ? 'Connect Health Connect for activity tracking'
                : 'Connect Apple Health for activity tracking'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.brand} />
          </TouchableOpacity>
        )}
      </ScrollView>
      </SurfaceToneContext.Provider>

      <WellnessOrbIntro
        visible={showOrbIntro}
        wellnessScore={wellnessScore}
        onClose={closeOrbIntro}
      />
      <StartHereOnboardingModal
        visible={showStartHere}
        onClose={() => setShowStartHere(false)}
        onComplete={() => setStartHereDone(true)}
      />
      <InAppGuideModal
        visible={showInAppGuide}
        primaryGoal={user?.primaryGoal}
        onAction={handleInAppGuideAction}
        onDismiss={dismissInAppGuide}
      />
      <DayOneChecklistModal
        visible={showDayOne}
        onClose={() => setShowDayOne(false)}
        onMarkComplete={() => setDayOneDone(true)}
        onOpenCheckIn={() => {
          setShowDayOne(false);
          navigation.navigate(Screen.dailyCheckIn);
        }}
        onOpenCareTeam={() => {
          setShowDayOne(false);
          navigation.navigate(Screen.tabMyCare, { screen: Screen.connectClinician });
        }}
      />
      {/* Keeps the status bar readable once the dark top has scrolled away. */}
      <View style={[styles.statusBackdrop, GLASS && styles.glassTop, PORTAL && styles.portalTop, DUSK && styles.duskTop, { height: insets.top }]} pointerEvents="none" />
    </AppScreen>
  );
}

const SHORTCUTS = [
  { icon: 'camera-outline', label: 'Food Scan', subtitle: 'AI macros', colors: ['#A66BBF', '#27AE60'] as [string, string], tab: Screen.tabHome, params: { screen: Screen.foodScan } },
  { icon: 'pulse-outline', label: 'Recovery', subtitle: 'Strain & sleep', colors: ['#8B42A3', '#5B6EE1'] as [string, string], tab: Screen.tabHome, params: { screen: Screen.bodyMetrics } },
  { icon: 'folder-open-outline', label: 'Records', subtitle: 'GP vault', colors: ['#F56389', '#E8833A'] as [string, string], tab: Screen.tabMyCare, params: { screen: Screen.healthRecords } },
  { icon: 'game-controller-outline', label: 'Brain Games', subtitle: 'Train focus', colors: ['#7A57F5', '#A66BBF'] as [string, string], tab: Screen.tabFitness, params: { screen: Screen.brainGame, params: { gameId: 'memory-match' } } },
  { icon: 'leaf-outline', label: 'Breathing', subtitle: 'Calm down', colors: ['#A66BBF', '#8B42A3'] as [string, string], tab: Screen.tabFitness, params: { screen: Screen.breathingExercise } },
  { icon: 'moon-outline', label: 'Meditate', subtitle: 'Mindfulness', colors: ['#A66BBF', '#7A57F5'] as [string, string], tab: Screen.tabFitness, params: { screen: Screen.meditationTimer } },
  { icon: 'trending-up-outline', label: 'Progress', subtitle: 'Your stats', colors: ['#8B42A3', '#A66BBF'] as [string, string], tab: Screen.tabAnalytics, params: { screen: Screen.analyticsDashboard } },
  { icon: 'chatbubble-ellipses-outline', label: 'Coach', subtitle: 'Ask anything', colors: ['#F56389', '#F78AA6'] as [string, string], tab: Screen.tabAiInsights, params: { screen: Screen.aiHealthCoach } },
];

/** Background of the dark top of Home (greeting + wellness sphere). */
const HOME_DARK = '#0B0D12';
/** Design #5 Midnight glass: one deep gradient behind all of Home, cards become frosted glass. */
const GLASS_BG = ['#130D26', '#0E1024', '#0A0C16'];
/** Design #7 Dusk sky: navy through violet to lavender, then the fade melts it into white. */
const DUSK_BG = ['#0D1022', '#181A3A', '#3E3470', '#7E6FB0', '#A898CF'];
/** Design #8 Portal: light page, the sphere in its own dark circle. */
/** Design #9 Aurora glow: charcoal top with soft category-colour glows fading into the light page. */

/** Soft pink / violet / blue glows low in the dark top (design #9). */
function AuroraGlow() {
  const glow = (id: string, color: string, cx: string, cy: string, o: number) => (
    <RadialGradient id={id} cx={cx} cy={cy} rx="55%" ry="38%" gradientUnits="objectBoundingBox">
      <Stop offset="0" stopColor={color} stopOpacity={o} />
      <Stop offset="1" stopColor={color} stopOpacity={0} />
    </RadialGradient>
  );
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        {glow('gPurple', '#8B42A3', '50%', '45%', 0.42)}
        {glow('gPink', '#F56389', '18%', '82%', 0.38)}
        {glow('gBlue', '#5B8CFF', '85%', '78%', 0.34)}
      </Defs>
      <Rect width="100%" height="100%" fill="url(#gPurple)" />
      <Rect width="100%" height="100%" fill="url(#gPink)" />
      <Rect width="100%" height="100%" fill="url(#gBlue)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    padding: Spacing.base,
    gap: Spacing.sm,
    paddingBottom: tabBarScrollPadding,
  },
  guidanceGroup: { gap: 6 },
  activityDashCard: { padding: 0, overflow: 'hidden' },
  celebrationBanner: {
    backgroundColor: Colors.successLight,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(52, 199, 89, 0.25)',
  },
  celebrationText: { fontSize: Typography.size.sm, color: Colors.success, fontWeight: '700', textAlign: 'center' },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 2 },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { color: Colors.white, fontSize: Typography.size.sm, fontWeight: '800' },
  greetingText: { flex: 1 },
  greetingLine: { fontSize: Typography.size.xs, color: '#A3ACB9', fontWeight: '500' },
  greetingName: { fontSize: Typography.size.md, fontWeight: '800', color: '#F5F7FA', letterSpacing: -0.4 },
  datePill: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  dateText: { fontSize: Typography.size.xs, color: '#C9CDD5', fontWeight: '600' },
  hero: {
    backgroundColor: HOME_DARK,
    marginHorizontal: -Spacing.base,
    marginTop: -Spacing.base,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.md,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    gap: Spacing.sm,
  },
  glassScreen: { backgroundColor: '#0A0C16' },
  pullFill: { position: 'absolute', left: 0, right: 0, top: -1000, height: 1000 },
  heroSheet: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: 0 },
  heroDusk: { backgroundColor: 'transparent', borderBottomLeftRadius: 0, borderBottomRightRadius: 0, overflow: 'hidden', paddingBottom: 84 },
  duskTop: { backgroundColor: '#0D1022' },
  heroPortal: { backgroundColor: 'transparent', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  portalTop: { backgroundColor: Colors.background },
  heroAurora: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, overflow: 'hidden', paddingBottom: 72 },
  auroraFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 68 },
  greetingLineLt: { color: Colors.textSecondary },
  greetingNameLt: { color: Colors.text },
  lookBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  datePillLt: { backgroundColor: Colors.surface, borderColor: Colors.border },
  dateTextLt: { color: Colors.text },
  heroGlass: { backgroundColor: 'transparent', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  glassTop: { backgroundColor: '#130D26' },
  // Fills the gap above the dark top when pulling to refresh.
  heroOverscroll: { position: 'absolute', left: 0, right: 0, top: -800, height: 800, backgroundColor: HOME_DARK },
  statusBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: HOME_DARK },
  planEmptyCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.base,
  },
  planEmptyIcon: { fontSize: 32 },
  planEmptyTitle: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  planEmptySub: { fontSize: Typography.size.xs, color: Colors.textSecondary },
  chevron: { fontSize: 22, color: Colors.textTertiary, fontWeight: '300' },
  groupedSection: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.base,
    gap: Spacing.sm,
  },
  groupedTitle: { fontSize: Typography.size.lg, fontWeight: '700', color: Colors.text, letterSpacing: -0.3 },
  quickActionsRow: { paddingRight: Spacing.base, paddingBottom: Spacing.xs },
  retakeCard: { padding: 0 },
  retakeRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.base },
  retakeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retakeInfo: { flex: 1 },
  retakeTitle: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  retakeSub: { fontSize: Typography.size.xs, color: Colors.textSecondary, marginTop: 2 },
  hkPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(245, 99, 137, 0.08)',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.brandMuted,
  },
  hkPromptText: { flex: 1, fontSize: Typography.size.sm, color: Colors.brand, fontWeight: '600' },
});
