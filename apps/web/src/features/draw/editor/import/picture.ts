// A picture kept in a work (openspec add-draw-app, « Projets sur l'appareil »): pre-compressed on the device — WebP
// 0.90 (PNG where the browser can't write WebP), upright (its EXIF orientation applied), its first picture, its side
// ≤ the profile's (2048) and ≤ twice the canvas's longest side, never enlarged —, its id the SHA-256 of its bytes. The
// editor's imports (paste, drop) and its host's creation window keep pictures this way.
import type { Asset, BlobId, Size } from '@slopesque/draw';

export const PICTURE_QUALITY = 0.9;

/** A picture as a work keeps it: its id, its bytes and its asset. */
export interface KeptPicture {
  id: BlobId;
  blob: Blob;
  asset: Asset;
}

/** The longest side a picture is kept at in a canvas of `canvas`: ≤ `side` (2048) and ≤ twice the canvas's. */
export const keptSide = (canvas: Size, side: number) => Math.min(side, 2 * Math.max(canvas.width, canvas.height));

/** The SHA-256 of a blob's bytes, in hex: its id in the work. */
export async function blobId(blob: Blob): Promise<BlobId> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** The picture kept: its first picture, upright, its side ≤ `maxSide`; throws when the browser can't draw it. */
export async function compressPicture(source: Blob, maxSide: number): Promise<KeptPicture> {
  const bitmap = await createImageBitmap(source);
  try {
    const k = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * k)),
      height = Math.max(1, Math.round(bitmap.height * k));
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
    const webp = await canvas.convertToBlob({ type: 'image/webp', quality: PICTURE_QUALITY });
    const blob = webp.type === 'image/webp' ? webp : await canvas.convertToBlob({ type: 'image/png' });
    return { id: await blobId(blob), blob, asset: { mime: blob.type, w: width, h: height, bytes: blob.size } };
  } finally {
    bitmap.close();
  }
}
