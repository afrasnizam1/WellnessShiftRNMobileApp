/**
 * Surface tone: lets one screen render the app's light cards on a dark background
 * without each card knowing about it. Inside <SurfaceToneContext.Provider value="dark">,
 * Text, View and Animated.View swap the light theme colours for dark-glass ones:
 * white cards become frosted glass, slate text becomes near-white, light borders become faint.
 * Outside a provider nothing changes (one context read per component).
 *
 * Import once in index.js, after applyGlobalFont.
 */
import React, { createContext, useContext } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Colors } from './index';

export type SurfaceTone = 'dark' | null;
export const SurfaceToneContext = createContext<SurfaceTone>(null);

const norm = (c: unknown) => (typeof c === 'string' ? c.replace(/\s+/g, '').toLowerCase() : '');
const mapOf = (pairs: [string, string][]) => {
  const m = new Map<string, string>();
  for (const [k, v] of pairs) m.set(norm(k), v);
  return m;
};

const GLASS = 'rgba(255,255,255,0.06)';
const GLASS_SOFT = 'rgba(255,255,255,0.04)';
const LINE = 'rgba(255,255,255,0.09)';

const BG = mapOf([
  [Colors.surface, GLASS],
  [Colors.background, GLASS],
  [Colors.surfaceElevated, GLASS],
  ['#ffffff', GLASS],
  ['#fff', GLASS],
  ['white', GLASS],
  [Colors.backgroundAlt, GLASS_SOFT],
  [Colors.surfaceSecondary, GLASS_SOFT],
  ['#f7f8fa', GLASS_SOFT],
  ['#f9fafb', GLASS_SOFT],
  ['#f5f5f7', GLASS_SOFT],
  [Colors.border, LINE],
  ['#eef0f4', GLASS_SOFT],
  ['#eceef2', GLASS_SOFT],
]);
const BORDER = mapOf([
  [Colors.border, LINE],
  [Colors.borderLight, LINE],
  ['#eceef2', LINE],
  ['#eef0f4', LINE],
  ['#eef0f3', LINE],
  ['#e5e7eb', LINE],
  ['#ffffff', LINE],
  ['#fff', LINE],
]);
const TEXT = mapOf([
  [Colors.text, '#F5F7FA'],
  ['#111', '#F5F7FA'],
  ['#111111', '#F5F7FA'],
  ['#000', '#F5F7FA'],
  ['#000000', '#F5F7FA'],
  ['black', '#F5F7FA'],
  [Colors.textSecondary, '#A3ACB9'],
  [Colors.textTertiary, '#7D8594'],
  [Colors.primary, '#C18BD6'],
]);

/** r, g, b, a of a #rrggbb / rgb() / rgba() colour, or null. */
function rgba(c: unknown): [number, number, number, number] | null {
  if (typeof c !== 'string') return null;
  const v = c.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const fn = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(v);
  if (fn) return [+fn[1], +fn[2], +fn[3], fn[4] == null ? 1 : +fn[4]];
  return null;
}

/** Any other near-white fill, solid or mostly opaque (pale tints, 94%-white panels), becomes soft glass. */
function isPale(c: unknown): boolean {
  const v = rgba(c);
  return !!v && v[0] >= 232 && v[1] >= 232 && v[2] >= 232 && v[3] >= 0.5;
}

/** Near-black / dark slate text that would vanish on the dark background. */
function isDarkInk(c: unknown): boolean {
  const v = rgba(c);
  return !!v && v[3] > 0.4 && Math.max(v[0], v[1], v[2]) < 0x5a;
}

const BORDER_KEYS = ['borderColor', 'borderTopColor', 'borderBottomColor', 'borderLeftColor', 'borderRightColor'] as const;

function remapView(style: unknown) {
  if (!style) return style;
  const flat = StyleSheet.flatten(style as any) as Record<string, unknown> | undefined;
  if (!flat) return style;
  let patch: Record<string, unknown> | null = null;
  const bg = BG.get(norm(flat.backgroundColor)) ?? (isPale(flat.backgroundColor) ? GLASS_SOFT : undefined);
  if (bg) patch = { backgroundColor: bg };
  for (const k of BORDER_KEYS) {
    const b = BORDER.get(norm(flat[k]));
    if (b) (patch ??= {})[k] = b;
  }
  // Android draws `elevation` as a solid shadow under the view. Behind a see-through glass
  // card that shadow shows through as a dark box, so translucent surfaces get no elevation.
  if (Platform.OS === 'android' && typeof flat.elevation === 'number' && flat.elevation > 0) {
    const finalBg = (patch?.backgroundColor as string | undefined) ?? flat.backgroundColor;
    const a = rgba(finalBg);
    if (!a || a[3] < 1) (patch ??= {}).elevation = 0;
  }
  return patch ? [style, patch] : style;
}

function remapText(style: unknown, nested: boolean) {
  const flat = (StyleSheet.flatten(style as any) ?? {}) as Record<string, unknown>;
  if (flat.color == null) return nested ? style : [style, { color: '#F5F7FA' }];
  const c = TEXT.get(norm(flat.color)) ?? (isDarkInk(flat.color) ? '#F5F7FA' : undefined);
  return c ? [style, { color: c }] : style;
}

function patch(moduleExports: { default: any }, name: string, kind: 'view' | 'text') {
  const Original = moduleExports.default;
  if (!Original || Original.__tone) return;
  const TextAncestor =
    kind === 'text' ? require('react-native/Libraries/Text/TextAncestorContext').default : null;
  // React 19: function components get `ref` as an ordinary prop, so it passes straight through.
  function Toned(props: any) {
    const tone = useContext(SurfaceToneContext);
    const nested: boolean = TextAncestor ? !!useContext(TextAncestor as React.Context<boolean>) : false; // eslint-disable-line react-hooks/rules-of-hooks
    if (!tone) return React.createElement(Original, props);
    const style = kind === 'text' ? remapText(props.style, nested) : remapView(props.style);
    return React.createElement(Original, { ...props, style });
  }
  Toned.displayName = name;
  for (const k of Object.keys(Original)) {
    if (k !== '$$typeof' && k !== 'render' && k !== 'displayName') (Toned as any)[k] = Original[k];
  }
  (Toned as any).__tone = true;
  try {
    moduleExports.default = Toned;
  } catch {
    // Can't patch: screens simply keep their light colours.
  }
}

patch(require('react-native/Libraries/Text/Text'), 'Text', 'text');
patch(require('react-native/Libraries/Components/TextInput/TextInput'), 'TextInput', 'text');
patch(require('react-native/Libraries/Components/View/View'), 'View', 'view');

/** Current surface tone (e.g. for the status bar style). */
export function useSurfaceTone(): SurfaceTone {
  return useContext(SurfaceToneContext);
}
patch(require('react-native/Libraries/Animated/components/AnimatedView'), 'AnimatedView', 'view');
