import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform, StatusBar } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../theme';
import { AnimatedPressable } from '../ui';
import WellnessShiftLogoBadge from './WellnessShiftLogoBadge';
import DnaLoader from '../ui/DnaLoader';

export type DevSkipAction = { label: string; onPress: () => void };

export type HeroSlide = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
};

type Props = {
  primaryLabel: string;
  onPrimary: () => void;
  onGoogle?: () => void;
  onApple?: () => void;
  onBack: () => void;
  switchPrompt: string;
  switchAction: string;
  onSwitch: () => void;
  googleLabel?: string;
  appleLabel?: string;
  onSkip?: () => void;
  devSkipActions?: DevSkipAction[];
  socialLoading?: 'apple' | 'google' | null;
  primaryLoading?: boolean;
  heroSlides?: HeroSlide[];
  /** Extra link under the switch row, e.g. "Are you a clinician? Create a clinician account". */
  secondaryPrompt?: { prompt: string; action: string; onPress: () => void };
};

const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  { icon: 'heart', title: 'Health', subtitle: 'Track and improve your wellbeing' },
  { icon: 'leaf', title: 'Mindfulness', subtitle: 'Find calm with guided practices' },
  { icon: 'bar-chart', title: 'Progress', subtitle: 'See your score rise week by week' },
];

/** Same night sky as the Home "Starlight" design. */
const SKY = ['#130D26', '#0E1024', '#0A0C16'];

