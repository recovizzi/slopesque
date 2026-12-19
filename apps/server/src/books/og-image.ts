// A published book's pictures made by the server from the cover's texture, whole on the colour behind the book
// (`stageColour`: the page's `theme-color` too). Its link preview picture (F-136, T-187): 1200 × 630 JPEG, read by link
// previews: served cross-origin, cached a day, at most OG_MAX_BYTES (WhatsApp shows none above 600 KB) — a very
// detailed cover is encoded again at a lower quality until it fits, and smoothed before the lowest one if it still
// does not. Its cover's thumbnail (the card of the book in Slopesque's chat): a small square WebP.
import sharp from 'sharp';
import { stageColour, type Presentation } from '@slopesque/book';

const OG_SIZE = { w: 1200, h: 630 } as const;
/** The preview picture's weight at most. */
export const OG_MAX_BYTES = 550_000;
/** The qualities tried in turn: the first is the usual one. */
export const OG_QUALITIES = [85, 75, 65, 55, 45, 35] as const;

/** The cover's thumbnail's side, in pixels: the chat's card shows it at 76 CSS pixels, twice that on a dense screen. */
export const COVER_SIDE = 160;

export async function coverThumbnail(cover: Buffer, presentation: Presentation): Promise<Buffer> {
  const background = stageColour(presentation);
  return sharp(cover)
    .resize(COVER_SIDE, COVER_SIDE, { fit: 'contain', background })
    .flatten({ background })
    .webp({ quality: 80 })
    .toBuffer();
}

export async function ogImage(cover: Buffer, presentation: Presentation): Promise<Buffer> {
  const background = stageColour(presentation);
  const { data, info } = await sharp(cover)
    .resize(OG_SIZE.w, OG_SIZE.h, { fit: 'contain', background })
    .flatten({ background })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const raw = { raw: { width: info.width, height: info.height, channels: info.channels } };
  for (const quality of OG_QUALITIES) {
    const jpeg = await sharp(data, raw).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (jpeg.length <= OG_MAX_BYTES) return jpeg;
  }
  return sharp(data, raw)
    .blur(1)
    .jpeg({ quality: OG_QUALITIES.at(-1), mozjpeg: true })
    .toBuffer();
}
