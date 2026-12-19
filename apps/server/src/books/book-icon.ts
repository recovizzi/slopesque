// The books host's icon, the pure model's closed book (BOOK_ICON_SVG): served under `/_/` by its fingerprint as it is
// (the tab's) and as a 180 × 180 PNG flattened on the night blue (Apple's home screen and rich links, `/favicon.ico`),
// made once, on the first request for it.
import sharp from 'sharp';
import { BOOK_ICON_SVG, NIGHT_BLUE, type BookPageIcon } from '@slopesque/book';
import { sha256 } from '../hash.js';

const SVG = Buffer.from(BOOK_ICON_SVG);
const FINGERPRINT = sha256(SVG).slice(0, 16);
/** Apple's icon side, in pixels; the SVG's own is 32 units (72 dpi: one pixel each). */
const TOUCH = 180;

export const BOOK_ICON = {
  svg: { name: `book-icon-${FINGERPRINT}.svg`, type: 'image/svg+xml', body: SVG },
  png: { name: `book-icon-${FINGERPRINT}-${TOUCH}.png`, type: 'image/png' },
} as const;

/** The icons as every page of the books host names them. */
export const PAGE_ICON: BookPageIcon = { href: `/_/${BOOK_ICON.svg.name}`, touch: `/_/${BOOK_ICON.png.name}` };

let png: Promise<Buffer> | null = null;

/** The icon as Apple's PNG. */
export function bookIconPng(): Promise<Buffer> {
  png ??= sharp(SVG, { density: (72 * TOUCH) / 32 })
    .resize(TOUCH, TOUCH)
    .flatten({ background: NIGHT_BLUE })
    .png()
    .toBuffer()
    .catch((e: unknown) => {
      png = null;
      throw e;
    });
  return png;
}
