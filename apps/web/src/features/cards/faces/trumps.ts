// A trump's shapes (no DOM): its default dressing (an emoji on a gradient of its own), its number, the white box of
// its corners. TrumpCard draws them; the Paquets de cartes app frames a picture inside the same box.

/** The default dressing of the trumps: an emoji each (0: the Excuse, the jester). */
export const TRUMP_EMOJI = [
  '🤡',
  '🐣',
  '🎈',
  '🎨',
  '🎻',
  '🎪',
  '🌻',
  '🚲',
  '⛵',
  '🏰',
  '🎡',
  '🌋',
  '🐉',
  '🦁',
  '🦅',
  '🌙',
  '🔥',
  '⭐',
  '🌊',
  '☀️',
  '🌈',
  '👑',
];
export const trumpLabel = (n: number) => (n === 0 ? '★' : String(n));
/** The two colours of a trump's default background (a diagonal gradient), different for each. */
export const trumpColors = (n: number) => {
  const hue = (210 + n * 17) % 360;
  return [`hsl(${hue} 70% 80%)`, `hsl(${(hue + 40) % 360} 55% 52%)`] as const;
};

// A trump's picture inside a white inner border (I from the edge); the number's box, top left (the bottom-right one is
// the same, turned): W × H from the inner border, its free corner rounded (R), concave curves (F) where it meets the
// border, so that the white flows from the border.
export const INSET = 3.5;
const I = INSET,
  W = 16,
  H = 17,
  R = 5,
  F = 4;
export const CORNER_BOX = `M${I} ${I}H${I + W + F}A${F} ${F} 0 0 0 ${I + W} ${I + F}V${I + H - R}A${R} ${R} 0 0 1 ${I + W - R} ${I + H}H${I + F}A${F} ${F} 0 0 0 ${I} ${I + H + F}Z`;
/** The number's place in its box. */
export const CORNER_TEXT = { x: I + W / 2, y: I + H / 2 + 0.5 };
