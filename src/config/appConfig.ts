/**
 * App configuration — production defaults for App Store / Play builds.
 *
 * Google Sign-In: set webClientId in googleAuth.local.ts (Firebase Console →
 * Authentication → Google → Web client ID). Leave empty to keep Google disabled.
 */
import { Platform } from 'react-native';
import { googleAuthConfig } from './googleAuthConfig';

export const appConfig = {
  /** Empty / unset = Google Sign-In hidden. Never ship a YOUR_ placeholder. */
  googleWebClientId: googleAuthConfig.webClientId,

  firebaseProjectId: 'wellnessshift-rn-ios',

  /** Branded confirmation page (also used as a custom email-action handler). */
  emailVerificationContinueUrl:
    'https://wellnessshift-rn-ios.firebaseapp.com/email-verified.html',

  /** True when native Firebase config exists (iOS plist / Android google-services.json) */
  isFirebaseConfigured: Platform.OS === 'ios' || Platform.OS === 'android',

  /** Allows exploring the UI without Firebase (splash → demo user → main app). Off for App Store builds. */
  enableDemoMode: false,

  /**
   * When true (and Firebase is not configured), launch straight into the main app
   * as a demo user — no splash, sign-in, intro video, or onboarding.
   */
  skipAuthAndOnboarding: false,

  /**
   * When true in __DEV__, clear any restored Firebase session on cold launch so
   * Xcode runs always start on the login / sign-up welcome screen.
   * Leave false for normal behaviour — signed-in users go straight into the app.
   */
  forceAuthScreenOnLaunch: false,

  /**
   * When true, premium gates use devSubscriptionTier instead of store tier.
   * Useful for testing Growth/Pro features without a sandbox purchase.
   * Must stay false for App Store / production builds.
   */
  enableDevSubscriptionBypass: false,

  /**
   * Simulator test builds only: use the Firebase emulators on this Mac (local test backend).
   * Has no effect on phone builds (guarded by config/buildTarget.ts LOCAL_BACKEND_BUILD).
   */
  useFirebaseEmulators: false,

  /**
   * In-app "complimentary preview" that unlocks Pro for 14 days without a purchase.
   * Off for store builds: Apple expects subscription trials to be App Store
   * introductory offers (configured in App Store Connect / Play Console) instead.
   */
  enableComplimentaryPreview: false,
  devSubscriptionTier: 'growth' as 'free' | 'growth' | 'pro',

  /**
   * Owner / admin accounts: always on the top plan (Premium / `pro`) with every feature unlocked, whatever the store says.
   * Lower-case emails. Mirrored in functions/src/launchHardening.ts (MAX_PLAN_EMAILS).
   */
  maxPlanEmails: ['afrasnizam@gmail.com', 'afras.nizam@contentsquare.com'] as readonly string[],

  websiteUrl: 'https://wellnesshift.co.uk',
  privacyPolicyUrl: 'https://wellnesshift.co.uk/privacy',
  termsOfServiceUrl: 'https://wellnesshift.co.uk/terms',
  supportUrl: 'https://wellnesshift.co.uk/support',
  medicalDisclaimerUrl: 'https://wellnesshift.co.uk/medical-disclaimer',
  aiTransparencyUrl: 'https://wellnesshift.co.uk/ai-transparency',
  supportEmail: 'support@wellnesshift.co.uk',
  privacyEmail: 'privacy@wellnesshift.co.uk',

  /**
   * Remote welcome video after account creation.
   * Leave empty to use the built-in cinematic welcome.
   * Host an mp4 on your CDN and set the URL to play a real video instead.
   */
  introVideoUrl: '',

  /** Optional second URL if introVideoUrl fails — leave empty to use cinematic fallback */
  introVideoFallbackUrl: '',

  /** Crashlytics + App Check — require isFirebaseConfigured: true */
  enableCrashlytics: true,
  /** Enforce App Check in production; skipped in __DEV__ unless appCheckDebugToken is set. */
  enableAppCheck: true,
  /** Register in Firebase Console → App Check → Debug tokens, then paste here for Simulator/dev */
  appCheckDebugToken: '',

  /**
   * Contentsquare / Session Replay.
   * Health apps: keep masking ON by default. Collection is opt-in (Profile).
   */
  enableContentsquare: true,
  contentsquareSessionReplayAutoStart: true,
  /** true = Session Replay masks UI by default (safer for health data). */
  contentsquareDefaultMasking: true,

  /** Google Sign-In on the sign-in, sign-up and Save your plan screens. */
  enableGoogleSignIn: true,

  /** Canonical app IDs — must match Xcode / Android / Firebase / ASC. */
  iosBundleId: 'afras.wellnessshiftrn.ios',
  androidApplicationId: 'afras.wellnessshiftrn.android',
};

export function isGoogleSignInConfigured(): boolean {
  if (!appConfig.enableGoogleSignIn) return false;
  const id = appConfig.googleWebClientId?.trim() ?? '';
  return id.length > 0 && !id.startsWith('YOUR_');
}
