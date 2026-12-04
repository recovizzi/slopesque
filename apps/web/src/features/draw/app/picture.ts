// A picture at Dessin's door (openspec add-draw-app, « Partir d'une image », « Projets sur l'appareil »): a file
// chosen, pasted or dropped, or the image a request brings (the viewer's pencil, Texte riche: M3). Its format read from
// its bytes (lib/image-file.ts); a photo, a GIF (its first picture for now: the animated import is M4) and a WebP are
// taken; an SVG says « bientôt » (its vector import is M3/M4). Kept in the project pre-compressed: WebP 0.90, its side
// ≤ 2048 and ≤ 2 × the canvas's longest side, its id the SHA-256 of its bytes.
import { IMAGE_ERRORS, unsupportedFormat } from '@slopesque/shared';
import type { Asset, BlobId, Size } from '@slopesque/draw';
import { sniffFile } from '../../../lib/image-file';

export interface Picture {
  blob: Blob;
  /** Its file's name (the project's name comes from it), null when it has none (pasted, sent by an app). */
  name: string | null;
  /** Its size upright (its EXIF orientation applied). */
  width: number;
  height: number;
  /** The angle it is shown at (the viewer's: a multiple of 90, or free), in degrees. */
  rotation: number;
  /** A GIF, an animated WebP or PNG (its first picture taken for now). */
  animated: boolean;
  /** Its object URL, for the creation window's preview (revoked by `dropPicture`). */
  url: string;
}

export const PICTURE_ERRORS = {
  notImage: 'Ce fichier n’est pas une image.',
  svgSoon: 'Les SVG arrivent bientôt dans Dessin.',
};

/** A file read as a picture, or why it can't be one. */
export async function readPicture(
  blob: Blob,
  name: string | null,
  rotation = 0,
): Promise<{ picture: Picture } | { error: string }> {
  const sniffed = await sniffFile(blob);
  if (!sniffed) return { error: PICTURE_ERRORS.notImage };
  if ('refused' in sniffed)
    return { error: sniffed.refused === 'SVG' ? PICTURE_ERRORS.svgSoon : unsupportedFormat(sniffed.refused) };
  let size: Size;
  try {
    const bitmap = await createImageBitmap(blob);
    size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
  } catch {
    return { error: IMAGE_ERRORS.unreadable }; // a HEIC, a TIFF: the browser can't draw it
  }
  const url = URL.createObjectURL(blob);
  return { picture: { blob, name, ...size, rotation, animated: sniffed.animated, url } };
}

/** The picture let go (its preview's URL revoked). */
export const dropPicture = (p: Picture | null) => {
  if (p) URL.revokeObjectURL(p.url);
};

export const PICTURE_QUALITY = 0.9;

/** The longest side a picture is kept at in a canvas of `canvas`: ≤ `side` (2048) and ≤ twice the canvas's. */
export const keptSide = (canvas: Size, side: number) => Math.min(side, 2 * Math.max(canvas.width, canvas.height));

/** The SHA-256 of a blob's bytes, in hex: its id in the project. */
export async function blobId(blob: Blob): Promise<BlobId> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** The picture as the project keeps it: its first picture, upright, its side ≤ `maxSide` (never enlarged), in WebP
 *  0.90 (PNG where the browser can't write WebP); its asset and its id. */
export async function compressPicture(p: Picture, maxSide: number) {
  const bitmap = await createImageBitmap(p.blob);
  try {
    const k = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * k)),
      height = Math.max(1, Math.round(bitmap.height * k));
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
    const webp = await canvas.convertToBlob({ type: 'image/webp', quality: PICTURE_QUALITY });
    const blob = webp.type === 'image/webp' ? webp : await canvas.convertToBlob({ type: 'image/png' });
    const asset: Asset = { mime: blob.type, w: width, h: height, bytes: blob.size };
    return { id: await blobId(blob), blob, asset };
  } finally {
    bitmap.close();
  }
}
