// src/theme/index.ts — aligned with native iOS DesignSystem.swift

import { Platform } from 'react-native';

export const Colors = {
  // Brand purple: buttons, links, tabs (3-colour palette: purple, pink, amber)
  primary: '#8B42A3',
  primaryLight: 'rgba(139, 66, 163, 0.12)',
  primaryDark: '#6E2F85',

  // Brand pink (CTAs, auth, marketing)
  // Pink is the call-to-action colour (pill buttons, active tab), deepened slightly so white text reads.
  brand: '#E84A7F',
  brandLight: '#F78AA6',
  brandDark: '#C93A6B',
  brandSubtle: 'rgba(245, 99, 137, 0.08)',
  brandMuted: 'rgba(245, 99, 137, 0.18)',
  accent: '#F56389',
  accentLight: '#F78AA6',

  // Purple accents (same brand purple)
  purple: '#8B42A3',
  purpleLight: '#A66BBF',
  primaryBg: '#F5EEF8',

  // Wellness category colours (orbit rings — native WellnessOrbitRingView)
  physical: '#FF4D8D',
  nutrition: '#F0A04A',
  mental: '#A78BFA',
  social: '#FF5C4A',
  environment: '#3DCCF5',
  fitness: '#389EFA',
  sleep: '#5B8CFF',
  mindfulness: '#A78BFA',
  stress: '#FA5C94',
  workLife: '#FF8561',

  // iOS grouped UI — slightly cooler modern tint
  // Sweat-style: plain white pages, light grey panels.
  background: '#FFFFFF',
  backgroundAlt: '#F4F5F8',
  backgroundSecondary: '#F4F5F8',
  surface: '#FFFFFF',
  surfaceSecondary: '#F4F5F8',
  surfaceElevated: '#FFFFFF',
  border: '#E3E5EA',
  borderLight: 'rgba(38, 46, 63, 0.08)',

  // Glass / frosted overlays
  glass: 'rgba(255, 255, 255, 0.72)',
  glassBorder: 'rgba(255, 255, 255, 0.85)',
  glassDark: 'rgba(255, 255, 255, 0.55)',

  // Text (iOS label colors)
  // One text colour family: slate headings/body, grey secondary.
  text: '#262E3F',
  textSecondary: '#6B7385',
  textTertiary: '#9AA1AE',
  /** Small uppercase labels above titles (e.g. "STRENGTH • GUIDED"). */
  eyebrow: '#8B42A3',
  textInverse: '#FFFFFF',

  // Tab bar
  tabActive: '#E84A7F',
  tabInactive: '#262E3F',

  // Status
  success: '#34C759',
  successLight: 'rgba(52, 199, 89, 0.12)',
  warning: '#E8833A',
  warningLight: 'rgba(232, 131, 58, 0.12)',
  warningDark: '#C46A25',
  error: '#FF3B30',
  errorLight: 'rgba(255, 59, 48, 0.10)',
  info: '#8B42A3',

  severityLow: '#34C759',
  severityMedium: '#E8833A',
  severityHigh: '#FF3B30',

  black: '#000000',
  white: '#FFFFFF',
  transparent: 'transparent',
  overlay: 'rgba(0,0,0,0.45)',
};

export const Gradients = {
  brand: ['#E84A7F', '#E84A7F'] as const,
  brandDeep: ['#D94A72', '#F56389', '#F78AA6'] as const,
  purple: ['#8B42A3', '#6E2F85'] as const,
  hero: ['#F56389', '#F78AA6', '#E8833A'] as const,
  mesh: ['#FFFFFF', '#FFFFFF', '#FFFFFF'] as const,
  primary: ['#8B42A3', '#6E2F85'] as const,
  success: ['#34C759', '#2EDBBD'] as const,
  sunset: ['#E8833A', '#F56389', '#A66BBF'] as const,
};

