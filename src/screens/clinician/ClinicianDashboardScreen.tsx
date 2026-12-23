import React, { useCallback, useEffect, useState } from 'react';
import CareValueCard from '../../components/care/CareValueCard';
import { Screen } from '../../navigation/screenNames';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Share, Alert } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors, Typography, Spacing, Radius } from '../../theme';
import { ClinicianLayout, ClinicianTheme } from '../../theme/clinicianTheme';
import { useAppStore } from '../../store';
import { clinicianService } from '../../services/clinicianService';
import { canUseCarePathway } from '../../services/careAccess';
import type { ClinicianStackParamList } from '../../types';
import AppScreen from '../../components/common/AppScreen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { AnimatedPressable } from '../../components/ui';
import type { PatientSummary } from '../../types';
import DnaLoader from '../../components/ui/DnaLoader';

type Nav = NativeStackNavigationProp<ClinicianStackParamList>;

function formatInviteCode(code: string): string {
  return code.trim().toUpperCase().split('').join(' ');
}

const INK = '#2E1240';

function Section({ title, children, action }: { title?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? (
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{title}</Text>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

function scoreTone(score: number): string {
  if (score >= 7) return Colors.success;
  if (score >= 5) return Colors.warning;
  return Colors.error;
}

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const W = 64;
  const H = 26;
  if (values.length < 2) {
    return <View style={{ width: W, height: H, justifyContent: 'center' }}><View style={{ height: 2, borderRadius: 1, backgroundColor: '#E6E8EC' }} /></View>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => `${2 + (i * (W - 4)) / (values.length - 1)},${H - 3 - ((v - min) / span) * (H - 6)}`)
    .join(' ');
  return (
    <Svg width={W} height={H} accessibilityLabel="Score trend">
      <Polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function PatientRow({ patient, trend, onPress, last }: { patient: PatientSummary; trend?: number[]; onPress: () => void; last?: boolean }) {
  const tone = scoreTone(patient.wellnessScore);
  const values = trend ?? [];
  const delta = values.length >= 2 ? values[values.length - 1] - values[0] : 0;
  const trendColor = values.length < 2 || Math.abs(delta) < 0.1 ? '#9AA1AE' : delta > 0 ? '#1E9E5A' : '#D93A4A';
  const deltaText = values.length >= 2 && Math.abs(delta) >= 0.1 ? `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta).toFixed(1)}` : null;
  return (
    <AnimatedPressable onPress={onPress} style={[styles.patientRow, !last && styles.patientDivider]} accessibilityRole="button"
      accessibilityLabel={`${patient.displayName}, wellness ${patient.wellnessScore.toFixed(1)}${deltaText ? `, ${delta > 0 ? 'up' : 'down'} ${Math.abs(delta).toFixed(1)}` : ''}`}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials(patient.displayName)}</Text>
        {patient.needsAttention ? <View style={styles.avatarDot} /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.patientName} numberOfLines={1}>{patient.displayName}</Text>
        <Text style={styles.patientMeta} numberOfLines={1}>
          {patient.needsAttention ? 'Needs attention · ' : ''}Active {patient.lastActive}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Sparkline values={values} color={trendColor} />
        {deltaText ? <Text style={[styles.delta, { color: trendColor }]}>{deltaText}</Text> : null}
      </View>
      <View style={[styles.scorePill, { backgroundColor: tone + '1A' }]}>
        <Text style={[styles.scorePillText, { color: tone }]}>{patient.wellnessScore.toFixed(1)}</Text>
      </View>
    </AnimatedPressable>
  );
}

export default function ClinicianDashboardScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const user = useAppStore((s) => s.user);
  const [patients, setPatients] = useState<Awaited<ReturnType<typeof clinicianService.fetchLinkedPatients>>>([]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [activePlans, setActivePlans] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [trends, setTrends] = useState<Record<string, number[]>>({});

  const load = useCallback(async () => {
    if (!user) return;
    const list = await clinicianService.fetchLinkedPatients(user.uid);
    setPatients(list);
    const [unreadCount, planCount, code] = await Promise.all([
      clinicianService.getUnreadMessageCount(user.uid, list.map((p) => p.uid)),
      clinicianService.getActiveCarePlanCount(user.uid),
      clinicianService.ensureInviteCode(user.uid),
    ]);
    setUnread(unreadCount);
    setActivePlans(planCount);
    setInviteCode(code);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    load().finally(() => setLoading(false));
    const unsub = clinicianService.watchLinkedPatients(user.uid, (list) => {
      setPatients(list);
      clinicianService.getUnreadMessageCount(user.uid, list.map((p) => p.uid)).then(setUnread);
    });
    return unsub;
  }, [user, load]);

  // Score trends for the patients shown on Home (sparklines).
  const trendKey = patients.slice(0, 8).map((p) => p.uid).join(',');
  useEffect(() => {
    if (!trendKey) return;
    let live = true;
    Promise.all(trendKey.split(',').map(async (uid) => [uid, await clinicianService.getScoreTrend(uid)] as const))
      .then((rows) => { if (live) setTrends(Object.fromEntries(rows)); });
    return () => { live = false; };
  }, [trendKey, refreshing]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const shareInviteCode = () => {
    if (!inviteCode) return;
    Share.share({
      message: `Join my care team on Wellness Shift. Use invite code: ${inviteCode}`,
    });
  };

  const openNewCarePlan = () => {
    if (patients.length === 0) {
      Alert.alert('Add a patient first', 'Link a patient before creating a care plan.');
      return;
    }
    navigation.navigate(Screen.createCarePlan, {});
  };

  const attentionPatients = patients.filter((p) => p.needsAttention);
  const greetingName = (() => {
    const name = user?.displayName?.trim();
    if (!name) return 'there';
    if (/^dr\.?\s/i.test(name)) {
      const rest = name.replace(/^dr\.?\s+/i, '');
      const chars = [...rest];
      if (chars.length > 0) chars[0] = chars[0].toUpperCase();
      return `Dr ${chars.join('')}`;
    }
    const first = name.split(' ')[0];
    const chars = [...first];
    if (chars.length > 0) chars[0] = chars[0].toUpperCase();
    return chars.join('');
  })();

  const QUICK_ACTIONS = [
    {
      icon: 'document-text-outline',
      title: 'New plan',
      subtitle: 'Create new',
      color: Colors.brand,
      bg: Colors.brandSubtle,
      onPress: openNewCarePlan,
    },
    {
      icon: 'person-add-outline',
      title: 'Add patient',
      subtitle: 'Link by email',
      color: ClinicianTheme.accent,
      bg: ClinicianTheme.accentSoft,
      onPress: () => navigation.navigate(Screen.addPatient),
    },
    {
      icon: 'chatbubbles-outline',
      title: 'Inbox',
      subtitle: unread > 0 ? `${unread} unread` : 'Messages',
      color: Colors.physical,
      bg: Colors.primaryLight,
      onPress: () => navigation.navigate(Screen.clinicianInbox),
    },
    {
      icon: 'library-outline',
      title: 'Modules',
      subtitle: 'Fitness Hub',
      color: Colors.nutrition,
      bg: Colors.successLight,
      onPress: () => navigation.navigate(Screen.clinicianModuleLibrary),
    },
  ];

  const showSchedule = canUseCarePathway(user?.email);
  const PRACTICE_TOOLS = [
    { icon: 'layers-outline' as const, title: 'Bulk actions', subtitle: 'Batch tools', screen: Screen.bulkActions },
    { icon: 'calendar-outline' as const, title: 'Schedule', subtitle: 'Visit planning', screen: Screen.clinicianSchedule },
    { icon: 'chatbubble-ellipses-outline' as const, title: 'Conversation starters', subtitle: 'Visit prompts', screen: Screen.conversationStarters },
    { icon: 'notifications-outline' as const, title: 'Between visits', subtitle: 'Support nudges', screen: Screen.betweenVisits },
    { icon: 'time-outline' as const, title: 'Audit log', subtitle: 'Activity history', screen: Screen.auditLog },
    { icon: 'fitness-outline' as const, title: 'Practice mode', subtitle: 'Workflow settings', screen: Screen.practiceMode },
    { icon: 'person-circle-outline' as const, title: 'Edit profile', subtitle: 'Practice details', screen: Screen.editClinicianProfile },
    { icon: 'shield-checkmark-outline' as const, title: 'Legal', subtitle: 'Policies & terms', screen: Screen.clinicianLegal },
  ];

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const goPatients = (attentionOnly: boolean) =>
    navigation.navigate(Screen.clinicianTabs, { screen: Screen.patients, params: { attentionOnly } });
  const avgScore = patients.length ? patients.reduce((n, p) => n + (p.wellnessScore || 0), 0) / patients.length : 0;
  const ringR = 38;
  const ringC = 2 * Math.PI * ringR;
  const initialsMe = initials(user?.displayName ?? '');
  const TILES = [
    { icon: 'chatbubbles-outline', label: 'Inbox', color: Colors.physical, bg: '#FDEBF2', dot: unread > 0, onPress: () => navigation.navigate(Screen.clinicianInbox) },
    { icon: 'library-outline', label: 'Modules', color: '#1E9E5A', bg: '#E6F6EE', dot: false, onPress: () => navigation.navigate(Screen.clinicianModuleLibrary) },
    // Schedule = video assessments (Get assessed), still admin-only until the care pathway is public.
    showSchedule
      ? { icon: 'calendar-outline', label: 'Schedule', color: '#3478F6', bg: '#E8F0FE', dot: false, onPress: () => navigation.navigate(Screen.clinicianSchedule) }
      : { icon: 'document-text-outline', label: 'Templates', color: '#3478F6', bg: '#E8F0FE', dot: false, onPress: () => navigation.navigate(Screen.messageTemplates) },
    { icon: 'notifications-outline', label: 'Nudges', color: '#D9822B', bg: '#FFF3E3', dot: false, onPress: () => navigation.navigate(Screen.betweenVisits) },
  ];
  const MORE_TOOLS = PRACTICE_TOOLS.filter((t) => t.screen !== Screen.clinicianSchedule && t.screen !== Screen.betweenVisits);

  if (loading) {
    return (
      <AppScreen mesh={false} backgroundColor={ClinicianTheme.canvas} style={styles.loading}>
        <DnaLoader size="large" color={ClinicianTheme.accent} />
      </AppScreen>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.sm }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ClinicianTheme.accent} />}
      >
        {/* Greeting */}
        <View style={styles.topRow}>
          <View style={styles.me}><Text style={styles.meText}>{initialsMe}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.date}>{today}</Text>
            <Text style={styles.greeting} numberOfLines={1}>{timeGreeting}, {greetingName}</Text>
          </View>
          <AnimatedPressable onPress={() => navigation.navigate(Screen.clinicianInbox)} style={styles.roundBtn} accessibilityRole="button"
            accessibilityLabel={unread > 0 ? `Inbox, ${unread} unread` : 'Inbox'}>
            <Ionicons name="mail-outline" size={20} color={Colors.text} />
            {unread > 0 ? <View style={styles.roundDot} /> : null}
          </AnimatedPressable>
        </View>

        {/* Invite code, right at the top */}
        {inviteCode ? (
          <View style={styles.codeCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.codeLabel}>YOUR INVITE CODE</Text>
              <Text style={styles.code} selectable numberOfLines={1} adjustsFontSizeToFit>{formatInviteCode(inviteCode)}</Text>
              <Text style={styles.codeHint}>Patients enter this in My Care to join you</Text>
            </View>
            <AnimatedPressable style={styles.codeShare} onPress={shareInviteCode} accessibilityRole="button" accessibilityLabel="Share invite code">
              <Ionicons name="share-outline" size={16} color={INK} />
              <Text style={styles.codeShareText}>Share</Text>
            </AnimatedPressable>
          </View>
        ) : null}

        {/* Overview: average score ring + counts */}
        <View style={styles.overview}>
          <Svg width={96} height={96} viewBox="0 0 96 96" accessibilityLabel={`Average patient score ${avgScore.toFixed(1)} out of 10`}>
            <Circle cx={48} cy={48} r={ringR} stroke="#EEE8F3" strokeWidth={10} fill="none" />
            <Circle cx={48} cy={48} r={ringR} stroke={ClinicianTheme.accent} strokeWidth={10} fill="none" strokeLinecap="round"
              strokeDasharray={`${(Math.min(10, avgScore) / 10) * ringC} ${ringC}`} transform="rotate(-90 48 48)" />
          </Svg>
          <View style={styles.ringCenter} pointerEvents="none">
            <Text style={styles.ringValue}>{patients.length ? avgScore.toFixed(1) : '–'}</Text>
          </View>
          <View style={{ flex: 1, gap: 10 }}>
            <Text style={styles.overviewLabel}>Average patient score</Text>
            <View style={styles.countsRow}>
              <AnimatedPressable onPress={() => goPatients(false)} accessibilityRole="button" accessibilityLabel={`${patients.length} patients`}>
                <Text style={styles.countValue}>{patients.length}</Text>
                <Text style={styles.countLabel}>Patients</Text>
              </AnimatedPressable>
              <AnimatedPressable onPress={() => goPatients(true)} accessibilityRole="button" accessibilityLabel={`${attentionPatients.length} need attention`}>
                <Text style={[styles.countValue, attentionPatients.length > 0 && { color: '#C2185B' }]}>{attentionPatients.length}</Text>
                <Text style={styles.countLabel}>Attention</Text>
              </AnimatedPressable>
              <View>
                <Text style={styles.countValue}>{activePlans}</Text>
                <Text style={styles.countLabel}>Plans</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Main actions */}
        <View style={styles.mainActions}>
          <AnimatedPressable style={[styles.bigBtn, styles.bigBtnPrimary]} onPress={openNewCarePlan} accessibilityRole="button">
            <Ionicons name="document-text-outline" size={18} color={Colors.white} />
            <Text style={styles.bigBtnPrimaryText}>New care plan</Text>
          </AnimatedPressable>
          <AnimatedPressable style={[styles.bigBtn, styles.bigBtnOutline]} onPress={() => navigation.navigate(Screen.addPatient)} accessibilityRole="button">
            <Ionicons name="person-add-outline" size={18} color={Colors.text} />
            <Text style={styles.bigBtnOutlineText}>Add patient</Text>
          </AnimatedPressable>
        </View>

        {/* Quick tiles */}
        <View style={styles.tilesRow}>
          {TILES.map((t) => (
            <AnimatedPressable key={t.label} style={styles.tile} onPress={t.onPress} accessibilityRole="button" accessibilityLabel={t.label}>
              <View style={[styles.tileIcon, { backgroundColor: t.bg }]}>
                <Ionicons name={t.icon as any} size={20} color={t.color} />
                {t.dot ? <View style={styles.tileDot} /> : null}
              </View>
              <Text style={styles.tileLabel}>{t.label}</Text>
            </AnimatedPressable>
          ))}
        </View>

        {/* Patients */}
        <Section
          title={patients.length ? 'Your patients' : 'Get started'}
          action={patients.length ? (
            <AnimatedPressable onPress={() => goPatients(false)} hitSlop={8}>
              <Text style={styles.seeAll}>See all</Text>
            </AnimatedPressable>
          ) : null}
        >
          {patients.length === 0 ? (
            <CareValueCard variant="clinician" />
          ) : (
            <View style={styles.card}>
              {[...attentionPatients, ...patients.filter((p) => !p.needsAttention)].slice(0, 6).map((p, i, arr) => (
                <PatientRow key={p.uid} patient={p} trend={trends[p.uid]} last={i === arr.length - 1}
                  onPress={() => navigation.navigate(Screen.patientDetail, { patient: p })} />
              ))}
            </View>
          )}
        </Section>

        <Section title="Practice tools">
          <View style={styles.toolsGrid}>
            {/* Two tiles per row, always side by side. */}
            {Array.from({ length: Math.ceil(MORE_TOOLS.length / 2) }, (_, r) => MORE_TOOLS.slice(r * 2, r * 2 + 2)).map((row) => (
              <View key={row[0].title} style={styles.toolsRow}>
                {row.map((t) => (
                  <View key={t.title} style={styles.toolCell}>
                    <AnimatedPressable style={styles.tool} onPress={() => navigation.navigate(t.screen)} accessibilityRole="button">
                      <View style={styles.toolIcon}><Ionicons name={t.icon} size={18} color={ClinicianTheme.accent} /></View>
                      <Text style={styles.toolTitle} numberOfLines={1}>{t.title}</Text>
                      <Text style={styles.toolSub} numberOfLines={1}>{t.subtitle}</Text>
                    </AnimatedPressable>
                  </View>
                ))}
                {row.length === 1 ? <View style={styles.toolCell} /> : null}
              </View>
            ))}
          </View>
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F7FA' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { paddingHorizontal: Spacing.base, paddingBottom: ClinicianLayout.tabBarBottomInset + Spacing.xl, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 2 },
  me: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EFE4F5', alignItems: 'center', justifyContent: 'center' },
  meText: { color: ClinicianTheme.accentDark, fontWeight: '800', fontSize: Typography.size.base },
  date: { fontSize: Typography.size.sm, color: Colors.textSecondary },
  greeting: { fontSize: Typography.size.lg, fontWeight: '800', color: Colors.text },
  roundBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  roundDot: { position: 'absolute', top: 9, right: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: Colors.physical, borderWidth: 2, borderColor: Colors.white },
  codeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: INK, borderRadius: 22, paddingVertical: 16, paddingHorizontal: 18 },
  codeLabel: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1, color: 'rgba(255,255,255,0.65)' },
  code: { fontSize: Typography.size['2xl'], fontWeight: '800', color: Colors.white, letterSpacing: 4, marginTop: 2 },
  codeHint: { fontSize: Typography.size.xs, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  codeShare: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.white, borderRadius: 999, paddingHorizontal: 16, height: 40 },
  codeShareText: { color: INK, fontSize: Typography.size.sm, fontWeight: '800' },
  overview: { flexDirection: 'row', alignItems: 'center', gap: 18, backgroundColor: Colors.white, borderRadius: 24, padding: 18, borderWidth: 1, borderColor: '#ECEEF2' },
  ringCenter: { position: 'absolute', left: 18, top: 18, width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  ringValue: { fontSize: Typography.size.xl, fontWeight: '800', color: Colors.text },
  overviewLabel: { fontSize: Typography.size.sm, color: Colors.textSecondary },
  countsRow: { flexDirection: 'row', gap: 18 },
  countValue: { fontSize: Typography.size.xl, fontWeight: '800', color: Colors.text },
  countLabel: { fontSize: Typography.size.xs, color: Colors.textSecondary, fontWeight: '600' },
  mainActions: { flexDirection: 'row', gap: 8 },
  bigBtn: { flex: 1, height: 50, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  bigBtnPrimary: { backgroundColor: ClinicianTheme.accent },
  bigBtnPrimaryText: { color: Colors.white, fontSize: Typography.size.base, fontWeight: '700' },
  bigBtnOutline: { backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.border },
  bigBtnOutlineText: { color: Colors.text, fontSize: Typography.size.base, fontWeight: '700' },
  tilesRow: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, height: 82, borderRadius: 18, backgroundColor: Colors.white, borderWidth: 1, borderColor: '#ECEEF2', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tileIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  tileDot: { position: 'absolute', top: 5, right: 5, width: 9, height: 9, borderRadius: 5, backgroundColor: Colors.physical, borderWidth: 2, borderColor: Colors.white },
  tileLabel: { fontSize: Typography.size.xs, fontWeight: '700', color: Colors.text },
  section: { marginTop: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.sm },
  sectionTitle: { fontSize: Typography.size.lg, fontWeight: '800', color: Colors.text, letterSpacing: -0.3 },
  seeAll: { fontSize: Typography.size.sm, fontWeight: '700', color: ClinicianTheme.accent },
  card: { backgroundColor: Colors.white, borderRadius: 22, paddingHorizontal: Spacing.base, paddingVertical: Spacing.xs, borderWidth: 1, borderColor: '#ECEEF2' },
  patientRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md },
  patientDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#F1E8F6', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: Typography.size.sm, fontWeight: '800', color: ClinicianTheme.accentDark },
  avatarDot: { position: 'absolute', top: 0, right: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.error, borderWidth: 2, borderColor: Colors.white },
  patientName: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  patientMeta: { fontSize: Typography.size.xs, color: Colors.textSecondary },
  scoreTrack: { height: 4, borderRadius: 2, backgroundColor: '#EEF0F4', marginTop: 4, overflow: 'hidden' },
  scoreFill: { height: 4, borderRadius: 2 },
  delta: { fontSize: 11, fontWeight: '800' },
  scorePill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  scorePillText: { fontSize: Typography.size.sm, fontWeight: '800' },
  toolsGrid: { gap: Spacing.sm },
  toolsRow: { flexDirection: 'row', gap: Spacing.sm },
  toolCell: { flex: 1 },
  tool: { backgroundColor: Colors.white, borderRadius: 18, padding: Spacing.md, gap: 4, borderWidth: 1, borderColor: '#ECEEF2' },
  toolIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: ClinicianTheme.accentSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  toolTitle: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text },
  toolSub: { fontSize: Typography.size.xs, color: Colors.textSecondary },
});
