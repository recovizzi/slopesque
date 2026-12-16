// An emoji made a picture (openspec add-book-app, « Insérer »: an emoji on a page is an image layer, the same in every
// output, whatever the reader's system draws): the system's colour glyph drawn on a square canvas, its drawn box
// measured and centred, as large as the square holds with a thin margin, kept as a PNG.

/** The picture's side (px): an emoji a third of a page wide (the size « Insérer » gives it) prints at 300 dpi. */
export const EMOJI_SIDE = 1024;
/** The share of the side the glyph's box takes at most (a thin margin around it). */
const FILL = 0.94;
/** The fonts that hold colour emoji, the system's first; the browser falls back by itself past them. */
const FONTS = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

/** The PNG of `emoji` (one emoji, its unicode text), or null when the browser can't draw it. */
export async function emojiPicture(emoji: string, side = EMOJI_SIDE): Promise<Blob | null> {
  if (typeof OffscreenCanvas === 'undefined') return null;
  const canvas = new OffscreenCanvas(side, side);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const font = (size: number) => `${size}px ${FONTS}`;
  ctx.font = font(side);
  const m = ctx.measureText(emoji);
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  if (!(w > 0 && h > 0)) return null;
  const k = (side * FILL) / Math.max(w, h);
  ctx.font = font(side * k);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // the drawn box (scaled with the font) centred on the square
  ctx.fillText(
    emoji,
    (side - w * k) / 2 + m.actualBoundingBoxLeft * k,
    (side - h * k) / 2 + m.actualBoundingBoxAscent * k,
  );
  return canvas.convertToBlob({ type: 'image/png' });
}
