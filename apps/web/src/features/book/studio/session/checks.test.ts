// @vitest-environment happy-dom
// The print alerts marked « Contrôlé » in the studio (book-app « Alertes contrôlées »; F-097e): a page's alert checked
// by its key — the page's dot counts it no more at once —, one step of the structure's history whose undoing gives the
// key back alone (the page keeps its drawing), Rétablir checks it again; a line of the book checked in the book; both
// written. The pages as the print check reads them: those in memory as they are, the others read once per writing.
import { printCheck, type PageRef } from '@slopesque/book';
import { perfectBook, squareBook } from '@slopesque/book/fixtures';
import { addLayer, FULL_PROFILE, makeShape } from '@slopesque/draw';
import { describe, expect, it, vi } from 'vitest';
import { make } from '../../storage/test-support';
import { toggleCheck } from './checks';
import { redoStructure, undoStructure } from './history';
import { loadPage } from './pages';
import { createSaver, pageEdited } from './saver';
import { createStudio, studioCtx } from './state';
import { pageReader } from './stored-pages';

async function open(b = squareBook()) {
  const { made } = await make('memory');
  await made.store.create(b);
  const o = await made.store.open(b.book.id);
  if (!o.ok) throw new Error('not opened');
  const store = made.store;
  const s = createStudio({ store, book: o.book, writable: o.writable, thumbs: o.thumbs });
  const c = studioCtx(s, store);
  const x = { ...c, saver: createSaver(c, { delay: 0 }) };
  return { x, s, store, b };
}

/** Page 1 given a rectangle whose stroke is too thin to print; its alert's key. */
async function thinStroke(x: Awaited<ReturnType<typeof open>>['x']) {
  const id = x.s.getState().book.pages[1].id;
  const slot = (await loadPage(x, id))!;
  const shape = makeShape(slot.page.draw, { shape: 'rect', w: 400, h: 300, strokeWidth: 0.3 }, { x: 600, y: 600 });
  const r = addLayer(slot.page.draw, shape, FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  pageEdited(x.s, id, r.doc, slot.blobs, slot.past);
  await x.saver.flush();
  const page = x.s.getState().slots.get(id)!.page;
  const [alert] = printCheck(page, x.s.getState().book).filter(a => a.rule === 'stroke');
  return { id, key: alert.key, layer: shape.id };
}

const refOf = (x: Awaited<ReturnType<typeof open>>['x'], id: string) =>
  x.s.getState().book.pages.find(p => p.id === id)!;

describe('an alert marked « Contrôlé »', () => {
  it('counts no more, at once; one step; Annuler gives the key back alone, Rétablir checks it again', async () => {
    const { x, s } = await open();
    const { id, key, layer } = await thinStroke(x);
    expect(refOf(x, id).printAlerts).toEqual({ warn: 1, danger: 0 });
    expect(await toggleCheck(x, id, key)).toBe(true);
    expect(s.getState().slots.get(id)!.page.checked).toEqual([key]);
    expect(refOf(x, id).printAlerts).toEqual({ warn: 0, danger: 0 });
    expect(s.getState().undo).toHaveLength(1);
    expect(await undoStructure(x)).toBe(true);
    const back = s.getState().slots.get(id)!.page;
    expect(back.checked).toEqual([]);
    expect(back.draw.layers.some(l => l.id === layer)).toBe(true);
    expect(refOf(x, id).printAlerts).toEqual({ warn: 1, danger: 0 });
    expect(await redoStructure(x)).toBe(true);
    expect(s.getState().slots.get(id)!.page.checked).toEqual([key]);
    expect(refOf(x, id).printAlerts).toEqual({ warn: 0, danger: 0 });
  });

  it('is written with its page, and given back by a second click', async () => {
    const { x, s, store } = await open();
    const { id, key } = await thinStroke(x);
    await toggleCheck(x, id, key);
    await x.saver.flush();
    const read = await store.readPage(s.getState().id, id);
    expect(read.ok && read.page.checked).toEqual([key]);
    await toggleCheck(x, id, key);
    expect(s.getState().slots.get(id)!.page.checked).toEqual([]);
    expect(s.getState().undo).toHaveLength(2);
  });

  it('a line of the book is checked in the book, written, and undone', async () => {
    const { x, s, store } = await open(perfectBook(24));
    expect(await toggleCheck(x, null, 'thin:24')).toBe(true);
    expect(s.getState().book.checked).toEqual(['thin:24']);
    await x.saver.flush();
    const o = await store.open(s.getState().id);
    expect(o.ok && o.book.checked).toEqual(['thin:24']);
    await undoStructure(x);
    expect(s.getState().book.checked).toEqual([]);
  });
});

describe('the pages as the print check reads them', () => {
  it('a page in memory as it is; another read once for each writing', async () => {
    const { x, s, store } = await open();
    const { id } = await thinStroke(x);
    const spy = vi.spyOn(store, 'readPage');
    const read = pageReader(x, s.getState().slots);
    expect(await read(refOf(x, id))).toBe(s.getState().slots.get(id)!.page);
    expect(spy).not.toHaveBeenCalled();
    const other = s.getState().book.pages[3];
    const first = await read(other);
    expect(first?.id).toBe(other.id);
    expect(await read(other)).toBe(first);
    expect(spy).toHaveBeenCalledTimes(1);
    const rewritten: PageRef = { ...other, updatedAt: new Date(Date.parse(other.updatedAt) + 1000).toISOString() };
    await read(rewritten);
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
