// A picture before it is sent (openspec: media-storage, Formats reçus, Réduction par le navigateur): its format read
// from its first bytes (the rule the server applies), and a still picture larger than 4096 px reduced to 4096 px in the
// panel, written again in WebP (JPEG for a JPEG photo, PNG otherwise, where the browser can't write WebP). Past the
// server's 50 MB, a still picture the browser reads is compressed on the device first — its quality, then its size,
// lowered step by step until it fits (update-image-formats, decision 12) —; only what can't be (an animation, a HEIC,
// what the browser can't read, still too heavy at the last step) is refused for its weight. An animation is never
// written again (it would lose its pictures), nor a HEIC (Chrome and Firefox can't read it: the server does), nor what
// the browser can't read: they go as they are, the server converting everything.
import { IMAGE_ERRORS, LIMITS, sniffImage, unsupportedFormat, type SniffedImage } from '@slopesque/shared';

export const MAX_SIDE = 4096;
const LIMIT = LIMITS.maxUploadBytes,
  MB = 1024 * 1024;
/** The compression past the limit, step by step: the side's scale (of its size after MAX_SIDE) and the quality; the
 *  first step is the reduction alone. */
export const STEPS: readonly (readonly [scale: number, quality: number])[] = [
  [1, 0.92],
  [1, 0.8],
  [0.75, 0.75],
  [0.5, 0.7],
  [0.35, 0.7],
  [0.25, 0.65],
];

/** A file's format, from its first bytes (64 kB: an animated PNG says so before its pictures). */
export async function sniffFile(file: Blob): Promise<SniffedImage> {
  return sniffImage(new Uint8Array(await file.slice(0, 65_536).arrayBuffer()));
}

/** Why this file can't be sent as a picture (its format), or null. */
export function refusal(s: SniffedImage): string | null {
  if (!s) return "Ce fichier n'est pas une image : seules les images peuvent être envoyées.";
  return 'refused' in s ? unsupportedFormat(s.refused) : null;
}
/** Light enough for the server (LIMITS.maxUploadBytes). */
export const fits = (b: Blob) => b.size <= LIMIT;
/** A picture refused for its weight: the file chosen's, in MB rounded up (never « 50 Mo » for a file above them). */
export const heavyRefusal = (bytes: number) =>
  `Image trop lourde (${Math.ceil(bytes / MB)} Mo) : elle n'a pas pu être allégée sous ${LIMIT / MB} Mo.`;
/** Past the limit, and nothing can lighten it on the device (an animation, a HEIC): refused at once, its weight said. */
export const heavyAsItIs = (file: Blob, s: SniffedImage) =>
  !fits(file) && !!s && !('refused' in s) && (s.animated || s.format === 'heic') ? heavyRefusal(file.size) : null;

/** The file to send: a still picture above MAX_SIDE reduced to it, one above the limit compressed until it fits (the
 *  original back when no step does: refused by the caller); anything else as it is. */
export async function reduceImage(file: Blob, sniffed: SniffedImage): Promise<Blob> {
  if (!sniffed || 'refused' in sniffed || sniffed.animated || sniffed.format === 'heic') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file); // turned by its EXIF orientation, as the server would
  } catch {
    return file; // a format the browser can't read (TIFF): the server's
  }
  try {
    const k = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (k === 1 && fits(file)) return file;
    for (const [scale, quality] of STEPS) {
      const out = await encode(bitmap, k * scale, quality, sniffed.format === 'jpeg');
      if (fits(out)) return out;
    }
    return file;
  } catch {
    return file; // too large for this browser's canvas: the server reduces it, or the caller refuses it
  } finally {
    bitmap.close();
  }
}

/** The picture at `k` of its size, in WebP at `quality` (JPEG for a JPEG photo, PNG otherwise, without WebP). */
async function encode(bitmap: ImageBitmap, k: number, quality: number, jpeg: boolean) {
  const width = Math.max(1, Math.round(bitmap.width * k)),
    height = Math.max(1, Math.round(bitmap.height * k));
  const small = await createImageBitmap(bitmap, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d')?.drawImage(small, 0, 0);
  small.close();
  const webp = await canvas.convertToBlob({ type: 'image/webp', quality });
  if (webp.type === 'image/webp') return webp;
  return canvas.convertToBlob(jpeg ? { type: 'image/jpeg', quality } : { type: 'image/png' });
}

/** The picture of a paste in the chat's field (openspec: chat-activity, Coller une image dans le champ): its first
 *  file, unless the clipboard holds text too (a spreadsheet's cells come with their picture: the text is pasted). */
export function pastedFile(data: { files: ArrayLike<File>; getData(type: string): string }): File | null {
  if (!data.files.length || data.getData('text/plain').trim()) return null;
  return data.files[0] ?? null;
}

/** A file chosen to become a picture: its object URL, its size, whether it moves, or why it can't be sent. */
export interface Picked {
  file: File;
  url: string;
  w: number;
  h: number;
  /** The browser shows it (a HEIC or a TIFF can't be: sent as it is, the server reads it). */
  preview: boolean;
  /** A GIF, an animated WebP or PNG: it stays one. */
  animated: boolean;
  error: string;
}

/** A file read as a picture (its format from its bytes, its size), or why it can't be one — past 50 MB, an animation
 *  or a picture the browser can't show is refused at once (nothing can lighten it: update-image-formats). */
export async function readPicture(file: File): Promise<Picked> {
  const url = URL.createObjectURL(file);
  const sniffed = await sniffFile(file);
  const refused = refusal(sniffed) ?? heavyAsItIs(file, sniffed); // too heavy, and nothing could lighten it
  const none = { file, url, w: 0, h: 0, preview: false, animated: false };
  if (refused || !sniffed || 'refused' in sniffed) return { ...none, error: refused ?? '' };
  const animated = sniffed.animated;
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    // a format the browser can't show goes without its preview; any other, unreadable, is broken
    // (too heavy, it can't be lightened either: refused for its weight)
    const unseen = sniffed.format === 'heic' || sniffed.format === 'tiff';
    const error = !unseen ? IMAGE_ERRORS.unreadable : fits(file) ? '' : heavyRefusal(file.size);
    return { ...none, animated, error };
  }
  return { file, url, w: img.naturalWidth, h: img.naturalHeight, preview: true, animated, error: '' };
}
