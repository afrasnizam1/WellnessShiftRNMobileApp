/**
 * Makes Figtree the app-wide font. Any Text / TextInput that doesn't set its own fontFamily
 * gets the Figtree face that matches its fontWeight (and italic style), so screens keep using
 * plain fontWeight values. Icon fonts (which set fontFamily) are left alone.
 *
 * Import once, before any screen renders (first line of App.tsx).
 * Font files: assets/fonts (iOS: UIAppFonts in Info.plist; Android: app/src/main/assets/fonts).
 */
import React from 'react';
import { StyleSheet, type TextStyle } from 'react-native';
import { snapFontSize } from './typeScale';

const FACE: Record<string, string> = {
  '100': 'Figtree-Regular',
  '200': 'Figtree-Regular',
  '300': 'Figtree-Regular',
  '400': 'Figtree-Regular',
  normal: 'Figtree-Regular',
  '500': 'Figtree-Medium',
  '600': 'Figtree-SemiBold',
  '700': 'Figtree-Bold',
  bold: 'Figtree-Bold',
  '800': 'Figtree-ExtraBold',
  '900': 'Figtree-ExtraBold',
};

/** Style that sets the Figtree face for this weight; weight is cleared so it isn't faked twice. */
export function figtreeFor(style: unknown): TextStyle | null {
  const flat = (StyleSheet.flatten(style as TextStyle) ?? {}) as TextStyle;
  if (flat.fontFamily) return null; // icon fonts and anything with its own face
  const size =
    typeof flat.fontSize === 'number' && snapFontSize(flat.fontSize) !== flat.fontSize
      ? { fontSize: snapFontSize(flat.fontSize) }
      : null;
  if (flat.fontStyle === 'italic') return { fontFamily: 'Figtree-Italic', fontStyle: 'normal', ...size };
  const face = FACE[String(flat.fontWeight ?? '400')] ?? 'Figtree-Regular';
  return { fontFamily: face, fontWeight: 'normal', ...size };
}

/** Largest text scale we honour (1.35 ≈ iOS "Larger Text" step 2 / Android "Huge"). */
const MAX_FONT_SCALE = 1.35;

function wrap(moduleExports: { default: React.ComponentType<any> }, name: string) {
  const Original = moduleExports.default as React.ComponentType<any> & { __figtree?: boolean };
  if (!Original || Original.__figtree) return;
  const WithFigtree = (props: { style?: unknown; maxFontSizeMultiplier?: number | null }) => {
    const face = figtreeFor(props.style);
    // Respect the phone's text-size setting, but cap it so fixed-height buttons and pills
    // don't clip at the largest accessibility sizes. A screen can still pass its own value.
    const capped = props.maxFontSizeMultiplier === undefined ? { maxFontSizeMultiplier: MAX_FONT_SCALE } : null;
    if (!face && !capped) return React.createElement(Original, props);
    return React.createElement(Original, { ...capped, ...props, ...(face ? { style: [props.style, face] } : null) });
  };
  WithFigtree.displayName = name;
  (WithFigtree as unknown as { __figtree: boolean }).__figtree = true;
  // Static members (e.g. TextInput.State) stay reachable.
  Object.assign(WithFigtree, Original);
  try {
    moduleExports.default = WithFigtree as unknown as React.ComponentType<any>;
  } catch {
    // If the export can't be replaced the app keeps the system font; nothing breaks.
  }
}

wrap(require('react-native/Libraries/Text/Text'), 'Text');
wrap(require('react-native/Libraries/Components/TextInput/TextInput'), 'TextInput');
