import React, { useCallback, useEffect, useState } from 'react';
import { Screen } from '../../navigation/screenNames';
import { View, Text, StyleSheet, ScrollView, Alert, Pressable } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Colors, Typography, Spacing, Radius, Shadow, tabBarScrollPadding } from '../../theme';
import { BrandButton, AnimatedPressable } from '../../components/ui';
import { useAppStore } from '../../store';
import { clinicianService } from '../../services/clinicianService';
import { carePlanService } from '../../services/firebase';
import { markCarePlanSeen, syncUnseenCarePlan } from '../../services/carePlanUnseen';
import type { ConnectionRequest } from '../../types';
import AppScreen from '../../components/common/AppScreen';
import { CLINICIAN_CONNECT_SHORT } from '../../types/onboardingPrefs';
import CareValueCard from '../../components/care/CareValueCard';
import { appConfig } from '../../config/appConfig';
import { canUseCarePathway, isCareAdmin } from '../../services/careAccess';
import DnaLoader from '../../components/ui/DnaLoader';

type LinkedClinicianDetails = {
  clinicianId: string;
  clinicianName: string;
  specialty?: string;
  email?: string;
  clinicName?: string;
};

export default function MyCareHubScreen() {
  const navigation = useNavigation<any>();
  const {
    user,
    carePlan,
    wellnessScore,
    setUser,
    setCarePlan,
    setClinicianRecommendations,
    setHasUnseenCarePlan,
  } = useAppStore();
  const [pendingCount, setPendingCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [pendingRequests, setPendingRequests] = useState<ConnectionRequest[]>([]);
  const [taskProgress, setTaskProgress] = useState({ done: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [clinicianDetails, setClinicianDetails] = useState<LinkedClinicianDetails | null>(null);
  const [loadingClinician, setLoadingClinician] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!user?.uid || !carePlan) return;
      markCarePlanSeen(user.uid, carePlan, setHasUnseenCarePlan).catch(() => {});
    }, [user?.uid, carePlan?.id, setHasUnseenCarePlan]),
  );

  useEffect(() => {
    if (!user) return;

    const unsubPending = user.clinicianId
      ? undefined
      : clinicianService.watchPendingRequestsForPatient(user.uid, (reqs) => {
          setPendingRequests(reqs);
          setPendingCount(reqs.length);
        });

    const clinicianId = user.clinicianId ?? carePlan?.clinicianId;
    let unsubMsgs: (() => void) | undefined;
    if (clinicianId) {
      const { messageService } = require('../../services/firebase');
      unsubMsgs = messageService.watchPatientUnread(user.uid, clinicianId, setUnreadMessages);
    } else {
      setUnreadMessages(0);
    }

    const unsubPlans = carePlanService.watchCarePlans(user.uid, (plans) => {
      const latest = plans[0] ?? null;
      setCarePlan(latest);
      if (latest?.tasks) {
        const done = latest.tasks.filter((t) => t.isComplete).length;
        setTaskProgress({ done, total: latest.tasks.length });
      } else {
        setTaskProgress({ done: 0, total: 0 });
      }
      syncUnseenCarePlan(user.uid, latest, setHasUnseenCarePlan).catch(() => {});
      setLoading(false);
    });

    return () => {
      unsubPending?.();
      unsubMsgs?.();
      unsubPlans();
    };
  }, [user?.uid, user?.clinicianId, carePlan?.clinicianId, setCarePlan, setHasUnseenCarePlan]);

  useEffect(() => {
    const clinicianId = user?.clinicianId ?? carePlan?.clinicianId;
    if (!user || !clinicianId) {
      setClinicianDetails(null);
      return;
    }

    let cancelled = false;
    setLoadingClinician(true);
    clinicianService
      .getPatientClinicianInfo(user.uid)
      .then((info) => {
        if (cancelled) return;
        if (info) {
          setClinicianDetails({
            ...info,
            clinicianName: carePlan?.clinicianName || info.clinicianName,
            specialty: info.specialty || carePlan?.specialty,
          });
          return;
        }
        setClinicianDetails({
          clinicianId,
          clinicianName: carePlan?.clinicianName || 'Your clinician',
          specialty: carePlan?.specialty,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setClinicianDetails({
          clinicianId,
          clinicianName: carePlan?.clinicianName || 'Your clinician',
          specialty: carePlan?.specialty,
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingClinician(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid, user?.clinicianId, carePlan?.clinicianId, carePlan?.clinicianName, carePlan?.specialty]);

  const handleDisconnect = () => {
    const linkedClinicianId =
      carePlan?.clinicianId ?? user?.clinicianId ?? clinicianDetails?.clinicianId;
    if (!user || !linkedClinicianId) return;
    Alert.alert('Disconnect', 'Stop sharing data with your clinician?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disconnect',
        style: 'destructive',
        onPress: async () => {
          try {
            await clinicianService.disconnectPatient(user.uid, linkedClinicianId);
            setUser({ ...user, clinicianId: undefined });
            setCarePlan(null);
            setClinicianRecommendations(null);
            setClinicianDetails(null);
            Alert.alert('Disconnected', 'You are no longer linked to your clinician.');
          } catch {
            Alert.alert('Error', 'Could not disconnect. Please try again.');
          }
        },
      },
    ]);
  };

  const connected = !!(carePlan || user?.clinicianId || clinicianDetails);

  const clinicianName =
    clinicianDetails?.clinicianName || carePlan?.clinicianName || 'Your clinician';
  const clinicianMeta = [clinicianDetails?.specialty || carePlan?.specialty, clinicianDetails?.clinicName]
    .filter(Boolean)
    .join(' · ');
  const progressPct =
    taskProgress.total > 0 ? Math.round((taskProgress.done / taskProgress.total) * 100) : 0;

  const renderStatusCard = () => {
    if (loading) {
      return (
        <View style={[styles.card, styles.loadingCard]}>
          <DnaLoader color={Colors.primary} />
        </View>
      );
    }

    if (connected) {
      return (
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
              {loadingClinician ? (
                <DnaLoader color={Colors.white} size="small" />
              ) : (
                <Text style={styles.heroInitial}>{clinicianName.trim()[0]?.toUpperCase() ?? 'C'}</Text>
              )}
            </View>
            <View style={styles.heroWho}>
              <Text style={styles.heroEyebrow}>YOUR CLINICIAN</Text>
              <Text style={styles.heroName} numberOfLines={1}>{clinicianName}</Text>
              {clinicianMeta ? (
                <Text style={styles.heroMeta} numberOfLines={1}>{clinicianMeta}</Text>
              ) : clinicianDetails?.email ? (
                <Text style={styles.heroMeta} numberOfLines={1}>{clinicianDetails.email}</Text>
              ) : null}
            </View>
            <View style={styles.linkedPill}>
              <View style={styles.linkedDot} />
              <Text style={styles.linkedText}>Linked</Text>
            </View>
          </View>

          {taskProgress.total > 0 && (
            <View style={styles.heroProgress}>
              <View style={styles.heroProgressHead}>
                <Text style={styles.heroProgressLabel}>
                  {carePlan?.title ? carePlan.title : 'Care plan'}
                </Text>
                <Text style={styles.heroProgressMeta}>
                  {taskProgress.done}/{taskProgress.total} done
                </Text>
              </View>
              <View style={styles.heroTrack}>
                <View style={[styles.heroFill, { width: `${Math.max(progressPct, 3)}%` }]} />
              </View>
            </View>
          )}

          <View style={styles.heroActions}>
            <Pressable
              onPress={() => navigation.navigate(Screen.carePlan)}
              style={({ pressed }) => [styles.heroBtnPrimary, pressed && { opacity: 0.9 }]}
              accessibilityRole="button"
            >
              <Ionicons name="clipboard-outline" size={15} color={Colors.primary} />
              <Text style={styles.heroBtnPrimaryText}>Care plan</Text>
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate(Screen.messages)}
              style={({ pressed }) => [styles.heroBtnGhost, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
            >
              <Ionicons name="chatbubble-ellipses-outline" size={15} color={Colors.white} />
              <Text style={styles.heroBtnGhostText}>Message</Text>
              {unreadMessages > 0 ? (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadText}>{unreadMessages}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </LinearGradient>
      );
    }

    return (
      <View style={[styles.card, styles.statusCard]}>
        <View style={styles.emptyHeader}>
          <View style={styles.emptyIcon}>
            <Ionicons name="medkit-outline" size={22} color={Colors.primary} />
          </View>
          <View style={styles.emptyCopy}>
            <Text style={styles.emptyTitle}>
              {pendingRequests.length > 0 ? 'Connection requests' : 'No clinician connected'}
            </Text>
            <Text style={styles.emptySub}>
              {pendingRequests.length > 0
                ? `${pendingCount} clinician${pendingCount === 1 ? '' : 's'} would like to connect with you.`
                : CLINICIAN_CONNECT_SHORT}
            </Text>
          </View>
        </View>
        {pendingRequests.length === 0 ? (
          <CareValueCard variant="patient" compact onWhatTheySee={() => navigation.navigate(Screen.clinicianSharing)} />
        ) : null}

        {pendingRequests.length > 0 && (
          <View style={styles.requestsBlock}>
            {pendingRequests.map((req) => (
              <View key={req.id} style={styles.requestRow}>
                <View style={styles.requestAvatar}>
                  <Text style={styles.requestInitial}>
                    {req.clinicianName?.[0]?.toUpperCase() ?? 'C'}
                  </Text>
                </View>
                <View style={styles.requestCopy}>
                  <Text style={styles.requestName} numberOfLines={1}>{req.clinicianName}</Text>
                  <Text style={styles.requestSub}>Wants to connect as your clinician</Text>
                </View>
                <BrandButton
                  label="Review"
                  compact
                  onPress={() => navigation.navigate(Screen.carePlan)}
                  style={styles.reviewBtn}
                />
              </View>
            ))}
          </View>
        )}

        <BrandButton
          label={pendingRequests.length > 0 ? 'Enter invite code' : 'Connect with invite code'}
          onPress={() => navigation.navigate(Screen.connectClinician)}
          style={styles.connectBtn}
        />
      </View>
    );
  };

  const tiles: Array<{
    key: string;
    title: string;
    subtitle: string;
    icon: string;
    tint: string;
    badge?: number;
    onPress: () => void;
  }> = [
    {
      key: 'plan',
      title: 'Care plan',
      subtitle: carePlan ? `${taskProgress.done}/${taskProgress.total} tasks done` : 'Tasks and goals',
      icon: 'clipboard-outline',
      tint: Colors.primary,
      onPress: () => navigation.navigate(Screen.carePlan),
    },
    {
      key: 'messages',
      title: 'Messages',
      subtitle: unreadMessages > 0 ? `${unreadMessages} unread` : 'Chat with your clinician',
      icon: 'chatbubbles-outline',
      tint: Colors.brand,
      badge: unreadMessages,
      onPress: () => navigation.navigate(Screen.messages),
    },
    {
      key: 'records',
      title: 'Health records',
      subtitle: 'Labs, letters, scans',
      icon: 'folder-open-outline',
      tint: Colors.warning,
      onPress: () => navigation.navigate(Screen.healthRecords),
    },
    {
      key: 'import',
      title: 'Import plan',
      subtitle: 'Enter a plan code',
      icon: 'qr-code-outline',
      tint: Colors.purpleLight,
      onPress: () => navigation.navigate(Screen.scanCustomPlan),
    },
  ];

  return (
    <AppScreen style={styles.safe} mesh={false} backgroundColor={Colors.backgroundAlt}>
      <View style={styles.header}>
        {navigation.canGoBack() ? (
          <Pressable
            onPress={() => navigation.goBack()}
            style={[styles.roundBtn, styles.backBtn]}
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={6}
          >
            <Ionicons name="chevron-back" size={20} color={Colors.text} />
          </Pressable>
        ) : null}
        <Text style={styles.kicker}>YOUR CARE TEAM</Text>
        <Text style={styles.headerTitle}>My Care</Text>
        <Text style={styles.headerSub}>
          {connected ? 'Care plans, messaging and guidance' : 'Connect with a doctor or therapist'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {renderStatusCard()}

        <Text style={styles.sectionTitle}>Quick actions</Text>
        <View style={styles.grid}>
          {[tiles.slice(0, 2), tiles.slice(2, 4)].map((row) => (
            <View key={row[0].key} style={styles.gridRow}>
              {row.map((t) => (
                <AnimatedPressable
                  key={t.key}
                  onPress={t.onPress}
                  style={styles.tile}
                  accessibilityRole="button"
                  accessibilityLabel={t.title}
                >
                  <View style={styles.tileTop}>
                    <View style={[styles.tileIcon, { backgroundColor: `${t.tint}1F` }]}>
                      <Ionicons name={t.icon as any} size={20} color={t.tint} />
                    </View>
                    {t.badge ? (
                      <View style={styles.tileBadge}>
                        <Text style={styles.tileBadgeText}>{t.badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.tileTitle}>{t.title}</Text>
                  <Text style={styles.tileSub} numberOfLines={2}>{t.subtitle}</Text>
                </AnimatedPressable>
              ))}
            </View>
          ))}
        </View>

        {canUseCarePathway(user?.email) ? (
          <>
            <Text style={styles.sectionTitle}>Get assessed</Text>
            <AnimatedPressable
              onPress={() => navigation.navigate(Screen.careAssessment)}
              style={styles.wideRow}
              accessibilityRole="button"
              accessibilityLabel="Get assessed. Answer a few questions, then book a video assessment"
            >
              <View style={[styles.tileIcon, { backgroundColor: `${Colors.primary}1F` }]}>
                <Ionicons name="medkit-outline" size={20} color={Colors.primary} />
              </View>
              <View style={styles.wideText}>
                <Text style={styles.tileTitle}>Get assessed</Text>
                <Text style={styles.tileSub}>Answer a few questions, then see a clinician by video</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => navigation.navigate(Screen.careAppointments)}
              style={[styles.wideRow, { marginTop: 10 }]}
              accessibilityRole="button"
            >
              <View style={[styles.tileIcon, { backgroundColor: `${Colors.primary}1F` }]}>
                <Ionicons name="videocam-outline" size={20} color={Colors.primary} />
              </View>
              <View style={styles.wideText}>
                <Text style={styles.tileTitle}>My video assessments</Text>
                <Text style={styles.tileSub}>Upcoming calls, outcomes and referral letters</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
            </AnimatedPressable>
            {isCareAdmin(user?.email) ? (
              <AnimatedPressable
                onPress={() => navigation.navigate(Screen.adminClinicianVerification)}
                style={[styles.wideRow, { marginTop: 10 }]}
                accessibilityRole="button"
              >
                <View style={[styles.tileIcon, { backgroundColor: `${Colors.textSecondary}1F` }]}>
                  <Ionicons name="shield-checkmark-outline" size={20} color={Colors.textSecondary} />
                </View>
                <View style={styles.wideText}>
                  <Text style={styles.tileTitle}>Verify clinicians</Text>
                  <Text style={styles.tileSub}>Admin · check registration numbers</Text>
                </View>
              </AnimatedPressable>
            ) : null}
            <View style={{ height: 14 }} />
          </>
        ) : null}

        <AnimatedPressable
          onPress={() => navigation.navigate(Screen.programs)}
          style={styles.wideRow}
          accessibilityRole="button"
        >
          <View style={[styles.tileIcon, { backgroundColor: `${Colors.fitness}1F` }]}>
            <Ionicons name="play-circle-outline" size={20} color={Colors.fitness} />
          </View>
          <View style={styles.wideText}>
            <Text style={styles.tileTitle}>My programs</Text>
            <Text style={styles.tileSub}>Active wellness programs</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
        </AnimatedPressable>

        {wellnessScore && (
          <View style={[styles.card, styles.scoreCard]}>
            <View style={styles.scoreBadge}>
              <Text style={styles.scoreValue}>{wellnessScore.overall.toFixed(1)}</Text>
              <Text style={styles.scoreOf}>/10</Text>
            </View>
            <View style={styles.scoreText}>
              <Text style={styles.scoreTitle}>Wellness snapshot</Text>
              <View style={styles.shareRow}>
                <Ionicons
                  name={connected ? 'eye-outline' : 'eye-off-outline'}
                  size={13}
                  color={connected ? Colors.success : Colors.textTertiary}
                />
                <Text style={styles.scoreSub}>
                  {connected ? 'Shared with your clinician' : 'Connect to share with a clinician'}
                </Text>
              </View>
            </View>
          </View>
        )}

        {connected && (
          <Pressable onPress={handleDisconnect} style={styles.disconnect} accessibilityRole="button" hitSlop={6}>
            <Ionicons name="unlink-outline" size={15} color={Colors.error} />
            <Text style={styles.disconnectText}>Disconnect clinician</Text>
          </Pressable>
        )}
      </ScrollView>
    </AppScreen>
  );
}

const TILE_GAP = 12;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.backgroundAlt },
  header: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  backBtn: { marginBottom: Spacing.sm },
  roundBtn: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.surface,
    alignItems: 'center', justifyContent: 'center', ...Shadow.card,
  },
  kicker: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1.2, color: Colors.primary, marginBottom: 2 },
  headerTitle: { fontSize: Typography.size['2xl'], fontWeight: '700', color: Colors.text, letterSpacing: -0.6 },
  headerSub: { fontSize: Typography.size.sm, color: Colors.textSecondary, marginTop: 2 },
  content: { paddingHorizontal: Spacing.base, paddingTop: Spacing.xs, paddingBottom: tabBarScrollPadding, gap: TILE_GAP },

  card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.md, ...Shadow.card },
  loadingCard: { alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.xl },
  statusCard: { gap: Spacing.md },

  // Hero
  hero: { borderRadius: Radius['2xl'], padding: Spacing.lg, overflow: 'hidden', gap: Spacing.md, ...Shadow.glow('#8B42A3') },
  heroGlowA: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.12)', top: -80, right: -50 },
  heroGlowB: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.08)', bottom: -50, left: -30 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroAvatar: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center',
  },
  heroInitial: { fontSize: Typography.size.xl, fontWeight: '800', color: Colors.white },
  heroWho: { flex: 1, gap: 1 },
  heroEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1, color: 'rgba(255,255,255,0.75)' },
  heroName: { fontSize: Typography.size.lg, fontWeight: '800', color: Colors.white, letterSpacing: -0.4 },
  heroMeta: { fontSize: Typography.size.xs, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  linkedPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: Radius.pill, paddingHorizontal: 9, paddingVertical: 4,
  },
  linkedDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#7CF5B0' },
  linkedText: { fontSize: 11, fontWeight: '700', color: Colors.white },
  heroProgress: { gap: 8, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: Radius.lg, padding: 12 },
  heroProgressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  heroProgressLabel: { flex: 1, fontSize: Typography.size.sm, fontWeight: '700', color: Colors.white },
  heroProgressMeta: { fontSize: Typography.size.xs, fontWeight: '800', color: Colors.white },
  heroTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  heroFill: { height: 8, borderRadius: 4, backgroundColor: Colors.white },
  heroActions: { flexDirection: 'row', gap: 10 },
  heroBtnPrimary: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: Colors.white, borderRadius: Radius.pill, paddingVertical: 11,
  },
  heroBtnPrimaryText: { fontSize: Typography.size.sm, fontWeight: '800', color: Colors.primary },
  heroBtnGhost: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)',
    borderRadius: Radius.pill, paddingVertical: 11,
  },
  heroBtnGhostText: { fontSize: Typography.size.sm, fontWeight: '800', color: Colors.white },
  unreadBadge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  unreadText: { fontSize: 10, fontWeight: '800', color: Colors.brand },

  // Not connected
  emptyHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  emptyIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  emptyCopy: { flex: 1, gap: Spacing.xxs },
  emptyTitle: { fontSize: Typography.size.lg, fontWeight: '800', color: Colors.text, letterSpacing: -0.3 },
  emptySub: { fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 20 },
  requestsBlock: { gap: Spacing.sm },
  requestRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.borderLight,
  },
  requestAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  requestInitial: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.primary },
  requestCopy: { flex: 1, gap: 2 },
  requestName: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  requestSub: { fontSize: Typography.size.xs, color: Colors.textSecondary },
  reviewBtn: { minWidth: 88, alignSelf: 'flex-start' },
  connectBtn: { marginTop: Spacing.xs },

  // Tiles
  sectionTitle: { fontSize: Typography.size.lg, fontWeight: '800', color: Colors.text, letterSpacing: -0.4, marginTop: Spacing.md },
  grid: { gap: TILE_GAP },
  gridRow: { flexDirection: 'row', gap: TILE_GAP },
  tile: { flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: 14, minHeight: 124, gap: 2, ...Shadow.card },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  tileIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileBadge: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: Colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  tileBadgeText: { fontSize: 11, fontWeight: '800', color: Colors.white },
  tileTitle: { fontSize: Typography.size.base, fontWeight: '800', color: Colors.text, letterSpacing: -0.2 },
  tileSub: { fontSize: Typography.size.xs, color: Colors.textSecondary, lineHeight: 16 },
  wideRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: 14, ...Shadow.card },
  wideText: { flex: 1, gap: 2 },

  // Snapshot
  scoreCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  scoreBadge: {
    flexDirection: 'row', alignItems: 'baseline', backgroundColor: Colors.primaryBg,
    borderRadius: Radius.lg, paddingHorizontal: 14, paddingVertical: 10,
  },
  scoreValue: { fontSize: Typography.size['2xl'], fontWeight: '800', color: Colors.primary, letterSpacing: -0.8 },
  scoreOf: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.textTertiary },
  scoreText: { flex: 1, gap: 4 },
  scoreTitle: { fontSize: Typography.size.base, fontWeight: '800', color: Colors.text },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  scoreSub: { fontSize: Typography.size.xs, color: Colors.textSecondary, fontWeight: '600' },

  disconnect: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: Spacing.md },
  disconnectText: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.error },
});