/** Sign-in / sign-up landing: night-sky hero, then a white sheet with every option on one screen. */
export default function AuthLandingScreen({
  primaryLabel,
  onPrimary,
  onGoogle,
  onApple,
  onBack,
  switchPrompt,
  switchAction,
  onSwitch,
  googleLabel,
  appleLabel,
  onSkip,
  devSkipActions,
  socialLoading,
  primaryLoading,
  heroSlides = DEFAULT_HERO_SLIDES,
  secondaryPrompt,
}: Props) {
  const [index, setIndex] = useState(0);
  const slide = heroSlides[index % heroSlides.length];

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % heroSlides.length), 3500);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const disabled = !!socialLoading || !!primaryLoading;
  const showApple = Platform.OS === 'ios' && !!onApple && !!appleLabel;
  const showGoogle = !!onGoogle && !!googleLabel;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <LinearGradient colors={SKY} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <View style={[styles.glow, styles.glowPink]} />
      <View style={[styles.glow, styles.glowPurple]} />

      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.topBar}>
          <AnimatedPressable
            onPress={onBack}
            style={styles.closeBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={20} color="#F5F7FA" />
          </AnimatedPressable>
        </View>

        <View style={styles.hero}>
          <WellnessShiftLogoBadge diameter={92} />
          <Text style={styles.brand}>Wellness Shift</Text>
          <Animated.View
            key={`slide-${index}`}
            entering={FadeIn.duration(450)}
            exiting={FadeOut.duration(250)}
            style={styles.slide}
          >
            <View style={styles.slideChip}>
              <Ionicons name={slide.icon} size={14} color="#F78AA6" />
              <Text style={styles.slideChipText}>{slide.title}</Text>
            </View>
            <Text style={styles.slideText}>{slide.subtitle}</Text>
          </Animated.View>
          <View style={styles.dots}>
            {heroSlides.map((_, i) => (
              <View key={i} style={[styles.dot, i === index % heroSlides.length && styles.dotActive]} />
            ))}
          </View>
        </View>
      </SafeAreaView>

      <SafeAreaView style={styles.sheet} edges={['bottom']}>
        {showApple ? (
          <AnimatedPressable
            style={[styles.btn, styles.appleBtn, disabled && styles.btnDisabled]}
            onPress={onApple}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={appleLabel}
          >
            {socialLoading === 'apple' ? (
              <DnaLoader color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="logo-apple" size={20} color="#FFFFFF" />
                <Text style={[styles.btnText, styles.appleText]}>{appleLabel}</Text>
              </>
            )}
          </AnimatedPressable>
        ) : null}

        {showGoogle ? (
          <AnimatedPressable
            style={[styles.btn, styles.googleBtn, disabled && styles.btnDisabled]}
            onPress={onGoogle}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={googleLabel}
          >
            {socialLoading === 'google' ? (
              <DnaLoader color={Colors.text} />
            ) : (
              <>
                <Ionicons name="logo-google" size={18} color="#4285F4" />
                <Text style={styles.btnText}>{googleLabel}</Text>
              </>
            )}
          </AnimatedPressable>
        ) : null}

        <AnimatedPressable
          style={[styles.btn, styles.emailBtn, disabled && styles.btnDisabled]}
          onPress={onPrimary}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={primaryLabel}
        >
          <Ionicons name="mail-outline" size={19} color="#FFFFFF" />
          <Text style={[styles.btnText, styles.emailText]}>{primaryLabel}</Text>
        </AnimatedPressable>

        <AnimatedPressable onPress={onSwitch} style={styles.linkRow} accessibilityRole="button">
          <Text style={styles.linkPrompt}>{switchPrompt} </Text>
          <Text style={styles.linkAction}>{switchAction}</Text>
        </AnimatedPressable>

        {secondaryPrompt ? (
          <AnimatedPressable onPress={secondaryPrompt.onPress} style={styles.linkRowSmall} accessibilityRole="button">
            <Text style={styles.linkPromptSmall}>{secondaryPrompt.prompt} </Text>
            <Text style={styles.linkActionSmall}>{secondaryPrompt.action}</Text>
          </AnimatedPressable>
        ) : null}

        {onSkip ? (
          <AnimatedPressable onPress={onSkip} style={styles.linkRowSmall}>
            <Text style={styles.linkPromptSmall}>Skip & continue to app</Text>
          </AnimatedPressable>
        ) : null}

        {devSkipActions?.length ? (
          <View style={styles.devRow}>
            {devSkipActions.map((action) => (
              <AnimatedPressable key={action.label} onPress={action.onPress} style={styles.devChip}>
                <Text style={styles.devChipText}>{action.label}</Text>
              </AnimatedPressable>
            ))}
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0C16' },
  glow: { position: 'absolute', borderRadius: 999 },
  glowPink: { width: 260, height: 260, top: 140, left: -110, backgroundColor: 'rgba(245,99,137,0.16)' },
  glowPurple: { width: 300, height: 300, top: 40, right: -130, backgroundColor: 'rgba(139,66,163,0.22)' },
  safe: { flex: 1 },
  topBar: { paddingHorizontal: 20, paddingTop: 4, alignItems: 'flex-start' },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  brand: { color: '#F5F7FA', fontSize: 30, fontWeight: '800', letterSpacing: -0.8, marginTop: 6 },
  slide: { alignItems: 'center', gap: 10, minHeight: 64 },
  slideChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  slideChipText: { color: '#F5F7FA', fontSize: 13, fontWeight: '600' },
  slideText: { color: '#A3ACB9', fontSize: 16, textAlign: 'center', lineHeight: 22 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)' },
  dotActive: { width: 18, backgroundColor: '#F78AA6' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 10,
    gap: 10,
  },
  btn: {
    height: 54,
    borderRadius: 27,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { fontSize: 16, fontWeight: '600', color: Colors.text },
  appleBtn: { backgroundColor: '#000000' },
  appleText: { color: '#FFFFFF' },
  googleBtn: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3E5EA' },
  emailBtn: { backgroundColor: Colors.brand },
  emailText: { color: '#FFFFFF' },
  linkRow: { flexDirection: 'row', justifyContent: 'center', paddingTop: 8, paddingBottom: 2 },
  linkPrompt: { color: Colors.textSecondary, fontSize: 15 },
  linkAction: { color: Colors.primary, fontSize: 15, fontWeight: '700' },
  linkRowSmall: { flexDirection: 'row', justifyContent: 'center', paddingVertical: 2 },
  linkPromptSmall: { color: Colors.textSecondary, fontSize: 13.5 },
  linkActionSmall: { color: Colors.primary, fontSize: 13.5, fontWeight: '700' },
  devRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingTop: 4 },
  devChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#F4F5F8' },
  devChipText: { fontSize: 11.5, color: Colors.textSecondary, fontWeight: '600' },
});
