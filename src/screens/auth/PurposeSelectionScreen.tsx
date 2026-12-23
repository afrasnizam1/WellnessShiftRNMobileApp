import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Pressable } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';
import type { IoniconName } from '../../theme/icons';
import { AnimatedPressable, BrandButton, IconBadge } from '../../components/ui';
import AppScreen from '../../components/common/AppScreen';
import { useAppStore } from '../../store';
import { userService, wellnessService } from '../../services/firebase';
import { onboardingStorage } from '../../services/onboardingStorage';
import {
  pendingCanShowResults,
  pendingOnboardingStorage,
} from '../../services/pendingOnboardingStorage';
import { refreshPreAuthRouteFromPending, resetOnboardingStack } from '../../services/onboardingNavigation';
import { resolvePostAuthOnboardingRoute } from '../../services/onboardingRoutes';
import { Screen } from '../../navigation/screenNames';
import {
  APP_PURPOSE_OPTIONS,
  resolveLeadPurpose,
  type AppPurpose,
} from '../../types/onboardingPrefs';
import { analyticsHelper } from '../../services/analyticsHelper';

const PURPOSE_COLORS: Record<AppPurpose, string> = {
  wellness_score: Colors.purple,
  learn: Colors.nutrition,
  fitness: Colors.fitness,
  clinician: Colors.brand,
  all: Colors.primary,
};

