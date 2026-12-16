import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, StatusBar, Keyboard, Platform } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../theme';
import { AnimatedPressable } from '../ui';
import WellnessShiftLogoBadge from './WellnessShiftLogoBadge';

type Props = {
  title: string;
  subtitle: string;
  onBack: () => void;
  children: React.ReactNode;
  /** Pinned to the bottom of the screen, always visible (e.g. "New here? Create account"). */
  footer?: React.ReactNode;
  /** Centre the title + form vertically (for short forms that don't fill the screen). */
  centered?: boolean;
  /** @deprecated kept for older callers; the auth screens are now plain white. */
  gradient?: readonly [string, string, ...string[]];
};

/** Clean white auth shell: back button, large centred logo, centred title, form, pinned footer. */
export default function AuthFormHeader({ title, subtitle, onBack, children, footer, centered }: Props) {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <AnimatedPressable
            onPress={onBack}
            style={styles.backBtn}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={22} color={Colors.text} />
          </AnimatedPressable>
          {/* Logo sits top-centre, large; it shrinks (not disappears) when the keyboard is up. */}
          <View style={styles.logoWrap} pointerEvents="none">
            <WellnessShiftLogoBadge diameter={keyboardOpen ? 56 : 124} fill={1} />
          </View>
          <View style={styles.backSpacer} />
        </View>

        <View style={[styles.body, centered && !keyboardOpen && styles.bodyCentered]}>
          <View style={[styles.header, keyboardOpen && styles.headerCompact]}>
            <Text style={[styles.title, keyboardOpen && styles.titleCompact]}>{title}</Text>
            {!keyboardOpen ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {children}
        </View>
        {footer && !keyboardOpen ? <View style={styles.footer}>{footer}</View> : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  logoWrap: { flex: 1, alignItems: 'center' },
  backSpacer: { width: 40 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F4F5F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { paddingHorizontal: 24, paddingTop: 4, paddingBottom: 16, gap: 6, alignItems: 'center' },
  headerCompact: { paddingTop: 8, paddingBottom: 6 },
  title: { fontSize: 28, fontWeight: '800', color: Colors.text, letterSpacing: -0.6, textAlign: 'center' },
  titleCompact: { fontSize: 22 },
  subtitle: { fontSize: 15, color: Colors.textSecondary, lineHeight: 21, textAlign: 'center' },
  body: { flex: 1 },
  // Slightly above true centre reads better than dead centre.
  bodyCentered: { justifyContent: 'center', paddingBottom: 24 },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E3E5EA',
    gap: 10,
  },
});
