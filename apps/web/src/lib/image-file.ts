// A picture before it is sent (openspec: media-storage, Formats reçus, Réduction par le navigateur): its format read
// from its first bytes (the rule the server applies), and a still picture larger than 4096 px reduced to 4096 px in the
// panel, written again in WebP (JPEG for a JPEG photo, PNG otherwise, where the browser can't write WebP). An
// animation is never written again (it would lose its pictures), nor a HEIC (Chrome and Firefox can't read it: the
// server does), nor what the browser can't read: they go as they are, the server converting everything.
import { IMAGE_ERRORS, LIMITS, sniffImage, unsupportedFormat, type SniffedImage } from '@slopesque/shared';

export const MAX_SIDE = 4096;
const QUALITY = 0.92;

/** A file's format, from its first bytes (64 kB: an animated PNG says so before its pictures). */
export async function sniffFile(file: Blob): Promise<SniffedImage> {
  return sniffImage(new Uint8Array(await file.slice(0, 65_536).arrayBuffer()));
}

/** Why this file can't be sent as a picture (its format), or null. */
export function refusal(s: SniffedImage): string | null {
  if (!s) return "Ce fichier n'est pas une image : seules les images peuvent être envoyées.";
  return 'refused' in s ? unsupportedFormat(s.refused) : null;
}
/** A file too heavy to send, even reduced. */
export const tooBig = (file: Blob) => (file.size > LIMITS.maxUploadBytes ? IMAGE_ERRORS.tooBig : null);

/** The file to send: a still picture above MAX_SIDE reduced to it; anything else as it is. */
export async function reduceImage(file: Blob, sniffed: SniffedImage): Promise<Blob> {
  if (!sniffed || 'refused' in sniffed || sniffed.animated || sniffed.format === 'heic') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file); // turned by its EXIF orientation, as the server would
  } catch {
    return file; // a format the browser can't read (TIFF): the server's
  }
  try {
    const k = MAX_SIDE / Math.max(bitmap.width, bitmap.height);
    if (k >= 1) return file;
    const width = Math.max(1, Math.round(bitmap.width * k)),
      height = Math.max(1, Math.round(bitmap.height * k));
    const small = await createImageBitmap(bitmap, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d')?.drawImage(small, 0, 0);
    small.close();
    const webp = await canvas.convertToBlob({ type: 'image/webp', quality: QUALITY });
    if (webp.type === 'image/webp') return webp;
    return await canvas.convertToBlob(
      sniffed.format === 'jpeg' ? { type: 'image/jpeg', quality: QUALITY } : { type: 'image/png' },
    );
  } catch {
    return file; // too large for this browser's canvas: the server reduces it
  } finally {
    bitmap.close();
  }
}

/** The picture of a paste in the chat's field (openspec: chat-activity, Coller une image dans le champ): its first
 *  file, unless the clipboard holds text too (a spreadsheet's cells come with their picture: the text is pasted). */
export function pastedFile(data: { files: ArrayLike<File>; getData(type: string): string }): File | null {
  if (!data.files.length || data.getData('text/plain').trim()) return null;
  return data.files[0] ?? null;
}
