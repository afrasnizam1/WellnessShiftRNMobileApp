// src/screens/auth/SignUpScreen.tsx
import React, { useEffect, useRef, useState } from 'react';
import { Screen } from '../../navigation/screenNames';
import { View, Text, StyleSheet, TouchableOpacity, KeyboardAvoidingView, ScrollView, Platform, Alert, Modal } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import { Colors, Typography, Spacing, Radius, Shadow, useSafeBottom } from '../../theme';
import { AppTextField, SegmentedControl, BrandButton } from '../../components/ui';
import AuthLandingScreen from '../../components/auth/AuthLandingScreen';
import { firebaseAuth, userService } from '../../services/firebase';
import { ensurePendingOnboardingApplied } from '../../services/applyPendingOnboarding';
import { signInWithApple, signInWithGoogle, resolveCurrentUserProfile } from '../../services/socialAuth';
import { contentsquareService } from '../../services/contentsquareService';
import { firebaseAnalytics } from '../../services/firebaseAnalytics';
import { useAppStore } from '../../store';
import type { UserGender, UserRole } from '../../types';
import { onboardingStorage } from '../../services/onboardingStorage';
import { SensitiveCSQMask } from '../../components/common/SensitiveCSQMask';
import { AppConsentModal, MedicalDisclaimerModal, LegalCheckboxRow } from '../../components/legal';
import { enterDemoSession, enterDemoQuestionnaireSession, enterDemoClinicianSession, canSkipToApp } from '../../services/demoSession';
import { authErrorMessage } from '../../utils/authErrorMessage';
import { appConfig, isGoogleSignInConfigured } from '../../config/appConfig';
import { logger } from '../../utils/logger';
import { pendingOnboardingStorage } from '../../services/pendingOnboardingStorage';
import {
  ageFromDateOfBirth,
  DOB_PLACEHOLDER,
  maskDateOfBirthInput,
  parseDateOfBirth,
  toDateOfBirthInputValue,
  toStoredDateOfBirth,
} from '../../utils/dateOfBirth';
import {
  type HeightUnit,
  type WeightUnit,
  formatHeightFromCm,
  formatWeightFromKg,
  parseHeightToCm,
  parseWeightToKg,
  validateHeightCm,
  validateWeightKg,
} from '../../utils/bodyMetricsUnits';
import DnaLoader from '../../components/ui/DnaLoader';

