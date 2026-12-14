// What the book reads of the drawing's document v3: a page's drawing in the « Fixe » format at the book's size, its
// pinned background, its rich text layer; the page's rules on them.
import { makeRich, makeShape, parseDocument, setPin, type DrawDocument } from '@slopesque/draw';
import { describe, expect, it } from 'vitest';
import { blankDrawing, kindOf, PAGE_FORMAT, pinnedBottom, readDrawing } from './draw-seam.js';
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
