// src/screens/auth/SignInScreen.tsx
import React, { useRef, useState } from 'react';
import { Screen } from '../../navigation/screenNames';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, Platform, KeyboardAvoidingView } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { Colors, Typography, Spacing, Radius, Shadow } from '../../theme';
import { AppTextField, BrandButton } from '../../components/ui';
import AuthLandingScreen from '../../components/auth/AuthLandingScreen';
import AuthFormHeader from '../../components/auth/AuthFormHeader';
import { firebaseAuth, userService } from '../../services/firebase';
import { ensureAuthReadyForUid } from '../../services/firebaseReady';
import { signInWithApple, signInWithGoogle, resolveCurrentUserProfile } from '../../services/socialAuth';
import { contentsquareService } from '../../services/contentsquareService';
import { firebaseAnalytics } from '../../services/firebaseAnalytics';
import { useAppStore } from '../../store';
import { SensitiveCSQMask } from '../../components/common/SensitiveCSQMask';
import {
  enterDemoSession,
  enterDemoQuestionnaireSession,
  enterDemoClinicianSession,
  canSkipToApp,
} from '../../services/demoSession';
import { isGoogleSignInConfigured } from '../../config/appConfig';
import {
  authErrorMessage,
  accountTypeMismatchMessage,
  authErrorCode,
} from '../../utils/authErrorMessage';
import type { UserProfile } from '../../types';
import { logger } from '../../utils/logger';
import DnaLoader from '../../components/ui/DnaLoader';

const PROFILE_FETCH_RETRY_MS = 250;
const PROFILE_FETCH_RETRY_ATTEMPTS = 5;

type SignInRoute = RouteProp<
  { [Screen.signIn]: { role?: 'patient' | 'clinician' } | undefined },
  typeof Screen.signIn
>;

async function loadProfileWithRetry(uid: string): Promise<UserProfile | null> {
  let profile = await userService.getProfile(uid);
  for (let attempt = 0; !profile && attempt < PROFILE_FETCH_RETRY_ATTEMPTS; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, PROFILE_FETCH_RETRY_MS));
    profile = await userService.getProfile(uid);
  }
  return profile;
}

