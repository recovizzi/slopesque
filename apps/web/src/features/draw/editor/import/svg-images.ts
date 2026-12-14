// The pictures an SVG carries, kept (openspec add-draw-app, « Importer, coller, déposer »): each `data:` picture
// decoded from its base64 and recompressed like an imported image (picture.ts: WebP, upright, its side ≤ the profile's
// and ≤ twice the canvas's). One the browser can't draw is left out and counted, as are those past the layers' limit
// (one layer each); the same picture twice is kept once. Nothing is fetched: the bytes are the file's own.
import type { BlobId, Size } from '@slopesque/draw';
import { compressPicture, keptSide, type KeptPicture } from '../../../../lib/keep-picture';
import type { SvgImage } from './svg';

export interface KeptImages {
  /** Each picture of the file kept, by the picture of the drawing it comes from. */
  kept: ReadonlyMap<SvgImage, KeptPicture>;
  blobs: ReadonlyMap<BlobId, Blob>;
  /** The pictures left out (unreadable, or past `most`). */
  skipped: number;
}

/** A base64 text as bytes, or null when it isn't base64. */
function decode(base64: string): Uint8Array<ArrayBuffer> | null {
  try {
    return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/** The pictures of `images` kept for a canvas of `canvas` (their side at most `side`), `most` of them at most. */
export async function keepImages(
  images: readonly SvgImage[],
  canvas: Size,
  side: number,
  most: number,
): Promise<KeptImages> {
  const kept = new Map<SvgImage, KeptPicture>();
  const blobs = new Map<BlobId, Blob>();
  let skipped = Math.max(0, images.length - most);
  for (const image of images.slice(0, most)) {
    const bytes = decode(image.base64);
    try {
      if (!bytes) throw new Error('not base64');
      const picture = await compressPicture(new Blob([bytes], { type: image.mime }), keptSide(canvas, side));
      kept.set(image, picture);
      blobs.set(picture.id, picture.blob);
    } catch {
      skipped++;
    }
  }
  return { kept, blobs, skipped };
}
