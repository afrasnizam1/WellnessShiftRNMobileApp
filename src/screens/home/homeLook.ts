/**
 * Which Home design is showing, while we try them on device. Switch it in the app:
 * tap the palette button next to the date on Home. The choice is saved on the phone.
 *   glass   — Starlight (design 5): dark blue-violet gradient all the way down, frosted cards.
 *   sheet   — Horizon (design 6): dark top, a light sheet with a handle rises over its bottom.
 *   dusk    — Dusk (design 7): navy fades through lavender into the white page.
 *   portal  — Moon (design 8): light page, the sphere sits in a dark circle.
 *   aurora  — Aurora (design 9): charcoal top with soft category-colour glows fading into the light page.
 *   classic — Original: the previous dark top / light below.
 */
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type HomeLook = 'glass' | 'sheet' | 'dusk' | 'portal' | 'aurora' | 'classic';

export const HOME_LOOKS: { key: HomeLook; label: string }[] = [
  { key: 'glass', label: 'Starlight · all dark, frosted glass' },
  { key: 'sheet', label: 'Horizon · light sheet over the night' },
  { key: 'dusk', label: 'Dusk · navy fading to lavender' },
  { key: 'portal', label: 'Moon · sphere in a dark circle' },
  { key: 'aurora', label: 'Aurora · colour glows into white' },
  { key: 'classic', label: 'Original · dark top, light below' },
];

const KEY = 'homeLook';
const DEFAULT: HomeLook = 'glass';
let current: HomeLook = DEFAULT;
const listeners = new Set<() => void>();
const isLook = (v: unknown): v is HomeLook => HOME_LOOKS.some((l) => l.key === v);

AsyncStorage.getItem(KEY)
  .then((v) => {
    if (isLook(v) && v !== current) {
      current = v;
      listeners.forEach((l) => l());
    }
  })
  .catch(() => {});

export function setHomeLook(look: HomeLook) {
  if (look === current) return;
  current = look;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, look).catch(() => {});
}

export function getHomeLook(): HomeLook {
  return current;
}

export function useHomeLook(): HomeLook {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}
