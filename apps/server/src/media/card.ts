// A card's picture (openspec: add-decks-app, Image d'une carte): at the exact shape of the card (the inside of a trump,
// a whole back: CARD_SHAPES), cut to its frame — a still picture arrives framed by the panel; an animation arrives
// whole with its frame (the browser can't write one), cut here picture by picture —, in two versions (table, large)
// and, for an animation, its first picture still (shown under « réduire les animations »). An animation keeps its
// first CARD_FRAMES pictures and CARD_MS at most.
import sharp from 'sharp';
import { CARD_SHAPES, type CardCrop, type CardShape } from '@slopesque/shared';
import { convert, type Converted } from './convert.js';
import { decode, type Decoded } from './decode.js';
import { CARD_DECODE_SIDE, CARD_FRAMES, CARD_MS, CARD_TARGETS, MAX_PIXELS, type Target } from './formats.js';

/** What an upload ticket says of a card's picture: its shape, an animation's frame (null: the picture is the frame). */
export interface CardJob {
  shape: CardShape;
  crop: CardCrop | null;
}
export interface CardVersions {
  table: Converted;
  large: Converted;
  /** An animation's first picture (null: a still picture). */
  still: Converted | null;
}

/** The frame in pixels of a picture of this size: inside it, at least 1 × 1. */
export function cropRect(c: CardCrop, width: number, height: number) {
  const left = Math.min(width - 1, Math.max(0, Math.round(c.x * width))),
    top = Math.min(height - 1, Math.max(0, Math.round(c.y * height)));
  return {
    left,
    top,
    width: Math.max(1, Math.min(width - left, Math.round(c.w * width))),
    height: Math.max(1, Math.min(height - top, Math.round(c.h * height))),
  };
}

/** The same picture cut to its frame (none: as it is). */
function framed(d: Decoded, crop: CardCrop | null): Decoded {
  if (!crop) return d;
  const r = cropRect(crop, d.made.width, d.made.height);
  const size = { width: r.width, height: r.height };
  return { ...d, ...size, made: size, make: () => d.make().extract(r) };
}

/** A card's versions from the file received. */
export async function cardVersions(body: Buffer, job: CardJob, heic: boolean): Promise<CardVersions> {
  const src = await decode(body, {
    heic,
    animated: true,
    side: CARD_DECODE_SIDE,
    square: false,
    cut: { frames: CARD_FRAMES, ms: CARD_MS },
  });
  const cover = CARD_SHAPES[job.shape];
  const target = (t: (typeof CARD_TARGETS)[keyof typeof CARD_TARGETS], animated: boolean): Target => ({
    side: t.side,
    quality: t.quality,
    maxBytes: animated ? t.animatedBytes : t.maxBytes,
    animated,
    cover,
  });
  const cut = framed(src, job.crop);
  const table = await convert(cut, target(CARD_TARGETS.table, src.animated));
  const large = await convert(cut, target(CARD_TARGETS.large, src.animated));
  if (!src.animated) return { table, large, still: null };
  const first: Decoded = {
    ...src,
    animated: false,
    frames: 1,
    make: () => sharp(body, { pages: 1, limitInputPixels: MAX_PIXELS, failOn: 'none' }).rotate(),
  };
  return { table, large, still: await convert(framed(first, job.crop), target(CARD_TARGETS.table, false)) };
}
