/**
 * Modern replacements for the old emoji icons. Content data still uses emoji as short keys
 * (e.g. module.icon = '🧠'); screens draw them with <EmojiIcon>, which looks the key up here and
 * shows a clean line icon in a soft tinted badge instead of the system emoji.
 */
import type { IoniconName } from './icons';

const T = {
  pink: '#F56389',
  purple: '#8B42A3',
  violet: '#7C5CFF',
  indigo: '#5B6CFF',
  blue: '#3D8BFF',
  teal: '#16A6A0',
  green: '#2DB37A',
  lime: '#7BB33A',
  amber: '#E8933A',
  orange: '#F0703C',
  red: '#E5484D',
  slate: '#5B6475',
  gold: '#D9A21B',
};

type Entry = [IoniconName, string];

const MAP: Record<string, Entry> = {
  // mind, mood & stress
  '🧠': ['bulb-outline', T.violet], '😴': ['bed-outline', T.indigo], '😌': ['leaf-outline', T.teal],
  '😰': ['alert-circle-outline', T.amber], '😊': ['happy-outline', T.green], '😐': ['remove-circle-outline', T.slate],
  '🙂': ['happy-outline', T.teal], '😄': ['happy-outline', T.green], '😮‍💨': ['cloud-outline', T.teal],
  '😢': ['sad-outline', T.blue], '😔': ['sad-outline', T.indigo], '🤗': ['heart-circle-outline', T.pink],
  '😣': ['sad-outline', T.amber], '🤕': ['bandage-outline', T.amber], '😬': ['alert-circle-outline', T.amber],
  '😶': ['ellipse-outline', T.slate], '😓': ['water-outline', T.amber], '🤒': ['thermometer-outline', T.red],
  '💭': ['chatbubble-ellipses-outline', T.violet], '💬': ['chatbubbles-outline', T.blue], '🧘': ['flower-outline', T.purple],
  '🧘‍♀️': ['flower-outline', T.purple], '🪷': ['flower-outline', T.pink], '🕊️': ['leaf-outline', T.teal],
  '☯️': ['contrast-outline', T.slate], '🔮': ['sparkles-outline', T.violet], '🧿': ['eye-outline', T.blue],
  '💆': ['hand-left-outline', T.pink], '🫶': ['heart-outline', T.pink], '🤲': ['hand-left-outline', T.teal],
  '🤝': ['people-outline', T.blue], '👥': ['people-outline', T.blue], '🪞': ['person-circle-outline', T.violet],
  '🧩': ['extension-puzzle-outline', T.violet], '🎯': ['locate-outline', T.pink], '🧭': ['compass-outline', T.teal],
  '💢': ['flash-outline', T.red], '🫧': ['ellipse-outline', T.teal], '🌬️': ['cloud-outline', T.teal],
  // heart, body & health
  '❤️': ['heart-outline', T.pink], '💓': ['pulse-outline', T.pink], '💗': ['heart-outline', T.pink],
  '💙': ['heart-outline', T.blue], '💛': ['heart-outline', T.gold], '❤️‍🩹': ['heart-half-outline', T.pink],
  '🫀': ['heart-circle-outline', T.red], '🫁': ['fitness-outline', T.blue], '🩸': ['water-outline', T.red],
  '🦴': ['body-outline', T.slate], '🦵': ['walk-outline', T.pink], '🦶': ['footsteps-outline', T.amber],
  '👣': ['footsteps-outline', T.amber], '🧍': ['body-outline', T.purple], '💪': ['barbell-outline', T.orange],
  '🦷': ['happy-outline', T.blue], '👁️': ['eye-outline', T.blue], '👂': ['ear-outline', T.violet],
  '🩺': ['medkit-outline', T.teal], '🏥': ['medkit-outline', T.red], '💊': ['medical-outline', T.violet],
  '💉': ['eyedrop-outline', T.blue], '🩹': ['bandage-outline', T.amber], '🩻': ['scan-outline', T.slate],
  '🧬': ['git-merge-outline', T.violet], '🦠': ['bug-outline', T.green], '🧪': ['flask-outline', T.violet],
  '🤧': ['thermometer-outline', T.amber], '🌡️': ['thermometer-outline', T.red], '💀': ['skull-outline', T.slate],
  '🤰': ['woman-outline', T.pink], '🫃': ['man-outline', T.blue], '👶': ['happy-outline', T.pink],
  '🧒': ['person-outline', T.teal], '👨': ['man-outline', T.blue], '👴': ['person-outline', T.slate],
  '🧓': ['person-outline', T.slate], '💅': ['color-palette-outline', T.pink], '🧴': ['flask-outline', T.teal],
  '🎀': ['ribbon-outline', T.pink], '🛡️': ['shield-checkmark-outline', T.green], '🚭': ['ban-outline', T.red],
  '🍷': ['wine-outline', T.purple], '📵': ['phone-portrait-outline', T.slate], '🪫': ['battery-dead-outline', T.amber],
  '🔋': ['battery-charging-outline', T.green], '⚡': ['flash-outline', T.amber], '⚡️': ['flash-outline', T.amber],
  '🔥': ['flame-outline', T.orange], '💤': ['moon-outline', T.indigo], '🛌': ['bed-outline', T.indigo],
  '🛏️': ['bed-outline', T.indigo], '🌙': ['moon-outline', T.indigo], '🌓': ['moon-outline', T.indigo],
  '🌃': ['moon-outline', T.indigo], '⏰': ['alarm-outline', T.amber], '⏱': ['stopwatch-outline', T.blue],
  '⏱️': ['stopwatch-outline', T.blue], '⏳': ['hourglass-outline', T.amber], '🕐': ['time-outline', T.slate],
  '⌚': ['watch-outline', T.slate],
  // movement
  '🏃': ['walk-outline', T.orange], '🏃‍♂️': ['walk-outline', T.orange], '🏃‍♀️': ['walk-outline', T.orange],
  '🚶': ['walk-outline', T.green], '🏋️': ['barbell-outline', T.orange], '🏋️‍♀️': ['barbell-outline', T.orange],
  '🤸': ['body-outline', T.pink], '🤸‍♀️': ['body-outline', T.pink], '🧗': ['trending-up-outline', T.orange],
  '🚴': ['bicycle-outline', T.blue], '🚴‍♀️': ['bicycle-outline', T.blue], '🏊': ['water-outline', T.blue],
  '🏊‍♀️': ['water-outline', T.blue], '🥋': ['shield-outline', T.red], '⛸️': ['snow-outline', T.blue],
  '🤿': ['boat-outline', T.teal], '🎾': ['tennisball-outline', T.lime], '🪑': ['square-outline', T.slate],
  '💺': ['square-outline', T.slate], '🛤️': ['trail-sign-outline', T.green], '🏔️': ['triangle-outline', T.slate],
  '🧊': ['snow-outline', T.blue], '❄️': ['snow-outline', T.blue], '✈️': ['airplane-outline', T.blue],
  // food & drink
  '🥗': ['leaf-outline', T.green], '🥩': ['restaurant-outline', T.red], '🌾': ['nutrition-outline', T.amber],
  '🥑': ['nutrition-outline', T.green], '🍽️': ['restaurant-outline', T.amber], '🍎': ['nutrition-outline', T.red],
  '🍚': ['restaurant-outline', T.slate], '🐟': ['fish-outline', T.blue], '🍔': ['fast-food-outline', T.orange],
  '🫘': ['nutrition-outline', T.amber], '🧂': ['restaurant-outline', T.slate], '🍵': ['cafe-outline', T.green],
  '☕': ['cafe-outline', T.amber], '🥤': ['beer-outline', T.orange], '🧃': ['beer-outline', T.orange],
  '🥛': ['water-outline', T.blue], '💧': ['water-outline', T.blue], '🍉': ['nutrition-outline', T.pink],
  '🥕': ['nutrition-outline', T.orange], '🍊': ['nutrition-outline', T.orange], '🥬': ['leaf-outline', T.green],
  '🍄': ['nutrition-outline', T.amber], '🍃': ['leaf-outline', T.green], '🌿': ['leaf-outline', T.green],
  '🌱': ['leaf-outline', T.lime], '🪴': ['leaf-outline', T.green], '🌵': ['leaf-outline', T.green],
  // nature & light
  '☀️': ['sunny-outline', T.amber], '🌞': ['sunny-outline', T.amber], '🌅': ['partly-sunny-outline', T.orange],
  '🌤️': ['partly-sunny-outline', T.amber], '🔆': ['sunny-outline', T.amber], '🌸': ['flower-outline', T.pink],
  '🌺': ['flower-outline', T.pink], '🌻': ['flower-outline', T.gold], '🌼': ['flower-outline', T.gold],
  '🌷': ['flower-outline', T.pink], '💐': ['flower-outline', T.pink], '🦋': ['sparkles-outline', T.violet],
  '🌈': ['color-filter-outline', T.violet], '🌊': ['water-outline', T.blue], '🏝️': ['sunny-outline', T.teal],
  '🪸': ['fish-outline', T.pink], '🦚': ['color-palette-outline', T.teal], '🌋': ['flame-outline', T.red],
  '🪐': ['planet-outline', T.violet], '☄️': ['rocket-outline', T.orange], '🌠': ['star-outline', T.gold],
  '🌟': ['star-outline', T.gold], '⭐': ['star-outline', T.gold], '✨': ['sparkles-outline', T.gold],
  '💫': ['sparkles-outline', T.gold], '🌐': ['globe-outline', T.blue], '🏡': ['home-outline', T.green],
  '🕯️': ['flame-outline', T.amber],
  // achievement & feedback
  '🎉': ['sparkles-outline', T.pink], '🏆': ['trophy-outline', T.gold], '🎁': ['gift-outline', T.pink],
  '💎': ['diamond-outline', T.blue], '✅': ['checkmark-circle-outline', T.green], '❌': ['close-circle-outline', T.red],
  '🚫': ['ban-outline', T.red], '⚠️': ['warning-outline', T.amber], '💡': ['bulb-outline', T.gold],
  '🔒': ['lock-closed-outline', T.slate], '🔔': ['notifications-outline', T.amber], '👋': ['hand-right-outline', T.amber],
  '✋': ['hand-left-outline', T.amber], '👆': ['hand-left-outline', T.blue], '🪄': ['color-wand-outline', T.violet],
  '🪩': ['disc-outline', T.violet], '🎤': ['mic-outline', T.pink], '🎵': ['musical-notes-outline', T.violet],
  '🎧': ['headset-outline', T.violet], '🎨': ['color-palette-outline', T.pink], '🎛️': ['options-outline', T.slate],
  '🔭': ['telescope-outline', T.violet], '🤖': ['hardware-chip-outline', T.violet],
  // data & admin
  '📊': ['bar-chart-outline', T.blue], '📈': ['trending-up-outline', T.green], '📋': ['clipboard-outline', T.slate],
  '📚': ['library-outline', T.violet], '📖': ['book-outline', T.violet], '📝': ['create-outline', T.blue],
  '✏️': ['pencil-outline', T.blue], '📅': ['calendar-outline', T.blue], '🔢': ['keypad-outline', T.slate],
  '🔟': ['keypad-outline', T.slate], '🧮': ['calculator-outline', T.slate], '📏': ['resize-outline', T.slate],
  '📐': ['shapes-outline', T.slate], '⚖️': ['scale-outline', T.slate], '📤': ['share-outline', T.blue],
  '📞': ['call-outline', T.green], '📧': ['mail-outline', T.blue], '📱': ['phone-portrait-outline', T.slate],
  '📸': ['camera-outline', T.slate], '🔗': ['link-outline', T.blue], '🗑️': ['trash-outline', T.red],
  '🔄': ['refresh-outline', T.teal], '🔀': ['shuffle-outline', T.teal], '🔷': ['diamond-outline', T.blue],
  '🚽': ['water-outline', T.slate],
};

export type EmojiIconInfo = { icon: IoniconName; color: string };

export function emojiToIcon(emoji?: string | null): EmojiIconInfo | null {
  if (!emoji) return null;
  const key = emoji.trim();
  const hit = MAP[key] ?? MAP[key.replace(/\uFE0F/g, '')] ?? MAP[`${key}\uFE0F`];
  return hit ? { icon: hit[0], color: hit[1] } : null;
}

/** Emoji glyphs (incl. ZWJ sequences, skin tones and variation selectors). */
export const EMOJI_RE =
  /(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}\u{231A}\u{231B}\u{23E9}-\u{23FA}](?:\uFE0F)?(?:\u200D[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}](?:\uFE0F)?)*[\u{1F3FB}-\u{1F3FF}]?)/gu;

/** Remove emoji from user-facing text ("Great job 🎉" → "Great job"). Keeps ✓ ✗ and arrows. */
export function stripEmoji(text: string): string {
  return text
    .replace(EMOJI_RE, (m) => (/^[\u2713\u2717\u2715\u2194\u2B06\u2726]$/.test(m) ? m : ''))
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([.,!?:;])/g, '$1')
    .trim();
}
