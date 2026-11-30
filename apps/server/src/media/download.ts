// A stored picture as a download (openspec: media-storage, Télécharger une image): the WebP as kept, a still picture
// converted to PNG, an animated one to a standard GIF (LIMITS.gifFrames pictures at most: a longer one takes too
// long, openspec add-image-viewer); refused in clear otherwise. Orientation as stored. A conversion
// is kept a few minutes in memory (a GIF of a long animation takes seconds: the same meme downloaded by several
// players, or twice, is converted once; two asks at the same time share the one conversion).
import sharp from 'sharp';
import { LIMITS, MINUTE } from '@slopesque/shared';
import { UserError } from '../errors.js';

export type DownloadAs = 'webp' | 'png' | 'gif';
export const DOWNLOAD_TYPES: Record<DownloadAs, string> = { webp: 'image/webp', png: 'image/png', gif: 'image/gif' };

/** The format asked (`?as=`), or why not. */
export function downloadAs(as: unknown): DownloadAs {
  if (as === 'webp' || as === 'png' || as === 'gif') return as;
  throw new UserError('Format de téléchargement inconnu : webp, png ou gif.');
}

/** The stored WebP converted to PNG (still) or GIF (animated). */
export async function convertDownload(webp: Buffer, as: 'png' | 'gif'): Promise<Buffer> {
  const pages = (await sharp(webp).metadata()).pages ?? 1;
  if (as === 'png') {
    if (pages > 1) throw new UserError('Cette image est animée : télécharge-la en GIF ou en WebP.');
    return sharp(webp).png().toBuffer();
  }
  if (pages < 2) throw new UserError("Cette image n'est pas animée : télécharge-la en PNG ou en WebP.");
  if (pages > LIMITS.gifFrames)
    throw new UserError(
      `Animation trop longue pour un GIF (${pages} images, ${LIMITS.gifFrames} au plus) : télécharge-la en WebP.`,
    );
  // the fastest palette, no dithering: a download waits on it (about 60 ms a picture on one core)
  return sharp(webp, { animated: true }).gif({ effort: 1, dither: 0 }).toBuffer();
}

const KEEP_MS = 10 * MINUTE;
const KEEP_BYTES = 64 * 1024 * 1024;

/** The conversions of the last minutes, in memory (64 MB at most, the oldest dropped first). */
export class DownloadCache {
  private readonly kept = new Map<string, { at: number; body: Promise<Buffer>; bytes: number }>();

  get(key: string, make: () => Promise<Buffer>): Promise<Buffer> {
    const now = Date.now();
    for (const [k, v] of this.kept) if (v.at + KEEP_MS < now) this.kept.delete(k);
    const hit = this.kept.get(key);
    if (hit) return hit.body;
    const entry = { at: now, bytes: 0, body: make() };
    this.kept.set(key, entry);
    entry.body.then(
      b => {
        entry.bytes = b.length;
        let total = 0;
        for (const v of this.kept.values()) total += v.bytes;
        for (const [k, v] of this.kept) {
          if (total <= KEEP_BYTES) break;
          total -= v.bytes;
          this.kept.delete(k);
        }
      },
      () => this.kept.delete(key), // a refusal or a failure is never kept
    );
    return entry.body;
  }
}
