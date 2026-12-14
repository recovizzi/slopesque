// A page's background (spec F-060, F-090…F-093): its colour (the drawing's `canvas.background`) and its picture (a
// layer pinned at the bottom). Copied to the other pages of the spread or of the book (« Appliquer à la planche », « à
// tout le livre »): the colour, and the pinned layer in place of theirs (a copy of its own, its picture's record with
// it) — between pages of one size only (a cover's surface is not an interior page's).
import { newId as newLayerId } from '@slopesque/draw';
import { MAX_PAGE_LAYERS } from './page-rules.js';
import type { Page } from './schema/page.js';

/** The page's background colour (`#rrggbbaa`, null: none) and its pinned picture layer. */
export function backgroundOf(page: Page) {
  const pinned = page.draw.layers[0]?.pin === 'bottom' ? page.draw.layers[0] : null;
  return { color: page.draw.canvas.background, layer: pinned };
}

const sameSize = (a: Page, b: Page) =>
  a.draw.canvas.width === b.draw.canvas.width && a.draw.canvas.height === b.draw.canvas.height;

/** `to` with `from`'s background (the same page when the sizes differ or nothing changes). */
export function copyBackground(from: Page, to: Page): Page {
  if (from.id === to.id || !sameSize(from, to)) return to;
  const { color, layer } = backgroundOf(from);
  const theirs = backgroundOf(to).layer;
  if (color === to.draw.canvas.background && !layer && !theirs) return to;
  const rest = theirs ? to.draw.layers.slice(1) : to.draw.layers;
  const copy = layer ? { ...structuredClone(layer), id: newLayerId() } : null;
  const assets = { ...to.draw.assets };
  if (layer?.kind === 'image' && from.draw.assets[layer.asset]) assets[layer.asset] = from.draw.assets[layer.asset];
  const layers = copy ? [copy, ...rest] : rest;
  // past the drawing's limit of layers (theirs had none, this one adds one): the colour only
  if (copy && !theirs && layers.length > MAX_PAGE_LAYERS)
    return copyBackground({ ...from, draw: { ...from.draw, layers: [] } }, to);
  return { ...to, draw: { ...to.draw, canvas: { ...to.draw.canvas, background: color }, layers, assets } };
}

/** The page colours offered first (`#rrggbbaa`): white (a new page's), paper, sky, mint, pink, sun, night. */
export const BACKGROUND_SWATCHES = [
  '#ffffffff',
  '#fff8ebff',
  '#c4e6fbff',
  '#cfead6ff',
  '#fde0e6ff',
  '#fde7a6ff',
  '#27305cff',
] as const;

/** The text colours offered first (`#rrggbb`): ink, white, red, blue, green, purple. */
export const TEXT_SWATCHES = ['#222222', '#ffffff', '#c0392b', '#1f5fbf', '#2e7d32', '#7b3fa0'] as const;