export const Typography = {
  fontFamily: {
    regular: 'Figtree-Regular',
    medium: 'Figtree-Medium',
    semiBold: 'Figtree-SemiBold',
    bold: 'Figtree-Bold',
  },
  size: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 17,
    lg: 20,
    xl: 22,
    '2xl': 28,
    '3xl': 34,
    '4xl': 40,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.45,
    relaxed: 1.6,
  },
};

export const Spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
  '4xl': 64,
};

/** Floating tab bar overlay — keep in sync with MainTabNavigator / ClinicianTabNavigator. */
export const TabBarMetrics = {
  bottom: Platform.OS === 'ios' ? 24 : 12,
  height: Platform.OS === 'ios' ? 72 : 64,
  /** Extra scroll padding so last content clears the floating tab (iOS + Android). */
  contentInset: Platform.OS === 'ios' ? 128 : 112,
};

/** ScrollView contentContainerStyle.paddingBottom when the floating tab bar is visible. */
export const tabBarScrollPadding = TabBarMetrics.contentInset + Spacing.lg;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  pill: 100,
  full: 999,
};

export const Shadow = {
  sm: {
    shadowColor: '#1C1C1E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#1C1C1E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 12,
    elevation: 4,
  },
  lg: {
    shadowColor: '#1C1C1E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 8,
  },
  glow: (color: string) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
  }),
  // Flat cards (Sweat style): a whisper of shadow only.
  card: {
    shadowColor: '#262E3F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
};

export const Animation = {
  pressScale: 0.96,
  spring: { damping: 15, stiffness: 400, mass: 0.8 },
  duration: { fast: 150, normal: 250, slow: 400 },
};

export const WELLNESS_CATEGORIES = [
  { key: 'physical', label: 'Physical Health', color: Colors.physical, icon: '🏃‍♂️', ionIcon: 'body-outline' as const },
  { key: 'nutrition', label: 'Nutrition', color: Colors.nutrition, icon: '🥗', ionIcon: 'nutrition-outline' as const },
  { key: 'mental', label: 'Mental Health', color: Colors.mental, icon: '🧠', ionIcon: 'happy-outline' as const },
  { key: 'social', label: 'Social Wellness', color: Colors.social, icon: '🤝', ionIcon: 'people-outline' as const },
  { key: 'environment', label: 'Environmental', color: Colors.environment, icon: '🌱', ionIcon: 'leaf-outline' as const },
  { key: 'fitness', label: 'Fitness', color: Colors.fitness, icon: '🏋️', ionIcon: 'barbell-outline' as const },
  { key: 'sleep', label: 'Sleep', color: Colors.sleep, icon: '🌙', ionIcon: 'moon-outline' as const },
  { key: 'mindfulness', label: 'Mindfulness', color: Colors.mindfulness, icon: '🪷', ionIcon: 'flower-outline' as const },
  { key: 'stress', label: 'Stress Management', color: Colors.stress, icon: '😮‍💨', ionIcon: 'flame-outline' as const },
  { key: 'workLife', label: 'Work–Life Balance', color: Colors.workLife, icon: '⚖️', ionIcon: 'briefcase-outline' as const },
];

export { TAB_ICONS, CATEGORY_IONICONS, IconSize, categoryIonIcon } from './icons';
export { fitnessModuleIonIcon } from './fitnessModuleIcons';
export { useResponsive, responsiveFor, type Responsive } from './responsive';
export { useTabBarLayout, useSafeBottom, tabBarBottomFor } from './safeLayout';
export type { IoniconName } from './icons';

/** Base under every screen when the Starlight design covers the whole app. */
export const STARLIGHT_BASE = '#0B0D18';
export const navigationThemeStarlight = {
  dark: true as const,
  colors: {
    primary: Colors.primary,
    background: STARLIGHT_BASE,
    card: STARLIGHT_BASE,
    text: '#F5F7FA',
    border: 'rgba(255,255,255,0.09)',
    notification: Colors.brand,
  },
};

export const navigationTheme = {
  dark: false as const,
  colors: {
    primary: Colors.primary,
    background: Colors.background,
    card: Colors.background,
    text: Colors.text,
    border: Colors.border,
    notification: Colors.brand,
  },
};
