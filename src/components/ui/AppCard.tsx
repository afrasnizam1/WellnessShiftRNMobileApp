import React from 'react';
import { View, StyleSheet, type AccessibilityRole, type ViewStyle } from 'react-native';
import { Colors, Radius, Spacing, Shadow } from '../../theme';
import AnimatedPressable from './AnimatedPressable';

type Props = {
  children: React.ReactNode;
  style?: ViewStyle;
  padded?: boolean;
  elevated?: boolean;
  onPress?: () => void;
  /** Screen-reader label for the whole card (a tappable card reads as one button). */
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityHint?: string;
  /** Group the card's text as one screen-reader element. */
  accessible?: boolean;
  testID?: string;
};

/** Flat white card (Sweat style): soft border, generous radius, optional press feedback. */
export default function AppCard({
  children, style, padded = true, elevated = true, onPress,
  accessibilityLabel, accessibilityRole, accessibilityHint, accessible, testID,
}: Props) {
  const a11y = onPress ? {} : { accessible, accessibilityLabel, accessibilityRole, accessibilityHint, testID };
  const card = (
    <View {...a11y} style={[
      styles.card,
      elevated && styles.elevated,
      padded && styles.padded,
      style,
    ]}>
      {children}
    </View>
  );

  if (onPress) {
    return (
      <AnimatedPressable
        onPress={onPress}
        style={styles.pressWrap}
        accessibilityRole={accessibilityRole ?? 'button'}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        testID={testID}
      >
        {card}
      </AnimatedPressable>
    );
  }

  return card;
}

const styles = StyleSheet.create({
  pressWrap: { alignSelf: 'stretch' },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius['2xl'],
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  elevated: {
    ...Shadow.card,
  },
  padded: {
    padding: Spacing.lg,
  },
});
