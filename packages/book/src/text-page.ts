// The « Page texte » model (spec F-070, F-075): a rich layer, the page's main text, in a zone at the page's margins —
// narrow (the safety zone itself), normal or wide, each from the book's margin profile, the binding side wider and on
// the side of the binding (left on a right-hand page, right on a left-hand one). In millimetres in the page's frame
// (its bleed included, as the drawing), and in the drawing's pixels.
import { pageGeometry, spineSideOf, type Rect } from './formats.js';
import type { BookFormat } from './schema/format.js';
import { px } from './units.js';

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