export default function SignInScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<SignInRoute>();
  const initialRole = route.params?.role === 'clinician' ? 'clinician' : 'patient';
  const {
    setUser,
    setWellnessScore,
    setAuthLoading,
    setSubscriptionTier,
    setHasSeenIntro,
    setClinicianProfileReady,
  } = useAppStore();

  // Clinicians arriving from Welcome / Purpose skip straight to email form.
  const [mode, setMode] = useState<'landing' | 'email'>(
    route.params?.role ? 'email' : 'landing',
  );
  const [role, setRole] = useState<'patient' | 'clinician'>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'apple' | 'google' | null>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const passwordRef = useRef<TextInput>(null);

  const revealPassword = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 400);
  };

  const clearFormError = () => {
    if (formError) setFormError(null);
  };

  const validate = () => {
    const e: typeof errors = {};
    if (!email.trim()) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Please enter a valid email address';
    if (!password) e.password = 'Password is required';
    else if (password.length < 6) e.password = 'Password must be at least 6 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSignIn = async () => {
    if (!validate()) return;
    setFormError(null);
    setLoading(true);
    try {
      const cred = await firebaseAuth.signInWithEmail(email.trim(), password);

      // Auth already succeeded — do not surface token warm-up / network races as
      // a hard sign-in failure (common on Android after signInWithEmailAndPassword).
      await ensureAuthReadyForUid(cred.user.uid).catch((warmErr) => {
        if (__DEV__) {
          logger.warn(
            '[SignIn] auth warm-up failed (continuing):',
            authErrorCode(warmErr) || warmErr,
          );
        }
      });

      const profile = await loadProfileWithRetry(cred.user.uid);

      if (!profile) {
        // Keep the Firebase session so RootNavigator ensureProfile can recover;
        // only clear it when we know the account type is wrong.
        setFormError(
          "Signed in, but couldn't load your profile yet. Wait a moment and try again, check Account Type if this keeps happening.",
        );
        return;
      }

      if (profile.role !== role) {
        await firebaseAuth.signOut().catch(() => {});
        setFormError(accountTypeMismatchMessage(role, profile.role));
        return;
      }

      // Force clinician gate to re-resolve so a stale ready flag cannot skip the portal.
      // Gate/profile work runs in RootNavigator — never let it fail this catch path.
      if (profile.role === 'clinician') {
        setClinicianProfileReady(false);
      }
      setUser(profile);
      firebaseAnalytics.logLogin('email').catch(() => {});
      contentsquareService.onAuthSuccess(profile).catch((csqErr) => {
        console.warn('[SignIn] Contentsquare onAuthSuccess failed:', csqErr);
      });
    } catch (err: unknown) {
      if (__DEV__) {
        logger.warn('[SignIn] failed:', authErrorCode(err) || err);
      }
      setFormError(authErrorMessage(err, 'Sign in failed. Please try again.', 'signin'));
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setSocialLoading('apple');
    try {
      await signInWithApple();
      const profile = await resolveCurrentUserProfile();
      if (profile) {
        firebaseAnalytics.logLogin('apple').catch(() => {});
        await contentsquareService.onAuthSuccess(profile);
      }
    } catch (err: any) {
      if (err.code !== '1001') Alert.alert('Apple Sign In Failed', 'Please try again.');
    } finally {
      setSocialLoading(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setSocialLoading('google');
    try {
      await signInWithGoogle();
      const profile = await resolveCurrentUserProfile();
      if (profile) {
        firebaseAnalytics.logLogin('google').catch(() => {});
        await contentsquareService.onAuthSuccess(profile);
      }
    } catch (err: any) {
      if (err.code !== 'SIGN_IN_CANCELLED') Alert.alert('Google Sign In Failed', 'Please try again.');
    } finally {
      setSocialLoading(null);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      Alert.alert('Reset Password', 'Enter your email address first, then tap Forgot Password.');
      return;
    }
    try {
      await firebaseAuth.sendPasswordResetEmail(email.trim());
      Alert.alert('Email sent', `Password reset link sent to ${email.trim()}`);
    } catch {
      Alert.alert('Error', 'Could not send reset email. Check the address and try again.');
    }
  };

  const demoSetters = {
    setUser,
    setWellnessScore,
    setAuthLoading,
    setSubscriptionTier,
    setHasSeenIntro,
    setClinicianProfileReady,
  };

  const devSkipActions = canSkipToApp()
    ? [
        {
          label: 'Skip to Questionnaire',
          onPress: () => enterDemoQuestionnaireSession(demoSetters),
        },
        {
          label: 'Skip to Patient App',
          onPress: () => enterDemoSession(demoSetters),
        },
        {
          label: 'Skip to Clinician Portal',
          onPress: () => enterDemoClinicianSession(demoSetters),
        },
      ]
    : undefined;

  const leaveAuth = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    const parent = navigation.getParent();
    if (parent?.canGoBack()) {
      parent.goBack();
      return;
    }
    navigation.getParent()?.navigate(Screen.introVideo);
  };

  const signInHeroSlides = [
    { icon: 'body' as const, title: 'Wellness', subtitle: 'Your journey to better health starts here' },
    { icon: 'heart' as const, title: 'Health', subtitle: 'Track and improve your wellbeing' },
    { icon: 'brain' as const, title: 'Mindfulness', subtitle: 'Find peace through guided practices' },
    { icon: 'bar-chart' as const, title: 'Progress', subtitle: 'See your improvements over time' },
  ];

  const googleConfigured =
    isGoogleSignInConfigured();

  if (mode === 'landing') {
    return (
      <AuthLandingScreen
        primaryLabel="Continue with email"
        onPrimary={() => setMode('email')}
        onGoogle={googleConfigured ? handleGoogleSignIn : undefined}
        onApple={handleAppleSignIn}
        onBack={leaveAuth}
        devSkipActions={devSkipActions}
        switchPrompt="Don't have an account?"
        switchAction="Sign Up"
        onSwitch={() => navigation.navigate(Screen.createAccount)}
        googleLabel={googleConfigured ? 'Continue with Google' : undefined}
        appleLabel="Continue with Apple"
        socialLoading={socialLoading}
        heroSlides={signInHeroSlides}
        secondaryPrompt={{
          prompt: 'Are you a clinician?',
          action: 'Clinician sign in',
          onPress: () => { setRole('clinician'); setMode('email'); },
        }}
      />
    );
  }

  const isClinician = role === 'clinician';

  return (
    <AuthFormHeader
      title={isClinician ? 'Clinician sign in' : 'Welcome back'}
      subtitle={
        isClinician
          ? 'Sign in to your clinician portal.'
          : 'Sign in to pick up where you left off.'
      }
      onBack={() => (route.params?.role ? leaveAuth() : setMode('landing'))}
      centered
      footer={
        <>
          <TouchableOpacity
            onPress={() => navigation.navigate(Screen.createAccount, { role })}
            style={styles.footerRow}
            accessibilityRole="button"
            accessibilityLabel={isClinician ? 'Create a clinician account' : 'Create account'}
          >
            <Text style={styles.footerPrompt}>New to Wellness Shift? </Text>
            <Text style={styles.footerLink}>{isClinician ? 'Create clinician account' : 'Create account'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { setRole(isClinician ? 'patient' : 'clinician'); clearFormError(); }}
            style={styles.footerRow}
            accessibilityRole="button"
          >
            <Text style={styles.footerPromptSmall}>{isClinician ? 'Not a clinician? ' : 'Are you a clinician? '}</Text>
            <Text style={styles.footerLinkSmall}>{isClinician ? 'Patient sign in' : 'Clinician sign in'}</Text>
          </TouchableOpacity>
        </>
      }
    >
      {/* Android 15+ draws edge-to-edge and no longer resizes for the keyboard: lift the form ourselves. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        ref={scrollRef}
        style={styles.formScrollView}
        contentContainerStyle={styles.formScroll}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        <SensitiveCSQMask>
          <View style={styles.segmented}>
            {(['patient', 'clinician'] as const).map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.segment, role === r && styles.segmentActive]}
                onPress={() => { setRole(r); clearFormError(); }}
                accessibilityRole="button"
                accessibilityState={{ selected: role === r }}
              >
                <Ionicons
                  name={r === 'patient' ? 'person-outline' : 'medkit-outline'}
                  size={15}
                  color={role === r ? Colors.text : Colors.textTertiary}
                />
                <Text style={[styles.segmentText, role === r && styles.segmentTextActive]}>
                  {r === 'patient' ? 'Patient' : 'Clinician'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.fieldGap}>
            <AppTextField
              label="Email"
              leftIcon="mail-outline"
              placeholder="you@example.com"
              placeholderTextColor={Colors.textTertiary}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              blurOnSubmit={false}
              onFocus={revealPassword}
              onSubmitEditing={() => passwordRef.current?.focus()}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setErrors((e) => ({ ...e, email: undefined }));
                clearFormError();
              }}
              error={errors.email}
            />
            <AppTextField
              fieldRef={passwordRef}
              label="Password"
              leftIcon="lock-closed-outline"
              placeholder="Your password"
              placeholderTextColor={Colors.textTertiary}
              secureToggle
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setErrors((e) => ({ ...e, password: undefined }));
                clearFormError();
              }}
              returnKeyType="done"
              onFocus={revealPassword}
              onSubmitEditing={handleSignIn}
              error={errors.password}
            />
          </View>

          <TouchableOpacity accessibilityRole="button" style={styles.forgotRow} onPress={handleForgotPassword} hitSlop={8}>
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>

          {formError ? (
            <View style={styles.errorBanner} accessibilityRole="alert" accessibilityLiveRegion="polite">
              <Ionicons name="alert-circle" size={20} color={Colors.error} />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}
        </SensitiveCSQMask>

        <BrandButton
          label={isClinician ? 'Sign in to portal' : 'Sign in'}
          onPress={handleSignIn}
          loading={loading}
          disabled={!!socialLoading}
          style={styles.submitWrap}
        />

        {Platform.OS === 'ios' || googleConfigured ? (
          <>
            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>or</Text>
              <View style={styles.orLine} />
            </View>
            <View style={styles.socialRow}>
              {Platform.OS === 'ios' ? (
                <TouchableOpacity
                  style={[styles.socialBtn, styles.socialApple]}
                  onPress={handleAppleSignIn}
                  disabled={!!socialLoading || loading}
                  accessibilityRole="button"
                  accessibilityLabel="Sign in with Apple"
                >
                  {socialLoading === 'apple' ? (
                    <DnaLoader color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="logo-apple" size={19} color="#FFFFFF" />
                      <Text style={[styles.socialText, { color: '#FFFFFF' }]}>Apple</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}
              {googleConfigured ? (
                <TouchableOpacity
                  style={[styles.socialBtn, styles.socialGoogle]}
                  onPress={handleGoogleSignIn}
                  disabled={!!socialLoading || loading}
                  accessibilityRole="button"
                  accessibilityLabel="Sign in with Google"
                >
                  {socialLoading === 'google' ? (
                    <DnaLoader color={Colors.text} />
                  ) : (
                    <>
                      <Ionicons name="logo-google" size={17} color="#4285F4" />
                      <Text style={styles.socialText}>Google</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}
            </View>
          </>
        ) : null}
      </ScrollView>
      </KeyboardAvoidingView>
    </AuthFormHeader>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Sizes to its content so the screen can centre it; scrolls if the screen is too small.
  formScrollView: { flexGrow: 0, flexShrink: 1 },
  formScroll: { paddingHorizontal: 24, paddingTop: 4, paddingBottom: 20 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: '#F4F5F8',
    borderRadius: 16,
    padding: 4,
    marginBottom: 20,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  segmentActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentText: { fontSize: 14.5, color: Colors.textTertiary, fontWeight: '600' },
  segmentTextActive: { color: Colors.text, fontWeight: '700' },
  fieldGap: { gap: 14 },
  forgotRow: { alignSelf: 'flex-end', marginTop: 10 },
  forgotText: { fontSize: 14, color: Colors.primary, fontWeight: '600' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.errorLight,
    borderRadius: 14,
    padding: 12,
    marginTop: 14,
  },
  errorBannerText: { flex: 1, fontSize: 14, color: Colors.error, fontWeight: '600', lineHeight: 20 },
  submitWrap: { marginTop: 20 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, marginBottom: 14 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: '#E3E5EA' },
  orText: { color: Colors.textTertiary, fontSize: 13 },
  socialRow: { flexDirection: 'row', gap: 10 },
  socialBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  socialApple: { backgroundColor: '#000000' },
  socialGoogle: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3E5EA' },
  socialText: { fontSize: 15, fontWeight: '600', color: Colors.text },
  footerRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
  footerPrompt: { fontSize: 15, color: Colors.textSecondary },
  footerLink: { fontSize: 15, color: Colors.primary, fontWeight: '700' },
  footerPromptSmall: { fontSize: 13.5, color: Colors.textSecondary },
  footerLinkSmall: { fontSize: 13.5, color: Colors.primary, fontWeight: '700' },
});
