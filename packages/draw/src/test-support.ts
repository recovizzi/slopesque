// Test helpers (excluded from the build): documents and layers to start from.
import { emptyDocument } from './document.js';
import { makeImage, makeShape } from './layers.js';
import { addLayer } from './ops/layers.js';
import { FULL_PROFILE } from './profile.js';
import type { DrawDocument, Layer, ShapeLayer } from './types.js';

/** A blob id (64 hex characters) from one character. */
export const blob = (c: string) => c.repeat(64);

export const blank = (): DrawDocument =>
  emptyDocument({ format: 'free', background: '#ffffffff', animated: false }, FULL_PROFILE);

/** The document with this layer on top (it must fit). */
export function plus(doc: DrawDocument, layer: Layer): DrawDocument {
  const r = addLayer(doc, layer, FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  return r.doc;
}

/** A rectangle of the document (100 × 50 at x, y, outlined 2 px). */
export const rect = (doc: DrawDocument, x = 100, y = 100): ShapeLayer =>
  makeShape(doc, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x, y });

/** A document of n rectangles (`rect` at x = 100·i + 100, y = 100), over `start`'s layers. */
export function withRects(n: number, start = blank()): DrawDocument {
  let d = start;
  for (let i = 0; i < n; i++) d = plus(d, rect(d, 100 * i + 100, 100));
  return d;
}

/** A document with an image of `bytes` bytes (asset `c`). */
export function withImage(doc: DrawDocument, c: string, bytes: number): DrawDocument {
  const d = { ...doc, assets: { ...doc.assets, [blob(c)]: { mime: 'image/webp', w: 10, h: 10, bytes } } };
  return plus(d, makeImage(d, { asset: blob(c), w: 10, h: 10 }, { x: 5, y: 5 }));
}
