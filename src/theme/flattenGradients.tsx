/**
 * Sweat-style flat colour: decorative two/three-colour gradients across the app render as a
 * single solid colour. Kept as real gradients:
 *  - fades that include transparency (photo overlays that keep text readable),
 *  - gradients with explicit `locations`,
 *  - anything marked with `keepGradient` (e.g. the Bio age younger → older scale).
 *
 * Import once in index.js, before any screen renders.
 */
import React from 'react';
import { View } from 'react-native';

type GradientProps = { colors?: (string | number)[]; locations?: number[]; keepGradient?: boolean };

/** True for 'transparent', rgba/hsla with alpha < 1, and #RRGGBBAA / #RGBA with alpha < ff. */
function isSeeThrough(color: string | number): boolean {
  if (typeof color !== 'string') return false;
  const c = color.trim().toLowerCase();
  if (c === 'transparent') return true;
  const fn = c.match(/^(rgba|hsla)\(([^)]+)\)$/);
  if (fn) {
    const alpha = parseFloat(fn[2].split(',')[3] ?? '1');
    return Number.isFinite(alpha) && alpha < 1;
  }
  if (/^#[0-9a-f]{8}$/.test(c)) return c.slice(7) !== 'ff';
  if (/^#[0-9a-f]{4}$/.test(c)) return c.slice(4) !== 'f';
  return false;
}

export function flatColorsFor(props: GradientProps): (string | number)[] | null {
  const colors = props.colors;
  if (!Array.isArray(colors) || colors.length < 2) return null;
  if (props.keepGradient || props.locations || colors.some(isSeeThrough)) return null;
  const solid = colors[Math.floor(colors.length / 2)];
  return [solid, solid];
}

const mod = require('react-native-linear-gradient') as { default: React.ComponentType<any> & { __flat?: boolean } };
const Original = mod.default;
if (Original && !Original.__flat) {
  const Flat = React.forwardRef<unknown, GradientProps & { style?: unknown; children?: React.ReactNode }>((props, ref) => {
    const flat = flatColorsFor(props);
    const { keepGradient: _keep, ...rest } = props;
    if (!flat) return React.createElement(Original, { ...rest, ref });
    // A solid colour is drawn as a plain View: no native gradient view at all. (The native
    // gradient is a legacy-interop view; on screens with many of them, e.g. More, its subview
    // updates under session recording could lock up the main thread.)
    const { colors: _c, start: _s, end: _e, locations: _l, useAngle: _u, angle: _a, angleCenter: _ac, ...viewProps } =
      rest as Record<string, unknown>;
    return React.createElement(View, {
      ...viewProps,
      ref,
      style: [rest.style, { backgroundColor: flat[0] }],
    } as React.ComponentProps<typeof View>);
  }) as unknown as React.ComponentType<any> & { __flat?: boolean };
  Flat.displayName = 'LinearGradient';
  Flat.__flat = true;
  try {
    mod.default = Flat;
  } catch {
    // Export not replaceable: gradients stay as they were.
  }
}
