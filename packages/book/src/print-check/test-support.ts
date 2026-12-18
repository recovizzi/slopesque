// The print check's test helpers (excluded from the build): layers placed in millimetres on a page of the square book.
import {
  addLayer,
  FULL_PROFILE,
  makeImage,
  makeRich,
  makeShape,
  type DrawDocument,
  type Layer,
  type RichLayer,
  type Transform,
} from '@slopesque/draw';
import { makeFormat } from '../geometry.js';
import type { Book } from '../schema/book.js';
import type { MarginProfile } from '../schema/format.js';
import type { Page } from '../schema/page.js';
import { book, pages } from '../test-support.js';
import { px } from '../units.js';

export const ASSET = 'b'.repeat(64);

/** The square book in this margin profile. */
export const bookIn = (profile: MarginProfile): Book => ({ ...book(), format: makeFormat('square', profile) });

/** Page `n` of the square book (0: the front cover, 5: the back one). */
export const pageAt = (n: number): Page => pages()[n];

/** The page with these layers added on top, in order. */
export function withLayers(page: Page, ...layers: Layer[]): Page {
  let draw: DrawDocument = page.draw;
  for (const l of layers) {
    const r = addLayer(draw, l, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    draw = r.doc;
  }
  return { ...page, draw };
}

const para = (text: string, size: number | null) => ({
  type: 'paragraph',
  attrs: { align: null, leading: null },
  content: [
    { type: 'text', text, marks: size ? [{ type: 'textStyle', attrs: { color: null, font: null, size } }] : [] },
  ],
});

/** A rectangle of `w` × `h` mm whose top left corner is at (x, y) mm, its stroke `stroke` px wide. */
export function rect(page: Page, x: number, y: number, w: number, h: number, stroke = 0, t: Partial<Transform> = {}) {
  const s = makeShape(page.draw, { shape: 'rect', w: px(w), h: px(h), strokeWidth: stroke }, { x: 0, y: 0 });
  return { ...s, name: 'Bande', t: { ...s.t, x: px(x + w / 2), y: px(y + h / 2), ...t } };
}

/** A rich text box of `w` × `h` mm, its top left corner at (x, y) mm; `size`: a run's own size (points). */
export function rich(page: Page, x: number, y: number, w: number, h: number, size: number | null = null): RichLayer {
  const doc = { v: 1, dialect: 'book', content: [para('Il était une fois', size)] };
  const l = makeRich(page.draw, { w: px(w), h: px(h), doc, valign: 'top' }, { x: px(x + w / 2), y: px(y + h / 2) });
  return { ...l, name: 'Titre' };
}

/** A square image of the asset, `w` local px wide, centred at (x, y) mm. */
export function image(page: Page, w: number, x: number, y: number, t: Partial<Transform> = {}) {
  const l = makeImage(page.draw, { asset: ASSET, w, h: w }, { x: px(x), y: px(y) });
  return { ...l, name: 'Photo', t: { ...l.t, ...t } };
}

/** The page with the asset's record (`assetW` px square). */
export const withAsset = (page: Page, assetW: number): Page => ({
  ...page,
  draw: { ...page.draw, assets: { [ASSET]: { mime: 'image/webp', w: assetW, h: assetW, bytes: 1000 } } },
});
