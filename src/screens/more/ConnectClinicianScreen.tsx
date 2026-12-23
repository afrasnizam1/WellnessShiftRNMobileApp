import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Colors, Typography, Spacing, Radius, Shadow, tabBarScrollPadding } from '../../theme';
import { ScreenHeader } from '../../components/ui';
import { useAppStore } from '../../store';
import { clinicianService, normalizeInviteCode, formatClinicianConnectedMessage } from '../../services/clinicianService';
import { carePlanService } from '../../services/firebase';
import { gamificationService } from '../../services/gamificationService';
import type { ConnectionRequest } from '../../types';
import { Screen } from '../../navigation/screenNames';
import AppScreen from '../../components/common/AppScreen';
import CareValueCard from '../../components/care/CareValueCard';
import DnaLoader from '../../components/ui/DnaLoader';

/** Focused connect flow — opened from My Care hub */
export default function ConnectClinicianScreen() {
  const navigation = useNavigation<any>();
  const { user, setUser, setCarePlan } = useAppStore();
  const [connectCode, setConnectCode] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<ConnectionRequest[]>([]);
  const [responding, setResponding] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return clinicianService.watchPendingRequestsForPatient(user.uid, setPendingRequests);
  }, [user?.uid]);

  const handleApprove = async (request: ConnectionRequest) => {
    if (!user) return;
    setResponding(request.id);
    try {
      const clinicianId = await clinicianService.approveConnectionRequest(user.uid, request.id);
      setUser({ ...user, clinicianId });
      const plans = await carePlanService.getCarePlans(user.uid);
      if (plans.length > 0) setCarePlan(plans[0]);
      const info = await clinicianService.getPatientClinicianInfo(user.uid).catch(() => null);
      Alert.alert(
        'Connected!',
        formatClinicianConnectedMessage(info ?? { clinicianName: request.clinicianName }),
      );
      gamificationService.evaluateAchievements(user.uid).catch(() => {});
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Could not approve request.');
    } finally {
      setResponding(null);
    }
  };

  const handleConnect = async () => {
    const code = normalizeInviteCode(connectCode);
    if (code.length < 4 || !user) return;
    setConnecting(true);
    try {
      const clinicianId = await clinicianService.connectWithCode(user.uid, code);
      setUser({ ...user, clinicianId });
      const plans = await carePlanService.getCarePlans(user.uid).catch(() => []);
      if (plans.length > 0) setCarePlan(plans[0]);
      const info = await clinicianService.getPatientClinicianInfo(user.uid).catch(() => null);
      Alert.alert('Connected!', formatClinicianConnectedMessage(info ?? {}));
      navigation.goBack();
    } catch (err: any) {
      const message = String(err?.message ?? err ?? '');
      if (message.includes('permission-denied')) {
        Alert.alert(
          'Could not connect',
          'Your account could not be linked right now. Please try again in a moment, or ask your clinician to send a connection request instead.',
        );
      } else if (/invalid invite code/i.test(message)) {
        Alert.alert(
          'Code not found',
          'Check the six-character code from your clinician. Spaces do not matter. If it still fails, ask them to share it again from their dashboard.',
        );
      } else {
        Alert.alert('Could not connect', message || 'Something went wrong. Try again.');
      }
    } finally {
      setConnecting(false);
    }
  };

  return (
    <AppScreen style={styles.safe}>
      <ScreenHeader title="Connect Clinician" onBack={() => navigation.goBack()} />
      {/* Android 15+ draws edge-to-edge and no longer resizes for the keyboard: lift the form ourselves. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        contentContainerStyle={styles.content}
        // Keep the code box and Connect button above the keyboard.
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View style={styles.connectCard}>
          <Text style={styles.connectTitle}>Enter invite code</Text>
          <Text style={styles.connectSub}>
            Your doctor, clinician, neurosurgeon, physiotherapist, or physical therapist creates this code in their app. Enter it when they give it to you.
          </Text>
          <TextInput
            style={styles.codeInput}
            placeholder="e.g. ABC123"
            placeholderTextColor={Colors.textTertiary}
            value={connectCode}
            onChangeText={(text) => setConnectCode(normalizeInviteCode(text))}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            returnKeyType="go"
            onSubmitEditing={handleConnect}
          />
          <TouchableOpacity accessibilityRole="button"
            style={[styles.connectBtn, connecting && { opacity: 0.6 }]}
            onPress={handleConnect}
            disabled={connecting}
          >
            {connecting ? <DnaLoader color={Colors.white} /> : <Text style={styles.connectBtnText}>Connect</Text>}
          </TouchableOpacity>
        </View>
        <CareValueCard
          variant="patient"
          onWhatTheySee={() => navigation.navigate(Screen.clinicianSharing)}
        />

        {pendingRequests.map((req) => (
          <View key={req.id} style={styles.requestCard}>
            <Text style={styles.requestTitle}>Connection request</Text>
            <Text style={styles.requestName}>{req.clinicianName}</Text>
            <View style={styles.requestActions}>
              <TouchableOpacity accessibilityRole="button" style={styles.declineBtn} onPress={() => clinicianService.declineConnectionRequest(user!.uid, req.id)}>
                <Text style={styles.declineText}>Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={styles.approveBtn} onPress={() => handleApprove(req)} disabled={responding === req.id}>
                {responding === req.id ? <DnaLoader color={Colors.white} size="small" /> : <Text style={styles.approveText}>Approve</Text>}
              </TouchableOpacity>
            </View>
          </View>
        ))}

      </ScrollView>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, gap: Spacing.md, paddingBottom: tabBarScrollPadding },
  eligibilityCard: {
    backgroundColor: 'rgba(245, 99, 137, 0.08)',
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(245, 99, 137, 0.25)',
  },
  eligibilityTitle: {
    fontSize: Typography.size.xs,
    fontWeight: '700',
    color: Colors.brandDark,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  eligibilityBody: {
    fontSize: Typography.size.sm,
    color: Colors.text,
    lineHeight: 20,
    fontWeight: '600',
  },
  eligibilityNote: {
    fontSize: Typography.size.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  requestCard: {
    backgroundColor: Colors.white, borderRadius: Radius.xl, padding: Spacing.base,
    gap: Spacing.sm, ...Shadow.md, borderLeftWidth: 4, borderLeftColor: Colors.primary,
  },
  requestTitle: { fontSize: Typography.size.xs, color: Colors.textSecondary, fontWeight: '700', textTransform: 'uppercase' },
  requestName: { fontSize: Typography.size.lg, fontWeight: '700', color: Colors.text },
  requestActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  declineBtn: { flex: 1, borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.md, paddingVertical: Spacing.md, alignItems: 'center' },
  declineText: { color: Colors.textSecondary, fontWeight: '600' },
  approveBtn: { flex: 1, backgroundColor: Colors.accent, borderRadius: Radius.md, paddingVertical: Spacing.md, alignItems: 'center' },
  approveText: { color: Colors.white, fontWeight: '700' },
  connectCard: { backgroundColor: Colors.white, borderRadius: Radius.xl, padding: Spacing.xl, gap: Spacing.md, ...Shadow.md },
  connectTitle: { fontSize: Typography.size.lg, fontWeight: '700', color: Colors.text },
  connectSub: { fontSize: Typography.size.sm, color: Colors.textSecondary },
  codeInput: {
    borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.md,
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    fontSize: Typography.size.xl, fontWeight: '700', letterSpacing: 4, textAlign: 'center',
  },
  connectBtn: { backgroundColor: Colors.primary, borderRadius: Radius.lg, paddingVertical: Spacing.md, alignItems: 'center' },
  connectBtnText: { color: Colors.white, fontWeight: '700' },
});
