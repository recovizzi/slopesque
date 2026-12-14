// A book's file judged by its bytes (T-193), never by its name nor the type a client announced: a texture is a WebP
// (`RIFF….WEBP`, then read by sharp: a side of 4096 px at most), a sound an MP3 (an ID3 tag, or an MPEG audio frame's
// header). Anything else — an HTML page, a script, another picture — is refused.
import sharp, { type Metadata } from 'sharp';
import { BOOK_UPLOAD } from '@slopesque/shared';
import { UserError } from '../errors.js';

export const BYTES_ERRORS = {
  texture: "Texture refusée : ce n'est pas une image WebP.",
  side: `Texture refusée : plus de ${BOOK_UPLOAD.maxSide} px de côté.`,
  audio: "Son refusé : ce n'est pas un MP3.",
} as const;

/** The signature of a WebP file: `RIFF`, its size, `WEBP`. */
export const isWebp = (b: Buffer) =>
  b.length >= 16 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP';

/** An MP3: an ID3v2 tag first, or an MPEG audio frame's header (11 sync bits, then no reserved version, layer, bit
 *  rate nor sampling rate). */
export function isMp3(b: Buffer): boolean {
  if (b.length < 4) return false;
  if (b.toString('latin1', 0, 3) === 'ID3') return b[3]! >= 2 && b[3]! <= 4;
  const [a, c, d] = [b[0]!, b[1]!, b[2]!];
  const version = (c >> 3) & 3,
    layer = (c >> 1) & 3,
    rate = d >> 4,
    sampling = (d >> 2) & 3;
  return a === 0xff && (c & 0xe0) === 0xe0 && version !== 1 && layer !== 0 && rate !== 15 && sampling !== 3;
}

/** A texture read through: its size, or the reason it is refused (UserError). */
export async function checkTexture(body: Buffer): Promise<{ w: number; h: number }> {
  if (!isWebp(body)) throw new UserError(BYTES_ERRORS.texture);
  let m: Metadata;
  try {
    m = await sharp(body).metadata();
  } catch {
    throw new UserError(BYTES_ERRORS.texture);
  }
  if (m.format !== 'webp' || !m.width || !m.height) throw new UserError(BYTES_ERRORS.texture);
  if (Math.max(m.width, m.height) > BOOK_UPLOAD.maxSide) throw new UserError(BYTES_ERRORS.side);
  return { w: m.width, h: m.height };
}

export function checkAudio(body: Buffer) {
  if (!isMp3(body)) throw new UserError(BYTES_ERRORS.audio);
}