export default function PurposeSelectionScreen() {
  const navigation = useNavigation<any>();
  const { user, setUser, hasSeenIntro } = useAppStore();
  // Always start blank — do not restore prior guest/pending picks for new users.
  const [selected, setSelected] = useState<Set<AppPurpose>>(new Set());
  const [saving, setSaving] = useState(false);

  const togglePurpose = (id: AppPurpose) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (id === 'all') {
        if (next.has('all')) next.clear();
        else {
          next.clear();
          next.add('all');
        }
        return next;
      }
      next.delete('all');
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleContinue = async () => {
    if (selected.size === 0 || saving) return;
    const purposes = APP_PURPOSE_OPTIONS.filter((o) => selected.has(o.id)).map((o) => o.id);
    const primary = resolveLeadPurpose(purposes);
    if (!primary) return;

    setSaving(true);
    try {
      analyticsHelper.trackPurposeSelected(purposes);
      analyticsHelper.trackOnboardingStep('purpose_selection');
      if (user) {
        await userService.updateProfile(user.uid, {
          appPurpose: primary,
          appPurposes: purposes,
        });
        await onboardingStorage.setAppPurpose(user.uid, primary);
        await onboardingStorage.setAppPurposes(user.uid, purposes);
        const updated = { ...user, appPurpose: primary, appPurposes: purposes };
        setUser(updated);

        const score = await wellnessService.getLatestScore(user.uid);
        const resultsSeen = await onboardingStorage.hasCompletedWellnessResults(user.uid);
        const pending = await pendingOnboardingStorage.get();
        const route = await resolvePostAuthOnboardingRoute(updated, {
          hasScore: !!score,
          resultsSeen,
          awaitingResults: pendingCanShowResults(pending),
        });

        if (route === 'complete') {
          await onboardingStorage.markMainOnboardingSupplementsComplete(user.uid);
          await onboardingStorage.setPendingInAppGuide(user.uid, true);
          await userService.updateProfile(user.uid, { onboardingComplete: true });
          setUser({ ...updated, onboardingComplete: true });
          return;
        }
        if (route === Screen.wellnessQuiz) {
          // 10-question onboarding quiz — clear any legacy mini / stale quiz flags.
          await pendingOnboardingStorage.saveAssessmentPath('full');
        }
        if (route !== Screen.purposeSelection) {
          navigation.replace(route);
          return;
        }
      } else {
        await pendingOnboardingStorage.savePurpose(primary, purposes);
        // 10-question quiz by default — skip the old goals → habits → assessment-path chain.
        await pendingOnboardingStorage.saveAssessmentPath('full');
        await refreshPreAuthRouteFromPending(hasSeenIntro);
        resetOnboardingStack(navigation, Screen.wellnessQuiz);
      }
    } catch (error) {
      console.warn('[PurposeSelection] continue failed:', error);
      Alert.alert('Could not continue', 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const selectionCount = selected.size;

  return (
    <AppScreen style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>Start here</Text>
        <Text style={styles.title}>Why are you here?</Text>
        <Text style={styles.subtitle}>
          Pick all that apply. Workouts, nutrition, sleep, and mood all feed one wellness score.
        </Text>
        {user ? (
          <Text style={styles.clinicianHint}>
            You can link a doctor or therapist later in My Care with their invite code.
          </Text>
        ) : (
          <AnimatedPressable
            onPress={() => navigation.navigate(Screen.clinicianCodeEntry)}
            style={styles.codeLink}
            accessibilityRole="button"
            accessibilityLabel="I have a code from my clinician"
            testID="purpose_have_code"
          >
            <Ionicons name="key-outline" size={16} color={Colors.brand} />
            <Text style={styles.codeLinkText}>Have a code from your clinician? Enter it here</Text>
          </AnimatedPressable>
        )}

        <View style={styles.list}>
          {APP_PURPOSE_OPTIONS.map((option) => {
            const isSelected = selected.has(option.id);
            const color = PURPOSE_COLORS[option.id];
            return (
              <Pressable
                key={option.id}
                onPress={() => togglePurpose(option.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={option.title}
                android_ripple={{ color: `${color}22` }}
                style={({ pressed }) => [
                  styles.card,
                  isSelected && {
                    borderColor: color,
                    backgroundColor: Colors.surface,
                  },
                  pressed && styles.cardPressed,
                ]}
              >
                <IconBadge
                  name={option.icon as IoniconName}
                  color={color}
                  size="md"
                  variant={isSelected ? 'solid' : 'soft'}
                />
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle}>{option.title}</Text>
                  <Text style={styles.cardSub}>{option.subtitle}</Text>
                </View>
                {isSelected ? (
                  <View style={[styles.check, { backgroundColor: color }]}>
                    <Ionicons name="checkmark" size={14} color={Colors.white} />
                  </View>
                ) : (
                  <View style={styles.checkEmpty} />
                )}
              </Pressable>
            );
          })}
        </View>

      </ScrollView>

      <View style={styles.footer}>
        <BrandButton
          label="Next"
          onPress={handleContinue}
          disabled={selectionCount === 0}
          loading={saving}
          compact
        />
        {!user ? (
          <View style={styles.signInRow}>
            <AnimatedPressable
              onPress={() =>
                navigation.navigate(Screen.authentication, {
                  screen: Screen.signIn,
                  params: { role: 'patient' },
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Sign in for wellness"
            >
              <Text style={styles.signInLink}>Sign in</Text>
            </AnimatedPressable>
            <Text style={styles.signInDot}>·</Text>
            <AnimatedPressable
              onPress={() =>
                navigation.navigate(Screen.authentication, {
                  screen: Screen.signIn,
                  params: { role: 'clinician' },
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Clinician sign in"
            >
              <Text style={styles.signInLink}>Clinician sign in</Text>
            </AnimatedPressable>
          </View>
        ) : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  content: {
    padding: Spacing.base,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  eyebrow: {
    fontSize: Typography.size.xs,
    fontWeight: '700',
    color: Colors.brand,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  title: {
    fontSize: Typography.size['2xl'],
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: Typography.size.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: Spacing.sm,
  },
  codeLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: Colors.brandSubtle,
  },
  codeLinkText: { color: Colors.brand, fontSize: Typography.size.sm, fontWeight: '700' },
  clinicianHint: {
    fontSize: Typography.size.xs,
    color: Colors.textTertiary,
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: Spacing.md,
  },
  list: { gap: Spacing.sm, marginTop: Spacing.xs },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
    borderRadius: Radius.xl,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  cardPressed: {
    opacity: 0.92,
  },
  cardText: { flex: 1, gap: 4, backgroundColor: 'transparent' },
  cardTitle: {
    fontSize: Typography.size.md,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: -0.2,
  },
  cardSub: {
    fontSize: Typography.size.sm,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkEmpty: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: 'transparent',
  },
  footer: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: Spacing.xs,
    backgroundColor: Colors.background,
  },
  signInRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 2,
  },
  signInDot: {
    fontSize: Typography.size.sm,
    color: Colors.textTertiary,
    fontWeight: '600',
  },
  signInLink: {
    fontSize: Typography.size.sm,
    color: Colors.primary,
    textAlign: 'center',
    fontWeight: '700',
    paddingVertical: 2,
  },
});
