// The drawing editor's profile for a book's page (spec F-081…F-086, F-083, F-085c; design.md § 2): every tool of the
// Dessin but « Toile et format » (the format is the book's) — « Insérer » among them (an image covering the page, a
// sticker or an emoji at its centre: the host's pickers) —, no animation nor composition (nothing animated in a book,
// a picture pasted or dropped enters as its first image), ten layers by level, mixing and effects kept, the arrows
// moving by 1 mm (10 mm with Maj), the rich text layer written with its fitting and its vertical alignment, texts in
// points of the page (a new book's 18 pt the Texte tool's first size). A page is 300 dpi: its sides (a cover's surface
// ≈ 3 300 px) go past the Dessin's 2048.
import { FULL_PROFILE, type EditorProfile } from '@slopesque/draw';
import { MAX_PAGE_LAYERS } from './page-rules.js';
import { PX_PER_PT } from './print-check/measure.js';
import { px } from './units.js';

/** A page's longest side and the pictures kept in it (a cover's surface, its pictures at 300 dpi). */
export const PAGE_SIDE = 4096;

export const BOOK_PAGE_PROFILE: EditorProfile = {
  ...FULL_PROFILE,
  tools: FULL_PROFILE.tools.filter(t => t !== 'canvas'),
  limits: {
    ...FULL_PROFILE.limits,
    layers: MAX_PAGE_LAYERS,
    projectBytes: 200 * 1024 * 1024,
    side: PAGE_SIDE,
  },
  formats: ['fixed'],
  animation: null,
  comp: null,
  imports: { ...FULL_PROFILE.imports, animated: false },
  nudge: { step: px(1), far: px(10), unit: { name: 'mm', px: px(1) } },
  rich: { fit: true, valign: true },
  text: { pxPerPt: PX_PER_PT, size: 18 },
};