export default function SignUpScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const savePlan = route.params?.savePlan === true;
  const insets = useSafeAreaInsets();
  const initialRole: UserRole = route.params?.role === 'clinician' ? 'clinician' : 'patient';
  const skipToForm = savePlan || route.params?.role === 'clinician';
  const { setUser, setWellnessScore, setAuthLoading, setSubscriptionTier, setHasSeenIntro, setClinicianProfileReady } = useAppStore();

  const [mode, setMode] = useState<'landing' | 'form'>(skipToForm ? 'form' : 'landing');
  const [showRolePicker, setShowRolePicker] = useState(false);
  /** Set while the role picker is open for an Apple / Google sign-up. */
  const pendingSocialRef = useRef<'apple' | 'google' | null>(null);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [heightUnit, setHeightUnit] = useState<HeightUnit>('cm');
  const [heightCmDisplay, setHeightCmDisplay] = useState('');
  const [heightFtDisplay, setHeightFtDisplay] = useState('');
  const [heightInDisplay, setHeightInDisplay] = useState('');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [weightDisplay, setWeightDisplay] = useState('');
  const [gender, setGender] = useState<UserGender | null>(null);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [medicalAcknowledged, setMedicalAcknowledged] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [showMedicalModal, setShowMedicalModal] = useState(false);
  const pendingAfterLegalRef = useRef<(() => void) | null>(null);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'apple' | 'google' | null>(null);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    pendingOnboardingStorage.get().then((pending) => {
      if (pending.dateOfBirth) setDateOfBirth(toDateOfBirthInputValue(pending.dateOfBirth));
      if (pending.heightCm) {
        const formatted = formatHeightFromCm(pending.heightCm, heightUnit);
        setHeightCmDisplay(formatted.cm);
        setHeightFtDisplay(formatted.feet);
        setHeightInDisplay(formatted.inches);
      }
      if (pending.weightKg) setWeightDisplay(formatWeightFromKg(pending.weightKg, weightUnit));
    });
  }, []);

  const getCanonicalHeightCm = () =>
    parseHeightToCm({
      unit: heightUnit,
      cm: heightCmDisplay,
      feet: heightFtDisplay,
      inches: heightInDisplay,
    });

  const getCanonicalWeightKg = () => parseWeightToKg(weightDisplay, weightUnit);

  const switchHeightUnit = (nextUnit: HeightUnit) => {
    if (nextUnit === heightUnit) return;
    const cm = getCanonicalHeightCm();
    const formatted = formatHeightFromCm(cm, nextUnit);
    setHeightCmDisplay(formatted.cm);
    setHeightFtDisplay(formatted.feet);
    setHeightInDisplay(formatted.inches);
    setHeightUnit(nextUnit);
    setErrors((e) => ({ ...e, heightCm: undefined }));
  };

  const switchWeightUnit = (nextUnit: WeightUnit) => {
    if (nextUnit === weightUnit) return;
    const kg = getCanonicalWeightKg();
    setWeightDisplay(formatWeightFromKg(kg, nextUnit));
    setWeightUnit(nextUnit);
    setErrors((e) => ({ ...e, weightKg: undefined }));
  };

  const legalComplete = agreedToTerms && ageConfirmed && medicalAcknowledged;

  const runAfterLegalChecks = (action: () => void) => {
    if (legalComplete) {
      action();
      return;
    }
    pendingAfterLegalRef.current = action;
    if (!agreedToTerms) {
      setShowConsentModal(true);
      return;
    }
    if (!medicalAcknowledged) {
      setShowMedicalModal(true);
    }
  };

  const onConsentAccepted = () => {
    setAgreedToTerms(true);
    setShowConsentModal(false);
    setErrors((e) => ({ ...e, terms: undefined }));
    setShowMedicalModal(true);
  };

  const onMedicalAcknowledged = () => {
    setMedicalAcknowledged(true);
    setShowMedicalModal(false);
    const next = pendingAfterLegalRef.current;
    pendingAfterLegalRef.current = null;
    if (!next) return;
    if (!ageConfirmed) {
      Alert.alert(
        'Age confirmation',
        'You must be at least 16 years old to use Wellness Shift.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'I confirm I am 16+',
            onPress: () => {
              setAgeConfirmed(true);
              next();
            },
          },
        ],
      );
      return;
    }
    next();
  };

  const validateForm = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Name is required';
    if (!email.trim()) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Enter a valid email';
    if (!password) e.password = 'Password is required';
    else if (password.length < 8) e.password = 'Password must be at least 8 characters';
    if (password !== confirmPassword) e.confirmPassword = 'Passwords do not match';

    if (role === 'patient') {
      const dob = parseDateOfBirth(dateOfBirth);
      if (!dateOfBirth.trim()) e.dateOfBirth = 'Date of birth is required';
      else if (!dob) e.dateOfBirth = `Use ${DOB_PLACEHOLDER}`;
      else if (ageFromDateOfBirth(dob) < 16) e.dateOfBirth = 'You must be at least 16 years old';

      const height = getCanonicalHeightCm();
      const heightError = validateHeightCm(height, { unit: heightUnit });
      if (heightError) e.heightCm = heightError;

      const weight = getCanonicalWeightKg();
      const weightError = validateWeightKg(weight, { unit: weightUnit });
      if (weightError) e.weightKg = weightError;

      if (!gender) e.gender = 'Please select male or female';
    }

    if (!agreedToTerms) e.terms = 'Please accept the Terms of Service and Privacy Policy';
    if (!ageConfirmed) e.age = 'You must confirm you are at least 16 years old';
    if (!medicalAcknowledged) e.medical = 'Please acknowledge the medical disclaimer';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleCreateAccount = async () => {
    if (!validateForm()) {
      if (!agreedToTerms) setShowConsentModal(true);
      else if (!medicalAcknowledged) setShowMedicalModal(true);
      return;
    }
    setLoading(true);
    try {
      const cred = await firebaseAuth.signUpWithEmail(email.trim(), password);
      await cred.user.getIdToken();
      const height = getCanonicalHeightCm()!;
      const weight = getCanonicalWeightKg()!;
      await userService.createProfile(cred.user.uid, {
        displayName: name.trim(),
        email: email.trim(),
        role,
        consentAccepted: true,
        medicalDisclaimerAcknowledged: true,
        ageConfirmed: true,
        ...(role === 'patient'
          ? {
              dateOfBirth: toStoredDateOfBirth(parseDateOfBirth(dateOfBirth)!),
              heightCm: height,
              weightKg: weight,
              gender: gender!,
            }
          : {}),
      });
      if (role === 'patient' && gender) {
        await onboardingStorage.setUserGender(cred.user.uid, gender);
      }
      try {
        await firebaseAuth.sendEmailVerification();
        logger.log('Email verification sent after sign-up');
      } catch (verifyErr) {
        console.warn('Email verification send failed:', verifyErr);
        Alert.alert(
          'Verification email not sent',
          'Your account was created, but we could not send the confirmation email. On the next screen tap “Resend verification email”, and check Spam / Junk.',
        );
      }
      const profile = await ensurePendingOnboardingApplied(cred.user.uid);
      if (profile) {
        setUser(profile);
        firebaseAnalytics.logSignUp('email').catch(() => {});
        await contentsquareService.onAuthSuccess(profile);
      }
    } catch (err: unknown) {
      console.warn('Sign up failed:', err);
      Alert.alert('Error', authErrorMessage(err, 'Account creation failed. Please try again.', 'signup'));
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignUp = () => {
    // Ask patient vs clinician first, like email sign-up.
    pendingSocialRef.current = 'apple';
    setShowRolePicker(true);
  };

  const runAppleSignUp = (selectedRole: UserRole) => {
    runAfterLegalChecks(async () => {
      setSocialLoading('apple');
      try {
        await signInWithApple();
        let profile = await resolveCurrentUserProfile({
          consentAccepted: true,
          medicalDisclaimerAcknowledged: true,
          ageConfirmed: true,
          role: selectedRole,
        });
        if (profile) {
          if (profile.role === 'patient') {
            profile = (await ensurePendingOnboardingApplied(profile.uid)) ?? profile;
          }
          setUser(profile);
          firebaseAnalytics.logSignUp('apple').catch(() => {});
          await contentsquareService.onAuthSuccess(profile);
        }
      } catch (err: any) {
        if (err.code !== '1001') Alert.alert('Apple Sign Up Failed', 'Please try again.');
      } finally {
        setSocialLoading(null);
      }
    });
  };

  const handleGoogleSignUp = () => {
    // Ask patient vs clinician first, like email sign-up.
    pendingSocialRef.current = 'google';
    setShowRolePicker(true);
  };

  const runGoogleSignUp = (selectedRole: UserRole) => {
    runAfterLegalChecks(async () => {
      setSocialLoading('google');
      try {
        await signInWithGoogle();
        let profile = await resolveCurrentUserProfile({
          consentAccepted: true,
          medicalDisclaimerAcknowledged: true,
          ageConfirmed: true,
          role: selectedRole,
        });
        if (profile) {
          if (profile.role === 'patient') {
            profile = (await ensurePendingOnboardingApplied(profile.uid)) ?? profile;
          }
          setUser(profile);
          firebaseAnalytics.logSignUp('google').catch(() => {});
          await contentsquareService.onAuthSuccess(profile);
        }
      } catch (err: any) {
        if (err.code !== 'SIGN_IN_CANCELLED') Alert.alert('Google Sign Up Failed', 'Please try again.');
      } finally {
        setSocialLoading(null);
      }
    });
  };

  const startEmailSignUp = (selectedRole: UserRole) => {
    setRole(selectedRole);
    setShowRolePicker(false);
    setMode('form');
  };

  const onRoleSelected = (selectedRole: UserRole) => {
    const social = pendingSocialRef.current;
    pendingSocialRef.current = null;
    if (social === 'apple' || social === 'google') {
      setRole(selectedRole);
      setShowRolePicker(false);
      if (social === 'apple') runAppleSignUp(selectedRole);
      else runGoogleSignUp(selectedRole);
      return;
    }
    startEmailSignUp(selectedRole);
  };

  const openEmailRolePicker = () => {
    pendingSocialRef.current = null;
    setShowRolePicker(true);
  };

  const demoSetters = {
    setUser,
    setWellnessScore,
    setAuthLoading,
    setSubscriptionTier,
    setHasSeenIntro,
    setClinicianProfileReady,
  };

  const skipToApp = () => enterDemoSession(demoSetters);

  const devSkipActions = canSkipToApp()
    ? [
        { label: 'Skip to Questionnaire', onPress: () => enterDemoQuestionnaireSession(demoSetters) },
        { label: 'Skip to Patient App', onPress: () => enterDemoSession(demoSetters) },
        { label: 'Skip to Clinician Portal', onPress: () => enterDemoClinicianSession(demoSetters) },
      ]
    : undefined;

  const signUpHeroSlides = [
    { icon: 'body' as const, title: 'Wellness', subtitle: 'Track your mental and physical health journey' },
    { icon: 'heart' as const, title: 'Health', subtitle: 'Monitor your vitals and stay on top of your wellbeing' },
    { icon: 'brain' as const, title: 'Mindfulness', subtitle: 'Discover peace through guided meditation' },
    { icon: 'fitness' as const, title: 'Fitness', subtitle: 'Achieve your fitness goals with personalised plans' },
  ];

  if (mode === 'landing') {
    const googleConfigured =
      isGoogleSignInConfigured();
    return (
      <>
        <AuthLandingScreen
          primaryLabel="Continue with email"
          onPrimary={openEmailRolePicker}
          onGoogle={googleConfigured ? handleGoogleSignUp : undefined}
          onApple={handleAppleSignUp}
          onBack={() => navigation.goBack()}
          onSkip={canSkipToApp() ? skipToApp : undefined}
          devSkipActions={devSkipActions}
          switchPrompt="Already have an account?"
          switchAction="Log In"
          onSwitch={() => navigation.navigate(Screen.signIn)}
          googleLabel={googleConfigured ? 'Continue with Google' : undefined}
          appleLabel="Continue with Apple"
          socialLoading={socialLoading}
          heroSlides={signUpHeroSlides}
          secondaryPrompt={{
            prompt: 'Are you a clinician?',
            action: 'Create a clinician account',
            onPress: () => startEmailSignUp('clinician'),
          }}
        />
        <RolePickerModal
          visible={showRolePicker}
          onClose={() => {
            pendingSocialRef.current = null;
            setShowRolePicker(false);
          }}
          onSelect={onRoleSelected}
        />
        <AppConsentModal
          visible={showConsentModal}
          onClose={() => setShowConsentModal(false)}
          onAccept={onConsentAccepted}
        />
        <MedicalDisclaimerModal
          visible={showMedicalModal}
          onAcknowledge={onMedicalAcknowledged}
        />
      </>
    );
  }

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
      >
        <ScrollView
          contentContainerStyle={[styles.formScroll, { paddingTop: insets.top + 8 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
        >
          <TouchableOpacity
            onPress={() => {
              if (skipToForm && navigation.canGoBack()) {
                navigation.goBack();
                return;
              }
              setMode('landing');
            }}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={20} color={Colors.text} />
          </TouchableOpacity>

          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {savePlan ? 'Save your plan' : role === 'clinician' ? 'Create clinician account' : 'Create your account'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {savePlan
                ? 'Create a free account to keep your results and personalised plan.'
                : role === 'clinician'
                  ? 'Set up your portal to support patients between visits.'
                  : 'A free account keeps your wellness score and plan in sync.'}
            </Text>
          </View>

          {savePlan ? (
            <View style={styles.saveOptions}>
              {Platform.OS === 'ios' ? (
                <TouchableOpacity
                  style={[styles.saveBtn, styles.saveApple, socialLoading != null && styles.saveBtnBusy]}
                  onPress={() => runAppleSignUp('patient')}
                  disabled={socialLoading != null || loading}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Continue with Apple"
                  testID="save_plan_apple"
                >
                  {socialLoading === 'apple' ? (
                    <DnaLoader color={Colors.white} />
                  ) : (
                    <>
                      <Ionicons name="logo-apple" size={20} color={Colors.white} />
                      <Text style={[styles.saveBtnText, { color: Colors.white }]}>Continue with Apple</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}
              {isGoogleSignInConfigured() ? (
                <TouchableOpacity
                  style={[styles.saveBtn, styles.saveGoogle, socialLoading != null && styles.saveBtnBusy]}
                  onPress={() => runGoogleSignUp('patient')}
                  disabled={socialLoading != null || loading}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Continue with Google"
                  testID="save_plan_google"
                >
                  {socialLoading === 'google' ? (
                    <DnaLoader color={Colors.text} />
                  ) : (
                    <>
                      <Ionicons name="logo-google" size={18} color="#4285F4" />
                      <Text style={styles.saveBtnText}>Continue with Google</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}
              <View style={styles.orRow}>
                <View style={styles.orLine} />
                <Text style={styles.orText}>or save with email</Text>
                <View style={styles.orLine} />
              </View>
            </View>
          ) : null}

          <View style={styles.card}>
            <View style={styles.fieldGap}>
              <AppTextField
                label="Full name"
                leftIcon="person-outline"
                placeholder="Jane Smith"
                autoCapitalize="words"
                value={name}
                onChangeText={(v) => { setName(v); setErrors((e) => ({ ...e, name: undefined })); }}
                error={errors.name}
              />

              <SensitiveCSQMask>
                <AppTextField
                  label="Email address"
                  leftIcon="mail-outline"
                  placeholder="your@email.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={(v) => { setEmail(v); setErrors((e) => ({ ...e, email: undefined })); }}
                  error={errors.email}
                />
              </SensitiveCSQMask>

              {role === 'patient' ? (
                <>
                  <AppTextField
                    label="Date of birth"
                    leftIcon="calendar-outline"
                    placeholder={DOB_PLACEHOLDER}
                    autoCapitalize="none"
                    keyboardType="number-pad"
                    value={dateOfBirth}
                    onChangeText={(v) => {
                      setDateOfBirth(maskDateOfBirthInput(v));
                      setErrors((e) => ({ ...e, dateOfBirth: undefined }));
                    }}
                    error={errors.dateOfBirth}
                  />
                  <View>
                    <Text style={styles.fieldLabel}>Gender</Text>
                    <View style={styles.genderRow}>
                      {([
                        { id: 'male' as UserGender, label: 'Male', icon: 'male-outline' },
                        { id: 'female' as UserGender, label: 'Female', icon: 'female-outline' },
                      ]).map((option) => {
                        const selected = gender === option.id;
                        return (
                          <TouchableOpacity
                            key={option.id}
                            onPress={() => {
                              setGender(option.id);
                              setErrors((e) => ({ ...e, gender: undefined }));
                            }}
                            style={[styles.genderChip, selected && styles.genderChipSelected]}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            accessibilityLabel={option.label}
                          >
                            <Ionicons
                              name={option.icon}
                              size={20}
                              color={selected ? Colors.primary : Colors.textTertiary}
                            />
                            <Text style={[styles.genderChipText, selected && styles.genderChipTextSelected]}>
                              {option.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    {errors.gender ? <Text style={styles.errorText}>{errors.gender}</Text> : null}
                  </View>
                  <View style={styles.metricsColumn}>
                    <View style={styles.metricField}>
                      <View style={styles.metricHeader}>
                        <Text style={styles.metricLabel}>Height</Text>
                        <SegmentedControl
                          options={['cm', 'ft']}
                          value={heightUnit}
                          onChange={switchHeightUnit}
                          compact
                        />
                      </View>
                      {heightUnit === 'cm' ? (
                        <AppTextField
                          leftIcon="resize-outline"
                          placeholder="e.g. 170"
                          keyboardType="decimal-pad"
                          value={heightCmDisplay}
                          onChangeText={(v) => {
                            setHeightCmDisplay(v);
                            setErrors((e) => ({ ...e, heightCm: undefined }));
                          }}
                          error={errors.heightCm}
                        />
                      ) : (
                        <View style={styles.ftInRow}>
                          <View style={styles.ftInField}>
                            <Text style={styles.ftInLabel}>Feet</Text>
                            <AppTextField
                              placeholder="5"
                              keyboardType="number-pad"
                              value={heightFtDisplay}
                              onChangeText={(v) => {
                                setHeightFtDisplay(v);
                                setErrors((e) => ({ ...e, heightCm: undefined }));
                              }}
                              containerStyle={styles.ftInInputWrap}
                              fieldStyle={styles.ftInInputField}
                              style={styles.ftInInput}
                              maxLength={1}
                              accessibilityLabel="Height feet"
                            />
                          </View>
                          <View style={styles.ftInField}>
                            <Text style={styles.ftInLabel}>Inches</Text>
                            <AppTextField
                              placeholder="10"
                              keyboardType="decimal-pad"
                              value={heightInDisplay}
                              onChangeText={(v) => {
                                setHeightInDisplay(v);
                                setErrors((e) => ({ ...e, heightCm: undefined }));
                              }}
                              containerStyle={styles.ftInInputWrap}
                              fieldStyle={styles.ftInInputField}
                              style={styles.ftInInput}
                              maxLength={4}
                              accessibilityLabel="Height inches"
                            />
                          </View>
                        </View>
                      )}
                      {heightUnit === 'ft' && errors.heightCm ? (
                        <Text style={styles.errorText}>{errors.heightCm}</Text>
                      ) : null}
                    </View>
                    <View style={styles.metricField}>
                      <View style={styles.metricHeader}>
                        <Text style={styles.metricLabel}>Weight</Text>
                        <SegmentedControl
                          options={['kg', 'lb', 'st']}
                          value={weightUnit === 'stone' ? 'st' : weightUnit}
                          onChange={(v) => switchWeightUnit(v === 'st' ? 'stone' : (v as WeightUnit))}
                          compact
                        />
                      </View>
                      <AppTextField
                        leftIcon="scale-outline"
                        placeholder={weightUnit === 'kg' ? 'e.g. 70' : weightUnit === 'lb' ? 'e.g. 154' : 'e.g. 11.3'}
                        keyboardType="decimal-pad"
                        value={weightDisplay}
                        onChangeText={(v) => {
                          setWeightDisplay(v);
                          setErrors((e) => ({ ...e, weightKg: undefined }));
                        }}
                        error={errors.weightKg}
                      />
                    </View>
                  </View>
                </>
              ) : null}

              <SensitiveCSQMask>
                <AppTextField
                  label="Password"
                  leftIcon="lock-closed-outline"
                  placeholder="8+ characters"
                  secureToggle
                  value={password}
                  onChangeText={(v) => { setPassword(v); setErrors((e) => ({ ...e, password: undefined })); }}
                  error={errors.password}
                />
                <AppTextField
                  label="Confirm password"
                  leftIcon="lock-closed-outline"
                  placeholder="Repeat your password"
                  secureToggle
                  value={confirmPassword}
                  onChangeText={(v) => { setConfirmPassword(v); setErrors((e) => ({ ...e, confirmPassword: undefined })); }}
                  error={errors.confirmPassword}
                />
              </SensitiveCSQMask>
            </View>
          </View>

          <LegalCheckboxRow
            checked={agreedToTerms}
            onToggle={() => {
              if (agreedToTerms) setAgreedToTerms(false);
              else setShowConsentModal(true);
            }}
            title="I accept the Terms of Service and Privacy Policy"
            description="Tap to read the full Terms & Conditions and Privacy Policy."
            style={{ marginTop: Spacing.sm }}
          />
          {errors.terms ? <Text style={styles.errorText}>{errors.terms}</Text> : null}

          <LegalCheckboxRow
            checked={ageConfirmed}
            onToggle={() => {
              setAgeConfirmed((v) => !v);
              setErrors((e) => ({ ...e, age: undefined }));
            }}
            title="I confirm I am at least 16 years old"
          />
          {errors.age ? <Text style={styles.errorText}>{errors.age}</Text> : null}

          {medicalAcknowledged ? (
            <View style={styles.disclaimer}>
              <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
              <Text style={styles.disclaimerText}>Medical disclaimer acknowledged</Text>
            </View>
          ) : (
            <TouchableOpacity accessibilityRole="button" style={styles.disclaimer} onPress={() => setShowMedicalModal(true)}>
              <Ionicons name="medical-outline" size={16} color={Colors.warning} />
              <Text style={styles.disclaimerText}>
                Read and acknowledge the medical disclaimer before creating your account.
              </Text>
            </TouchableOpacity>
          )}
          {errors.medical ? <Text style={styles.errorText}>{errors.medical}</Text> : null}

          <BrandButton
            label={savePlan ? 'Save my plan' : 'Create account'}
            onPress={handleCreateAccount}
            loading={loading}
            style={styles.submitWrap}
          />
        </ScrollView>

        {/* Always visible: switch to sign in, and patient / clinician. */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom + Spacing.xs, 14) }]}>
          <TouchableOpacity
            onPress={() => navigation.navigate(Screen.signIn, { role })}
            style={styles.switchRow}
            accessibilityRole="button"
          >
            <Text style={styles.switchPrompt}>Already have an account? </Text>
            <Text style={styles.switchLink}>Sign in</Text>
          </TouchableOpacity>
          {!savePlan ? (
            <TouchableOpacity
              onPress={() => setRole(role === 'clinician' ? 'patient' : 'clinician')}
              style={styles.switchRow}
              accessibilityRole="button"
            >
              <Text style={styles.switchPromptSmall}>{role === 'clinician' ? 'Not a clinician? ' : 'Are you a clinician? '}</Text>
              <Text style={styles.switchLinkSmall}>{role === 'clinician' ? 'Create a patient account' : 'Create a clinician account'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </KeyboardAvoidingView>

      <AppConsentModal
        visible={showConsentModal}
        onClose={() => setShowConsentModal(false)}
        onAccept={onConsentAccepted}
      />
      <MedicalDisclaimerModal
        visible={showMedicalModal}
        onAcknowledge={onMedicalAcknowledged}
      />
    </View>
  );
}

function RolePickerModal({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (role: UserRole) => void;
}) {
  const safeBottom = useSafeBottom(Spacing['2xl']);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={modalStyles.overlay}>
        <TouchableOpacity accessibilityRole="button" style={modalStyles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={[modalStyles.sheet, { paddingBottom: safeBottom }]}>
          <View style={modalStyles.handle} />
          <Text style={modalStyles.title}>Choose account type</Text>
          <Text style={modalStyles.subtitle}>We'll personalise your experience</Text>

          <TouchableOpacity accessibilityRole="button" style={modalStyles.roleCard} onPress={() => onSelect('patient')}>
            <View style={[modalStyles.roleIcon, { backgroundColor: Colors.primaryBg }]}>
              <Ionicons name="person-outline" size={24} color={Colors.purple} />
            </View>
            <View style={modalStyles.roleInfo}>
              <Text style={modalStyles.roleTitle}>Patient</Text>
              <Text style={modalStyles.roleDesc}>Track wellness and follow daily plans</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>

          <TouchableOpacity accessibilityRole="button" style={modalStyles.roleCard} onPress={() => onSelect('clinician')}>
            <View style={[modalStyles.roleIcon, { backgroundColor: '#FFF0F3' }]}>
              <Ionicons name="medkit-outline" size={24} color={Colors.brand} />
            </View>
            <View style={modalStyles.roleInfo}>
              <Text style={modalStyles.roleTitle}>Professional</Text>
              <Text style={modalStyles.roleDesc}>Doctor, clinician, surgeon, physiotherapist, or physical therapist</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  saveOptions: { gap: 10, marginBottom: Spacing.md },
  saveBtn: {
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  saveApple: { backgroundColor: '#000000' },
  saveGoogle: { backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.border },
  saveBtnBusy: { opacity: 0.6 },
  saveBtnText: { fontSize: 16, fontWeight: '600', color: Colors.text },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: Colors.border },
  orText: { color: Colors.textSecondary, fontSize: 13 },
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  formScroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  closeBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#F4F5F8',
    alignItems: 'center', justifyContent: 'center',
    alignSelf: 'flex-start',
    marginBottom: 14,
  },
  header: { marginBottom: 22, gap: 6 },
  headerIconCircle: {
    width: 70, height: 70, borderRadius: 35,
    backgroundColor: Colors.purple,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  headerTitle: { fontSize: Typography.size['2xl'], fontWeight: '700', color: Colors.text, letterSpacing: -0.8 },
  headerSubtitle: { fontSize: 15, color: Colors.textSecondary, lineHeight: 21 },
  card: { marginBottom: 16 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginBottom: Spacing.md },
  cardHeaderText: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  fieldGap: { gap: Spacing.md },
  fieldLabel: {
    fontSize: Typography.size.sm,
    fontWeight: '600',
    color: Colors.text,
    letterSpacing: -0.1,
    marginBottom: Spacing.xs,
  },
  genderRow: { flexDirection: 'row', gap: Spacing.md },
  genderChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingVertical: Platform.OS === 'ios' ? 13 : 12,
    paddingHorizontal: Spacing.base,
    ...Shadow.sm,
  },
  genderChipSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryBg,
  },
  genderChipText: {
    fontSize: Typography.size.base,
    fontWeight: '600',
    color: Colors.text,
  },
  genderChipTextSelected: { color: Colors.primary },
  metricsColumn: { gap: Spacing.md },
  metricField: { gap: Spacing.sm },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  metricLabel: { fontSize: Typography.size.sm, fontWeight: '600', color: Colors.text },
  ftInRow: { flexDirection: 'row', gap: Spacing.md },
  ftInField: { flex: 1, gap: Spacing.xs },
  ftInLabel: {
    fontSize: Typography.size.xs,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  ftInInputWrap: { flexGrow: 1 },
  ftInInputField: {
    minHeight: 56,
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  ftInInput: {
    textAlign: 'center',
    fontSize: Typography.size.xl,
    fontWeight: '700',
    minHeight: 28,
  },
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, marginTop: Spacing.sm },
  checkbox: {
    width: 22, height: 22, borderRadius: 6,
    borderWidth: 2, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center', marginTop: 1,
  },
  checkboxChecked: { backgroundColor: Colors.brand, borderColor: Colors.brand },
  termsText: { flex: 1, fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 20 },
  termsLink: { color: Colors.brand, fontWeight: '600' },
  errorText: { fontSize: Typography.size.xs, color: Colors.error, marginTop: Spacing.xs },
  disclaimer: {
    flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start',
    backgroundColor: 'rgba(245, 99, 137, 0.08)', borderRadius: Radius.md, padding: Spacing.md,
    marginTop: Spacing.md,
  },
  disclaimerText: { flex: 1, fontSize: Typography.size.xs, color: Colors.textSecondary, lineHeight: 18 },
  submitBtn: {
    height: 56,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
    ...Shadow.md,
  },
  submitBtnDisabled: { opacity: 0.55 },
  submitText: { color: Colors.white, fontSize: Typography.size.md, fontWeight: '700' },
  submitWrap: { marginTop: 20 },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E3E5EA',
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  switchRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
  switchPrompt: { fontSize: 15, color: Colors.textSecondary },
  switchLink: { fontSize: 15, color: Colors.primary, fontWeight: '700' },
  switchPromptSmall: { fontSize: 13.5, color: Colors.textSecondary },
  switchLinkSmall: { fontSize: 13.5, color: Colors.primary, fontWeight: '700' },
});

const modalStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Spacing.xl,
    paddingBottom: Spacing['2xl'],
    gap: Spacing.md,
    ...Shadow.lg,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.sm,
  },
  title: { fontSize: Typography.size.xl, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  subtitle: { fontSize: Typography.size.sm, color: Colors.textSecondary, textAlign: 'center', marginBottom: Spacing.sm },
  roleCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.lg,
    padding: Spacing.base, backgroundColor: Colors.surface,
  },
  roleIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  roleInfo: { flex: 1 },
  roleTitle: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  roleDesc: { fontSize: Typography.size.xs, color: Colors.textSecondary, marginTop: 2 },
});
