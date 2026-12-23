// src/screens/auth/ClinicianCodeEntryScreen.tsx
//
// "Have a code from your clinician?" for people who don't have an account yet.
// Invite codes can only be looked up once signed in, so we keep the code with the
// rest of the guest onboarding and link the clinician right after sign-up
// (applyPendingOnboarding.ts). Linked patients get Premium free.
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, KeyboardAvoidingView, ScrollView, Alert,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import AppScreen from '../../components/common/AppScreen';
import { BrandButton, ScreenHeader } from '../../components/ui';
import { Colors, Radius, Spacing, Typography } from '../../theme';
import { useAppStore } from '../../store';
import { pendingOnboardingStorage } from '../../services/pendingOnboardingStorage';
import { refreshPreAuthRouteFromPending, resetOnboardingStack } from '../../services/onboardingNavigation';
import { normalizeInviteCode } from '../../services/clinicianService';
import { Screen } from '../../navigation/screenNames';
import { analyticsHelper } from '../../services/analyticsHelper';

const BENEFITS: { icon: string; text: string }[] = [
  { icon: 'clipboard-outline', text: 'Your care plan arrives in the app' },
  { icon: 'chatbubbles-outline', text: 'Message your clinician between visits' },
  { icon: 'sparkles-outline', text: 'Premium included free while you are linked' },
];

export default function ClinicianCodeEntryScreen() {
  const navigation = useNavigation<any>();
  const hasSeenIntro = useAppStore((s) => s.hasSeenIntro);
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);
  const clean = normalizeInviteCode(code);
  const valid = clean.length >= 4;

  const handleContinue = async () => {
    if (!valid || saving) return;
    setSaving(true);
    try {
      analyticsHelper.trackOnboardingStep('clinician_code_entered');
      await pendingOnboardingStorage.markWelcomeVideoComplete();
      await pendingOnboardingStorage.saveClinicianInviteCode(clean);
      await pendingOnboardingStorage.savePurpose('clinician', ['clinician']);
      await pendingOnboardingStorage.saveAssessmentPath('full');
      await refreshPreAuthRouteFromPending(hasSeenIntro);
      resetOnboardingStack(navigation, Screen.wellnessQuiz);
    } catch (error) {
      console.warn('[ClinicianCodeEntry] continue failed:', error);
      Alert.alert('Could not continue', 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen style={styles.safe} mesh={false} backgroundColor={Colors.background}>
      <ScreenHeader title="" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>From your clinician</Text>
          <Text style={styles.title}>Enter your invite code</Text>
          <Text style={styles.subtitle}>
            Your doctor, physio or therapist gives you a six-character code. Enter it here and
            we'll connect you as soon as your account is set up.
          </Text>

          <TextInput
            style={styles.codeInput}
            value={code}
            onChangeText={setCode}
            placeholder="ABC123"
            placeholderTextColor={Colors.textTertiary}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            returnKeyType="done"
            onSubmitEditing={handleContinue}
            accessibilityLabel="Clinician invite code"
            testID="clinician_code_input"
          />

          <View style={styles.benefits}>
            {BENEFITS.map((b) => (
              <View key={b.text} style={styles.benefitRow}>
                <Ionicons name={b.icon} size={18} color={Colors.primary} />
                <Text style={styles.benefitText}>{b.text}</Text>
              </View>
            ))}
          </View>

          <BrandButton
            label="Continue"
            onPress={handleContinue}
            loading={saving}
            disabled={!valid || saving}
          />
          <Text style={styles.note}>
            Next: a 2-minute wellness quiz, then create your account.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: Spacing.xl, gap: Spacing.md },
  eyebrow: {
    color: Colors.brand, fontSize: Typography.size.xs, fontWeight: '700',
    letterSpacing: 1.2, textTransform: 'uppercase',
  },
  title: { color: Colors.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.6 },
  subtitle: { color: Colors.textSecondary, fontSize: Typography.size.base, lineHeight: 22 },
  codeInput: {
    marginTop: Spacing.sm,
    borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    fontSize: Typography.size.xl, fontWeight: '700', letterSpacing: 4, textAlign: 'center',
    color: Colors.text,
  },
  benefits: { gap: Spacing.sm, marginVertical: Spacing.sm },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  benefitText: { color: Colors.text, fontSize: Typography.size.sm, flex: 1 },
  note: { color: Colors.textTertiary, fontSize: Typography.size.xs, textAlign: 'center' },
});
