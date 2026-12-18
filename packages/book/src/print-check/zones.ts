// Where a page's drawing is safe to print (spec F-095, F-097, § 3.9b), in the drawing's pixels: the cut (an interior
// page's finished size, a hard cover's board), the safety zone of the book's margin profile, the edges that have a
// bleed to reach (an interior page: top, bottom and the fore-edge — the binding side has none; a hard cover: the
// board's three free edges, its wrap beyond them; a soft cover: an interior page's) and the band along a cover's spine
// (a hard cover's hinge, a perfect bound cover's comfort score). What is important for the safety zone: a text always
// (`text` and `rich` layers: important by default, and not to be unmarked), another layer when the page lists it.
import { isCover, placeMarks, placeSpineSide, type PagePlace, type Rect } from '../geometry.js';
import type { Layer } from '../draw-seam.js';
import type { Book } from '../schema/book.js';
import type { Page } from '../schema/page.js';
import { pxRect } from '../units.js';

export type Side = 'top' | 'right' | 'bottom' | 'left';

export interface PrintZones {
  /** The drawing's size. */
  surface: { w: number; h: number };
  /** The cut: an interior page's finished size, a cover's board. */
  trim: Rect;
  safe: Rect;
  /** The edges of `trim` an element touching them must go past, up to the drawing's edge. */
  bleedSides: Side[];
  /** A cover's hinge, or a perfect bound cover's score (null: an interior page, a stapled cover). */
  hinge: Rect | null;
}

/** The kinds that are always important: a text cut at the edge loses words. */
export const IMPORTANT_KINDS: readonly Layer['kind'][] = ['text', 'rich'];

/** The safety zone applies to this layer: a text, or a layer the page marks. */
export const isImportant = (page: Pick<Page, 'important'>, layer: Layer): boolean =>
  IMPORTANT_KINDS.includes(layer.kind) || page.important.includes(layer.id);

/** The zones of this page of the book (its number is its place in `book.pages`: 1 for the first interior page). */
export function printZones(
  page: Pick<Page, 'id' | 'role' | 'draw'>,
  book: Pick<Book, 'format' | 'binding' | 'cover' | 'pages'>,
): PrintZones {
  const surface = { w: page.draw.canvas.width, h: page.draw.canvas.height };
  const { role } = page;
  const place: PagePlace = isCover(role)
    ? { role }
    : {
        role: 'interior',
        number: Math.max(
          1,
          book.pages.findIndex(r => r.id === page.id),
        ),
      };
  const m = placeMarks(book.format, book, place);
  const bleedSides: Side[] = ['top', 'bottom', placeSpineSide(place) === 'left' ? 'right' : 'left'];
  return { surface, trim: pxRect(m.face), safe: pxRect(m.safe), bleedSides, hinge: m.hinge && pxRect(m.hinge) };
}
