// The « Page texte » model (spec F-070, F-075): a rich layer, the page's main text, in a zone at the page's margins —
// narrow (the safety zone itself), normal or wide, each from the book's margin profile, the binding side wider and on
// the side of the binding (left on a right-hand page, right on a left-hand one). In millimetres in the page's frame
// (its bleed included, as the drawing), and in the drawing's pixels.
import { emptyBookDoc } from '@slopesque/shared';
import { addLayer, asRichDoc, makeRich, resizeRich, setLocked, setTransform, type DrawDocument } from '../draw-seam.js';
import { pageGeometry, spineSideOf, type Rect } from '../geometry.js';
import { BOOK_PAGE_PROFILE } from './profile.js';
import type { BookFormat } from '../schema/format.js';
import type { Page } from '../schema/page.js';
import { px } from '../units.js';

export const ZONE_MARGINS = ['narrow', 'normal', 'wide'] as const;
export type ZoneMargin = (typeof ZONE_MARGINS)[number];

/** What a preset adds to the safety zone, on every side (mm). */
export const ZONE_EXTRA_MM: Readonly<Record<ZoneMargin, number>> = { narrow: 0, normal: 6, wide: 14 };

/** The main text's zone of the interior page `number` (1…n), in mm. */
export function mainZoneMm(format: BookFormat, number: number, margin: ZoneMargin = 'normal'): Rect {
  const { safe } = pageGeometry(format, spineSideOf(number));
  const e = ZONE_EXTRA_MM[margin];
  return { x: safe.x + e, y: safe.y + e, w: safe.w - 2 * e, h: safe.h - 2 * e };
}

/** The same zone in the drawing's pixels: its size and its centre. */
export function mainZonePx(
  format: BookFormat,
  number: number,
  margin: ZoneMargin = 'normal',
): { w: number; h: number; x: number; y: number } {
  const z = mainZoneMm(format, number, margin);
  return { w: Math.round(px(z.w)), h: Math.round(px(z.h)), x: px(z.x + z.w / 2), y: px(z.y + z.h / 2) };
}

/** The preset a zone of this size is (the nearest one), to show it chosen. */
export function zoneMarginOf(format: BookFormat, number: number, size: { w: number; h: number }): ZoneMargin | null {
  return (
    ZONE_MARGINS.find(m => {
      const z = mainZonePx(format, number, m);
      return Math.abs(z.w - size.w) <= 1 && Math.abs(z.h - size.h) <= 1;
    }) ?? null
  );
}

/** `change` applied to a layer as if it were not locked; its lock kept. */
export function unlocked(doc: DrawDocument, id: string, change: (d: DrawDocument) => DrawDocument): DrawDocument {
  const locked = doc.layers.find(l => l.id === id)?.locked ?? false;
  const next = change(locked ? setLocked(doc, id, false) : doc);
  return locked ? setLocked(next, id, true) : next;
}

/** The rich layer `id` laid in the main zone of the interior page `number` (its box resized, its lock kept). */
export function placeMainText(
  doc: DrawDocument,
  id: string,
  format: BookFormat,
  number: number,
  margin: ZoneMargin,
): DrawDocument {
  const z = mainZonePx(format, number, margin);
  return unlocked(doc, id, d => setTransform(resizeRich(d, id, z), id, { x: z.x, y: z.y }));
}

/** « Ajuster la zone aux marges »: the page's main text laid again at the margins of `format`, at the preset its box
 *  was in `before` (the format it was laid for: the same, or the one before a change of margins), else normal. */
export function adjustMainText(page: Page, before: BookFormat, format: BookFormat, number: number): Page {
  const main = page.draw.layers.find(l => l.id === page.mainText);
  if (main?.kind !== 'rich' || number < 1) return page;
  const margin = zoneMarginOf(before, number, { w: main.w, h: main.h }) ?? 'normal';
  const draw = placeMainText(page.draw, main.id, format, number, margin);
  return draw === page.draw ? page : { ...page, draw };
}

/** Whether the page is a « Page texte »: its main text a rich layer of its drawing. A main text whose layer is gone (a
 *  step of the drawing undone) makes none: the step redone, the page is one again. */
export function isTextPage(page: Pick<Page, 'mainText' | 'draw'>): boolean {
  return page.draw.layers.some(l => l.id === page.mainText && l.kind === 'rich');
}

/** The interior page `number` given its main text: an empty rich layer in the zone, under its layers (all kept, the
 *  drawing over the text; above a pinned background), important for the print, locked in place; the page as it was
 *  when it is a text page already or has no room for a layer. A main text whose layer is gone is replaced. */
export function withMainText(page: Page, format: BookFormat, number: number, margin: ZoneMargin = 'normal'): Page {
  if (isTextPage(page)) return page;
  const gone = page.mainText;
  const z = mainZonePx(format, number, margin);
  const layer = makeRich(
    page.draw,
    { w: z.w, h: z.h, doc: asRichDoc(emptyBookDoc()), valign: 'top' },
    { x: z.x, y: z.y },
  );
  const r = addLayer(page.draw, { ...layer, locked: true }, BOOK_PAGE_PROFILE, 0);
  if (!r.ok) return page;
  const important = page.important.filter(id => id !== gone);
  return { ...page, draw: r.doc, mainText: layer.id, important: [...important, layer.id] };
}

/** Why a page does not become a « Page texte »: a cover, one already, no room for a layer. */
export type TextPageRefusal = 'cover' | 'already' | 'full';

/** « Faire de cette page une page texte »: the interior page `number` (a blank page added at the end too) given the
 *  main text a page made as a text page has (withMainText), every layer it has kept over it. One change of the page —
 *  its drawing, its main text, its important layers — whose drawing is one step of its history: undone, the page is
 *  no text page (isTextPage); redone, it is one again. */
export function makeTextPage(
  page: Page,
  format: BookFormat,
  number: number,
): { ok: true; page: Page } | { ok: false; reason: TextPageRefusal } {
  if (number < 1 || page.role === 'cover-front' || page.role === 'cover-back') return { ok: false, reason: 'cover' };
  if (isTextPage(page)) return { ok: false, reason: 'already' };
  const made = withMainText(page, format, number);
  return made === page ? { ok: false, reason: 'full' } : { ok: true, page: made };
}
