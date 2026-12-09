// What each usage keeps of a picture (openspec: media-storage, Formats d'image): WebP only, its longest side in pixels
// (the photo: a square cut in the middle), the starting quality and the weight aimed at — small things light, a chat
// image in two versions: the one shown in the chat, and the large one for the image viewer. The targets come from
// scripts/bench-images.mjs (update-image-formats, design.md).
import { USAGE_LIMITS } from '@slopesque/shared/usage-limits';

export type Usage = 'emoji' | 'sticker' | 'photo' | 'chat' | 'poll' | 'card' | 'preview' | 'proposal';
/** In the chat's bucket, 7 days after their last sending: the sweep deletes them then, whatever shows them. */
export const EXPIRING: readonly Usage[] = ['chat', 'preview'];
/** Kept by the sweep while their expiry is ahead, even when nothing shows them: a poll's while its poll lasts, a card's
 *  freed (a deal keeps it), a proposition's draft image. */
export const HELD_TO_EXPIRY: readonly Usage[] = ['poll', 'card', 'proposal'];
export interface Target {
  side: number;
  square?: boolean;
  quality: number;
  maxBytes: number;
  /** An animation stays one (a GIF, an animated WebP); otherwise only its first picture is kept. */
  animated: boolean;
  /** Its exact shape (`side`: its width), the picture covering it (a card's); else `side` bounds its longest side. */
  cover?: { w: number; h: number };
}

export const FORMATS: Record<Exclude<Usage, 'card'>, Target> = {
  emoji: { ...USAGE_LIMITS.emoji, quality: 80, animated: true },
  photo: { side: 256, square: true, quality: 78, maxBytes: 32_000, animated: false },
  sticker: { ...USAGE_LIMITS.sticker, quality: 82, animated: true },
  poll: { ...USAGE_LIMITS.poll, quality: 80, animated: true },
  preview: { side: 480, quality: 72, maxBytes: 60_000, animated: true },
  chat: { ...USAGE_LIMITS.chat, quality: 80, animated: true },
  proposal: { ...USAGE_LIMITS.proposal, quality: 80, animated: true }, // the chat's format (add-proposals-app)
};
/** A chat image's large version, for the viewer (none when the chat's version already shows it whole). */
export const CHAT_FULL: Target = { side: 2048, quality: 82, maxBytes: 700_000, animated: true };

/** A card's picture (openspec: add-decks-app, Image d'une carte), at the exact shape of the card (CARD_SHAPES): its
 *  table version (/media/:id), its large one (/full), and an animation's first picture (/still); an animation's weights
 *  apart. An animation keeps CARD_FRAMES pictures and CARD_MS at most. */
export const CARD_TARGETS = {
  table: { side: 160, quality: 72, maxBytes: 12_000, animatedBytes: 80_000 },
  large: { side: 400, quality: 78, maxBytes: 40_000, animatedBytes: 250_000 },
} as const;
export const CARD_FRAMES = 64;
export const CARD_MS = 8_000;
/** A card's picture is first decoded at most this large (a still one arrives framed at 400 px). */
export const CARD_DECODE_SIDE = 1600;

/** At most 100 megapixels decoded (all the pictures of an animation together): a « bomb » is refused, not decoded. */
export const MAX_PIXELS = 100_000_000;
/** An animated PNG's frames are composed in memory, in JavaScript (apng.ts): 25 megapixels at most, its canvas times
 *  its frames kept (100 MB of pixels); beyond MAX_PIXELS it is a « bomb », unreadable, and short of it too big. */
export const APNG_MAX_PIXELS = 25_000_000;
export const APNG_TOO_BIG = "Animation PNG trop grande : réduis sa taille ou son nombre d'images.";
/** Pictures converted at once (MediaService.store); the others wait their turn. */
export const CONVERSIONS_AT_ONCE = 2;
/** The quality goes down by 10 to this, then the size by 80 % (six sizes at most): never an upload refused. */
export const MIN_QUALITY = 40;
export const SIZE_STEPS = 6;
