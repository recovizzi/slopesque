// A card's picture on its way to the server (openspec: add-decks-app, « Cadrer une image de carte », media-storage
// « Image d'une carte »): a file read as the browser shows it (HEIC, TIFF refused: it can't be framed blind), or a
// stored card's large version fetched again to frame it anew; then a still picture framed here — the exact frame drawn
// on an OffscreenCanvas at the large size, WebP: the original never leaves the device — or an animation sent whole
// with its frame (the browser can't write one; the server cuts each picture).
import { CARD_WIDTHS, cardHeight, type CardShape, type DeckCard, type UploadResult } from '@slopesque/shared';
import { request } from '../../app/net';
import { postMedia } from '../../app/upload';
import { fits, heavyRefusal, readPicture } from '../../lib/image-file';
import { AREAS, cropOf, type Framing } from './model';

/** A picture being framed: its bytes, an address to show it, its size, whether it moves. */
export interface Source {
  blob: Blob;
  url: string;
  w: number;
  h: number;
  animated: boolean;
}

export const UNSEEN =
  'Ce format ne peut pas être cadré dans le panneau : choisis une image JPEG, PNG, WebP, GIF ou AVIF.';

/** A file chosen to dress a card: its source, or why it can't. */
export async function fromFile(file: File): Promise<Source | string> {
  const p = await readPicture(file);
  if (p.error) return p.error;
  if (!p.preview) return UNSEEN;
  return { blob: file, url: p.url, w: p.w, h: p.h, animated: p.animated };
}

/** A stored card's large version, to frame it again (zoom in, never out past it). */
export async function fromCard(card: DeckCard): Promise<Source | string> {
  try {
    const blob = await (await fetch(card.large)).blob();
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.src = url;
    await img.decode();
    return { blob, url, w: img.naturalWidth, h: img.naturalHeight, animated: card.animated };
  } catch {
    return 'Image indisponible pour le moment.';
  }
}

/** The framed picture sent for a card of this shape: its media id, or why it wasn't. */
export async function sendCard(shape: CardShape, src: Source, f: Framing): Promise<UploadResult> {
  const area = AREAS[shape],
    crop = cropOf(src, area, f);
  if (src.animated) {
    if (!fits(src.blob)) return { ok: false, error: heavyRefusal(src.blob.size) };
    const t = await request('deck:get-ticket', { shape, crop });
    return t.ok ? postMedia(t.value, src.blob) : t;
  }
  let body: Blob;
  try {
    body = await framedStill(shape, src.blob, crop);
  } catch {
    return { ok: false, error: 'Image illisible : choisis-en une autre.' };
  }
  const t = await request('deck:get-ticket', { shape, crop: null });
  return t.ok ? postMedia(t.value, body) : t;
}

/** The frame drawn at the card's large size, WebP. */
async function framedStill(shape: CardShape, blob: Blob, c: { x: number; y: number; w: number; h: number }) {
  const bitmap = await createImageBitmap(blob); // turned by its EXIF orientation
  const w = CARD_WIDTHS.large,
    h = cardHeight(shape, w);
  const canvas = new OffscreenCanvas(w, h),
    ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, c.x * bitmap.width, c.y * bitmap.height, c.w * bitmap.width, c.h * bitmap.height, 0, 0, w, h);
  bitmap.close();
  return canvas.convertToBlob({ type: 'image/webp', quality: 0.92 });
}
