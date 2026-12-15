// Where the reader is, for the sounds (spec « Sons d'une planche en paysage », « Sons d'une page en portrait », « Sons
// du livre fermé »; T-274): the page slots heard — a landscape spread's pages (the spread changes at a turn's half),
// the page looked at in portrait, the cover the book is closed on. Pure.
import { coverBackSlot, spreadView, type BookDims } from '../book/layout.js';

export function placeOf(d: BookDims, position: number, portrait: boolean, focus: 'left' | 'right'): number[] {
  const v = spreadView(d, position);
  if (v.closed === 'front') return [0];
  if (v.closed === 'back') return [coverBackSlot(d)];
  const pages = [v.left, v.right].filter((s): s is number => s !== null);
  if (!portrait) return pages;
  const looked = focus === 'left' ? v.left : v.right;
  return [looked ?? pages[0] ?? 0];
}

/** In portrait, a page is heard once looked at: no leaf turning, no pan between the two pages going on. */
export const placeSettled = (portrait: boolean, turning: boolean, panning: boolean): boolean =>
  !portrait || (!turning && !panning);
