// src/theme/safeLayout.ts — keep tappable UI clear of the phone's own system bars.
//
// iPhones without a home button have a home indicator (~34pt) at the bottom.
// Android 15+ apps draw edge-to-edge (mandatory at targetSdk 36), so the system
// navigation bar (gesture pill ~16–24dp, or 3-button bar ~48dp) sits ON TOP of
// the app unless we leave room for it. These helpers turn the real inset of the
// device into spacing, so it is right on every phone.

import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, TabBarMetrics } from './index';

/** Distance from the screen bottom to the floating tab bar on this device. */
export function tabBarBottomFor(insetBottom: number): number {
  // Float a little above the system bar on Android; on iOS sit on the home-indicator line.
  const clearance = Platform.OS === 'android' ? insetBottom + 8 : insetBottom;
  return Math.max(TabBarMetrics.bottom, clearance);
}

/** Floating tab bar position + the extra scroll room screens need because of it. */
export function useTabBarLayout() {
  const { bottom } = useSafeAreaInsets();
  const tabBottom = tabBarBottomFor(bottom);
  const extra = tabBottom - TabBarMetrics.bottom;
  return {
    /** `bottom` for the floating tab bar. */
    bottom: tabBottom,
    /** Scene / scroll padding so the last content clears the tab bar. */
    contentInset: TabBarMetrics.contentInset + extra,
    /** Top edge of the tab bar, measured from the screen bottom. */
    top: tabBottom + TabBarMetrics.height,
  };
}

/**
 * Bottom padding for a footer / pinned button row that sits at the very bottom
 * of a screen or sheet: never less than `min`, and always clear of the system bar.
 */
export function useSafeBottom(min: number = Spacing.md): number {
  const { bottom } = useSafeAreaInsets();
  return Math.max(min, bottom + (bottom > 0 ? Spacing.xs : 0));
}
