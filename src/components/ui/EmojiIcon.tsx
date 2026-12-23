import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { emojiToIcon } from '../../theme/emojiIcons';
import type { IoniconName } from '../../theme/icons';

type Props = {
  /** The old emoji key from the content data, e.g. '🧠'. */
  emoji?: string | null;
  /** Overall size of the badge (or the icon, when `bare`). */
  size?: number;
  /** Force a colour instead of the mapped one. */
  color?: string;
  /** Use this icon instead of looking the emoji up. */
  name?: IoniconName;
  /** Icon to use when the emoji has no mapping. */
  fallback?: IoniconName;
  /** No tinted badge behind the icon (for tight spots like chips). */
  bare?: boolean;
  /** White icon for use on dark or coloured backgrounds. */
  onDark?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Modern replacement for emoji icons: a line icon in a soft tinted rounded badge.
 */
export default function EmojiIcon({ emoji, name: forced, size = 40, color, fallback = 'ellipse-outline', bare, onDark, style }: Props) {
  const hit = emojiToIcon(emoji);
  const name = forced ?? hit?.icon ?? fallback;
  const tint = color ?? hit?.color ?? '#8B42A3';
  const iconColor = onDark ? '#FFFFFF' : tint;
  if (bare) {
    return (
      <View style={style} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons name={name as any} size={size} color={iconColor} />
      </View>
    );
  }
  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.32),
          backgroundColor: onDark ? 'rgba(255,255,255,0.18)' : `${tint}1A`,
          borderColor: onDark ? 'rgba(255,255,255,0.28)' : `${tint}33`,
        },
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Ionicons name={name as any} size={Math.round(size * 0.52)} color={iconColor} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
});
