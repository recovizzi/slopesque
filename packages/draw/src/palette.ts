// The colours as data (design.md § 1: in the package, out of the web's hard-coded colour rule): the default palette,
// the 16 quick swatches, the canvas backgrounds of the creation window, and Paint's rule of the two colours — which
// colour paints which part of each element kind (new elements and « recolour the selection » both follow it).
import type { Paint, Palette, Rgba } from './types.js';

export type ColourRole = 'primary' | 'secondary';

export const BLACK: Rgba = '#000000ff';
export const WHITE: Rgba = '#ffffffff';
/** What « Aucune » stands for where a colour is needed (a gradient's end). */
export const CLEAR: Rgba = '#00000000';
/** The recent colours kept with the project. */
export const RECENT_COLOURS = 8;

export const DEFAULT_PALETTE: Palette = { primary: '#ffcc33ff', secondary: '#3a2a10ff', before: null, recent: [] };

/** The quick colours of the swatch picker, in their order. */
export const QUICK_SWATCHES: readonly Rgba[] = [
  '#000000ff',
  '#4a4a4aff',
  '#9e9e9eff',
  '#ffffffff',
  '#e5484dff',
  '#f0a02aff',
  '#ffcc33ff',
  '#8bc34aff',
  '#2fa36bff',
  '#12a594ff',
  '#2c9ad6ff',
  '#5b5bd6ff',
  '#8e4ec6ff',
  '#e05a8aff',
  '#8d6e63ff',
  '#f5c6a5ff',
];

export type BackgroundKey = 'white' | 'black' | 'cream' | 'sky' | 'transparent';
/** The backgrounds of the creation window (« Autre… » opens the colour picker); transparent: null. */
export const BACKGROUNDS: readonly { key: BackgroundKey; colour: Rgba | null }[] = [
  { key: 'white', colour: '#ffffffff' },
  { key: 'black', colour: '#1c1b19ff' },
  { key: 'cream', colour: '#ffe9b0ff' },
  { key: 'sky', colour: '#cfe8ffff' },
  { key: 'transparent', colour: null },
];

/** Which colour paints which part: a shape's or a vector's inside the primary, its outline the secondary; a text the
 *  secondary; an ink stroke the primary. */
export const COLOUR_RULE = {
  shape: { fill: 'primary', stroke: 'secondary' },
  vector: { fill: 'primary', stroke: 'secondary' },
  text: { fill: 'secondary' },
  ink: { colour: 'primary' },
} as const satisfies Record<string, Record<string, ColourRole>>;

/** The recent colours with this one first, without duplicates, `RECENT_COLOURS` at most. */
export const addRecent = (recent: readonly Rgba[], c: Rgba): Rgba[] =>
  [c, ...recent.filter(r => r !== c)].slice(0, RECENT_COLOURS);

/** « Noir et blanc » (D) is on: the black and white come from D (the button stays pressed). */
export const blackWhiteOn = (p: Palette) => p.before !== null;

/** The colour of what needs an ink (the brush, a text): this role's, else the other's, else black — « Aucune » is
 *  not an ink. */
export function inkColour(p: Pick<Palette, 'primary' | 'secondary'>, role: ColourRole): Rgba {
  const other: ColourRole = role === 'primary' ? 'secondary' : 'primary';
  return p[role] ?? p[other] ?? BLACK;
}

/** A paint as a colour: none is transparent. */
export const paintColour = (c: Paint): Rgba => c ?? CLEAR;
