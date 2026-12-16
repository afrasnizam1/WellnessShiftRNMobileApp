// src/theme/responsive.ts — one place to adapt layouts to the phone's screen.
//
// The app was designed on a 6.1"–6.7" notched iPhone (393–430pt wide, 852–932pt tall).
// Smaller phones still in use (iPhone SE 2/3, iPhone 8, iPhone 12/13 mini) are
// 375pt wide and only 667–812pt tall, with no notch or home bar on the SE/8.
// Use these helpers for anything with a fixed size that has to fit on one screen.

import { useWindowDimensions } from 'react-native';

/** Reference screen the designs were tuned on (iPhone 15/16/17 Pro). */
export const DESIGN_WIDTH = 393;
export const DESIGN_HEIGHT = 852;

/** Short screens: iPhone SE / 8 (667pt) and the Plus/8 Plus (736pt). */
export const COMPACT_HEIGHT = 740;
/** Narrow screens: 375pt and below (SE, 8, mini). */
export const NARROW_WIDTH = 380;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export type Responsive = {
  width: number;
  height: number;
  /** Short screen (no room for big hero art + text + buttons stacked). */
  isCompact: boolean;
  /** Narrow screen (≤375pt). */
  isNarrow: boolean;
  /** Scale a design size by screen width (never below 82% or above 115%). */
  sw: (size: number) => number;
  /** Scale a design size by screen height (never below 72% or above 112%). */
  sh: (size: number) => number;
  /** Pick a value for compact (short) screens vs everything else. */
  pick: <T>(compact: T, regular: T) => T;
};

export function responsiveFor(width: number, height: number): Responsive {
  const wr = clamp(width / DESIGN_WIDTH, 0.82, 1.15);
  const hr = clamp(height / DESIGN_HEIGHT, 0.72, 1.12);
  const isCompact = height < COMPACT_HEIGHT;
  return {
    width,
    height,
    isCompact,
    isNarrow: width < NARROW_WIDTH,
    sw: (size) => Math.round(size * wr),
    sh: (size) => Math.round(size * hr),
    pick: (compact, regular) => (isCompact ? compact : regular),
  };
}

/** Hook version: re-renders on rotation / split view / text-size window changes. */
export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();
  return responsiveFor(width, height);
}
