// The canvas formats (the user's list): « Libre » grows with its content, the others keep their size. The card
// formats come from the decks' card shapes (×8, as the decks app renders them). An animated project caps every
// format to the animation's side (800 px), its ratio kept.
import { CARD_SHAPES } from '@slopesque/shared';
import { MAX_SIDE, type AnimLimits } from './profile.js';
import type { FormatKey } from './types.js';

export interface FormatDef {
  key: FormatKey;
  width: number;
  height: number;
  /** « Libre »: the canvas grows to hold its content, up to the profile's side. */
  grows: boolean;
}

/** The card formats' resolution: the card shape's units × 8 (trump 424 × 616, back 480 × 672). */
export const CARD_SCALE = 8;

const card = (key: 'trump' | 'back'): FormatDef => ({
  key,
  width: CARD_SHAPES[key].w * CARD_SCALE,
  height: CARD_SHAPES[key].h * CARD_SCALE,
  grows: false,
});

export const FORMATS: Readonly<Record<FormatKey, FormatDef>> = {
  free: { key: 'free', width: 1024, height: 768, grows: true },
  square: { key: 'square', width: 1024, height: 1024, grows: false },
  wide: { key: 'wide', width: 1280, height: 720, grows: false },
  sticker: { key: 'sticker', width: 320, height: 320, grows: false },
  emoji: { key: 'emoji', width: 128, height: 128, grows: false },
  trump: card('trump'),
  back: card('back'),
};

export interface Size {
  width: number;
  height: number;
}

/** A size scaled down (never up) so that its longest side is at most `side`, its ratio kept, in whole pixels. */
export function fitSide(size: Size, side: number): Size {
  const k = Math.min(1, side / Math.max(size.width, size.height));
  return { width: Math.max(1, Math.round(size.width * k)), height: Math.max(1, Math.round(size.height * k)) };
}

/** A new canvas' size: the format's, capped to the animation's side when animated (Carré 800 × 800…). */
export function formatSize(key: FormatKey, animation: AnimLimits | null): Size {
  const f = FORMATS[key];
  return fitSide(f, animation ? animation.side : MAX_SIDE);
}
