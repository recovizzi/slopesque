// What every page of a published book shares with the books host around it: the tool's name (in both languages: never
// the game's), the colour behind the book — a solid background's own, else the night blue the starry and snowy
// backgrounds stand on (the page's `theme-color`, the link preview picture's background) — and its neutral icon, a
// closed book with no letter nor brand: one SVG, served by the server as it is and as Apple's 180 × 180 PNG.
import type { Presentation } from '../schema/presentation.js';

/** The name a link preview shows above the book's title (`og:site_name`), and the books host's own pages. */
export const BOOK_SITE_NAME = 'Ma Petite Histoire';

/** The books host's night blue: its pages' background, and the book's without a solid background. */
export const NIGHT_BLUE = '#1b2133';

/** The colour behind the book: a solid background's, else the night blue. */
export const stageColour = (p: Presentation): string =>
  p.background.kind === 'solid' ? p.background.color : NIGHT_BLUE;

/** The book's icon (32 × 32 units, its square rounded: Apple's PNG is flattened on the night blue). */
export const BOOK_ICON_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">',
  `<rect width="32" height="32" rx="7" fill="${NIGHT_BLUE}"/>`,
  '<path d="M10 5h13.5A1.5 1.5 0 0 1 25 6.5V24H10a2 2 0 0 0 0 4h15v1H10a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z" fill="#e9b44c"/>',
  '<path d="M10 24h15v4H10a2 2 0 0 1 0-4z" fill="#f3ede2"/>',
  '<path d="M10.5 26h14" stroke="#d6ccbb" stroke-width=".7"/>',
  '<path d="M10.5 5.5v18" stroke="#c48f2c" stroke-width="1.2"/>',
  '</svg>',
  '',
].join('\n');
