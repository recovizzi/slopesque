// A decoded picture converted to the WebP of a target (openspec: media-storage, Formats d'image): quality first (by
// 10, down to MIN_QUALITY; straight to it when a try weighs more than twice the aim), then the size (by 80 % at least,
// more when the last try says the picture is far from its aim: the weight follows the pixels), at most SIZE_STEPS
// sizes. It never refuses: past the last step, the last try is kept, a little heavier than aimed (a huge noisy
// picture). The size steps start from the picture's own size, never from a larger one it does not have.
import type { OutputInfo } from 'sharp';
import type { Decoded } from './decode.js';
import { MIN_QUALITY, SIZE_STEPS, type Target } from './formats.js';

export interface Converted {
  data: Buffer;
  width: number;
  /** One picture's height (an animation's too). */
  height: number;
  /** The quality it was written at (the target's own: no loss beyond the first try). */
  quality: number;
  animated: boolean;
  /** Its pictures (as decoded: the conversion keeps them all). */
  frames: number;
  /** How many encodings it took. */
  tries: number;
}

/** The picture as the target wants it (`cover`: at its exact shape, the picture cut to it). */
export async function convert(src: Decoded, t: Target): Promise<Converted> {
  let side = t.square || t.cover ? t.side : Math.min(t.side, Math.max(src.width, src.height));
  let quality = t.quality,
    tries = 0;
  for (let step = 0; ;) {
    const img = src.make();
    const { data, info } = await (
      t.cover
        ? img.resize(side, Math.max(1, Math.round((side * t.cover.h) / t.cover.w)), {
            fit: 'cover',
            position: 'centre',
          })
        : t.square
          ? img.resize(side, side, { fit: 'cover', position: 'centre' })
          : img.resize(side, side, { fit: 'inside', withoutEnlargement: true })
    )
      // an animation: a lighter effort (every one of its pictures is encoded at each try)
      .webp({ quality, effort: src.animated ? 2 : 4, ...(src.animated ? src.timing : undefined) })
      .toBuffer({ resolveWithObject: true });
    tries++;
    if (data.length <= t.maxBytes || (quality === MIN_QUALITY && ++step >= SIZE_STEPS))
      return done(data, info, quality, src, tries);
    if (quality > MIN_QUALITY)
      quality = data.length > 2 * t.maxBytes ? MIN_QUALITY : Math.max(MIN_QUALITY, quality - 10);
    else
      side = Math.max(16, Math.round(side * Math.min(0.8, Math.max(0.5, 0.9 * Math.sqrt(t.maxBytes / data.length)))));
  }
}

const done = (data: Buffer, info: OutputInfo, quality: number, src: Decoded, tries: number): Converted => ({
  data,
  width: info.width,
  height: info.pageHeight ?? info.height,
  quality,
  animated: src.animated,
  frames: src.frames,
  tries,
});

/** Does this version show the picture whole: its own size, at the target's first quality (a chat image needs no
 *  large version then)? */
export const whole = (c: Converted, src: Decoded, t: Target) =>
  c.width === src.width && c.height === src.height && c.quality === t.quality;
