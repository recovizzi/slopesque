// What the book reads of the drawing's document v3: a page's drawing in the « Fixe » format at the book's size, its
// pinned background, its rich text layer; the page's rules on them.
import { makeComp, makeRich, makeShape, makeText, parseDocument, setPin, type DrawDocument } from '@slopesque/draw';
import { describe, expect, it } from 'vitest';
import { blankDrawing, drawingText, kindOf, PAGE_FORMAT, pinnedBottom, readDrawing } from './draw-seam.js';
import { pageIssues, repairPage } from './page-rules.js';
import type { Page } from './schema/page.js';
import { book, json, pages } from './test-support.js';

const text = {
  v: 1,
  dialect: 'book',
  content: [{ type: 'paragraph', attrs: { align: null, leading: null }, content: [] }],
};
const shape = (d: DrawDocument) => makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 });
const withLayers = (page: Page, ...layers: DrawDocument['layers']): Page => ({
  ...page,
  draw: { ...page.draw, layers },
});

describe('a page’s drawing', () => {
  it('is « Fixe », the book’s size as given (never capped), its background kept, and opens again', () => {
    expect(PAGE_FORMAT).toBe('fixed');
    const d = blankDrawing({ w: 2622, h: 2622 }, '#ffffffff');
    expect(d.v).toBe(3);
    expect(d.canvas).toEqual({ format: 'fixed', width: 2622, height: 2622, background: '#ffffffff' });
    expect(readDrawing(json(d))).toEqual({ ok: true, doc: d });
  });

  it('a rich layer is the page’s main text; another kind is not', () => {
    const b = book();
    const p1 = pages()[1];
    const rich = makeRich(p1.draw, { w: 800, h: 400, doc: text, valign: 'top' }, { x: 1311, y: 1311 });
    const page = withLayers(p1, rich);
    expect(kindOf(rich)).toBe('rich');
    expect(pageIssues({ ...page, mainText: rich.id }, b)).toEqual([]);
    expect(repairPage({ ...page, mainText: rich.id }).mainText).toBe(rich.id);
    const other = withLayers(p1, { ...shape(p1.draw), id: rich.id });
    expect(repairPage({ ...other, mainText: rich.id }).mainText).toBeNull();
    expect(parseDocument(json(page.draw)).ok).toBe(true);
  });

  it('a rich layer’s text that is not the book’s dialect is refused: the drawing keeps any tree, the book does not', () => {
    const b = book();
    const p1 = pages()[1];
    const table = { v: 1, content: [{ type: 'table', content: [] }] };
    const rich = makeRich(p1.draw, { w: 800, h: 400, doc: table, valign: 'top' }, { x: 1311, y: 1311 });
    expect(parseDocument(json(withLayers(p1, rich).draw)).ok).toBe(true);
    expect(pageIssues(withLayers(p1, rich), b)).toEqual([`draw: the text of ${rich.id} is not a book's text`]);
  });

  it('its pinned layer is the background, alone and at the bottom', () => {
    const b = book();
    const p1 = pages()[1];
    const page = withLayers(p1, shape(p1.draw), shape(p1.draw));
    const top = page.draw.layers[1].id;
    const pinned = { ...page, draw: setPin(page.draw, top, 'bottom') };
    expect(pinned.draw.layers.map(pinnedBottom)).toEqual([true, false]);
    expect(pageIssues(pinned, b)).toEqual([]);
    const wrong = withLayers(p1, ...[...pinned.draw.layers].reverse());
    expect(pageIssues(wrong, b)).toContain('draw: a pinned layer is the only one, at the bottom');
  });
});

describe('the words of a page (F-183)', () => {
  const p1 = () => pages()[1].draw;
  const words = (d: DrawDocument, s: string, x: number, y: number) =>
    makeText(d, { text: s, font: 'inter', size: 40, weight: 400, italic: false, align: 'left' }, { x, y });
  const para = (s: string) => ({
    type: 'paragraph',
    attrs: { align: null, leading: null },
    content: [{ type: 'text', text: s, marks: [] }],
  });
  const richOf = (d: DrawDocument, lines: string[], x: number, y: number) =>
    makeRich(d, { w: 800, h: 400, doc: { v: 1, dialect: 'book', content: lines.map(para) }, valign: 'top' }, { x, y });

  it('reads the texts and the rich texts, the main text first, then from the top down and left to right', () => {
    const d = p1();
    const main = richOf(d, ['Il était une fois', 'un petit nuage.'], 1300, 2000);
    const title = { ...words(d, 'Pipo', 1300, 200), id: 'title' };
    const left = { ...words(d, 'Plouf !', 200, 1200), id: 'left' };
    const right = { ...words(d, 'Hop', 2000, 1200), id: 'right' };
    const doc = { ...d, layers: [right, main, left, title] };
    expect(drawingText(doc, main.id)).toBe('Il était une fois\nun petit nuage.\nPipo\nPlouf !\nHop');
    expect(drawingText(doc, null)).toBe('Pipo\nPlouf !\nHop\nIl était une fois\nun petit nuage.');
  });

  it('skips what is hidden, blank or without words, and reads inside a composition', () => {
    const d = p1();
    const hidden = { ...words(d, 'caché', 100, 100), hidden: true };
    const blank = words(d, '   ', 100, 300);
    const inner = words(d, 'dedans', 0, 0);
    const comp = makeComp(d, { layers: [inner], timeline: { frames: [{ id: 'f1', ms: 100 }] }, playback: 'loop' });
    const doc = { ...d, layers: [hidden, blank, shape(d), comp] };
    expect(drawingText(doc, null)).toBe('dedans');
    expect(drawingText({ ...doc, layers: [{ ...comp, hidden: true }] }, null)).toBe('');
  });
});
