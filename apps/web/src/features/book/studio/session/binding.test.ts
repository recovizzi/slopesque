// @vitest-environment happy-dom
// The binding changed in the studio (book-app « Structure du livre »; F-069d): one step of the structure's history —
// « Relié » ↔ « Non relié » lays both covers on their new surface (their editor's past dropped, « à vérifier »);
// Annuler gives the binding and the covers back exactly, their past too, Rétablir the new ones; a finish alone changes
// no page; the cover open is mounted again; what is written follows.
import { pageSurfacePx, type Binding } from '@slopesque/book';
import { stapledBook, squareBook } from '@slopesque/book/fixtures';
import { setBackground, type Snapshot } from '@slopesque/draw';
import { describe, expect, it } from 'vitest';
import { make } from '../../storage/test-support';
import { rebind } from './binding';
import { redoStructure, undoStructure } from './history';
import { loadPage } from './pages';
import { createSaver, pageEdited } from './saver';
import { createStudio, studioCtx } from './state';
import type { StudioStore } from './types';
import { remove } from './structure';

const STAPLED: Binding = { kind: 'stapled', finish: 'print' };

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

const covers = (s: StudioStore) => {
  const { book, slots } = s.getState();
  return [book.pages[0].id, book.pages.at(-1)!.id].map(id => slots.get(id)!);
};

/** The front cover drawn on, one step in its editor's past. */
async function drawnCover(x: Awaited<ReturnType<typeof open>>['x']) {
  const id = x.s.getState().book.pages[0].id;
  const slot = (await loadPage(x, id))!;
  const past: Snapshot[] = [{ doc: slot.page.draw, level: [] }];
  pageEdited(x.s, id, setBackground(slot.page.draw, '#2a6fdbff'), slot.blobs, past);
  return x.s.getState().slots.get(id)!;
}

describe('the binding', () => {
  it('« Non relié »: the covers on a page’s surface, their past gone, « à vérifier », one step', async () => {
    const { x, s } = await open();
    await drawnCover(x);
    expect(await rebind(x, STAPLED)).toBe(true);
    const { book, undo, generation } = s.getState();
    expect(book.binding).toEqual(STAPLED);
    for (const [i, slot] of covers(s).entries()) {
      const role = i === 0 ? 'cover-front' : 'cover-back';
      const size = pageSurfacePx(book.format, book, role);
      expect([slot.page.draw.canvas.width, slot.page.draw.canvas.height]).toEqual([size.w, size.h]);
      expect(slot.past).toEqual([]);
      expect(slot.dirty).toBe(true);
    }
    expect(covers(s)[0].page.draw.canvas.background).toBe('#2a6fdbff');
    expect(book.pages.filter(p => p.review).map(p => p.role)).toEqual(['cover-front', 'cover-back']);
    expect(undo).toHaveLength(1);
    expect(generation).toBe(0); // an interior page is open
  });

  it('Annuler gives the binding and both covers back exactly, their past too; Rétablir the soft ones', async () => {
    const { x, s } = await open();
    const front = await drawnCover(x);
    const back = (await loadPage(x, s.getState().book.pages.at(-1)!.id))!;
    const pages = s.getState().book.pages;
    await rebind(x, STAPLED);
    const soft = covers(s);
    expect(await undoStructure(x)).toBe(true);
    expect(s.getState().book.binding).toEqual({ kind: 'hardcover' });
    expect(s.getState().book.pages).toEqual(pages);
    const [f, b] = covers(s);
    expect(f.page).toBe(front.page);
    expect(f.past).toBe(front.past);
    expect(b.page).toBe(back.page);
    expect(s.getState().redo).toHaveLength(1);
    expect(await redoStructure(x)).toBe(true);
    expect(s.getState().book.binding).toEqual(STAPLED);
    expect(covers(s).map(c => c.page)).toEqual(soft.map(c => c.page));
  });

  it('a finish alone is one step that changes no page', async () => {
    const { x, s } = await open(stapledBook());
    const coverIds = [s.getState().book.pages[0].id, s.getState().book.pages.at(-1)!.id];
    expect(await rebind(x, { kind: 'stapled', finish: 'paper' })).toBe(true);
    expect(s.getState().book.binding).toEqual({ kind: 'stapled', finish: 'paper' });
    expect(s.getState().undo.at(-1)?.slots).toEqual([]);
    expect(s.getState().book.pages.some(p => p.review)).toBe(false);
    expect(await rebind(x, { kind: 'stapled', finish: 'paper' })).toBe(false);
    await undoStructure(x);
    expect(s.getState().book.binding).toEqual({ kind: 'stapled', finish: 'print' });
    expect(coverIds.some(id => s.getState().slots.has(id))).toBe(false); // no cover was read for it
  });

  it('the cover open is mounted again on its new surface, and again when undone', async () => {
    const { x, s } = await open();
    const id = s.getState().book.pages[0].id;
    s.getState().set({ current: id });
    await loadPage(x, id);
    await rebind(x, STAPLED);
    expect(s.getState().generation).toBe(1);
    await undoStructure(x);
    expect(s.getState().generation).toBe(2);
    expect(s.getState().current).toBe(id);
  });

  it('is written with its covers; steps of the pages before and after it still undo in order', async () => {
    const { x, s, store, b } = await open();
    expect(await remove(x, b.pages[2].id)).toBe(true);
    await rebind(x, STAPLED);
    await x.saver.flush();
    const read = await store.open(b.book.id);
    expect(read.ok && read.book.binding).toEqual(STAPLED);
    const cover = await store.readPage(b.book.id, b.pages[0].id);
    const size = pageSurfacePx(b.book.format, { binding: STAPLED, cover: b.book.cover }, 'cover-front');
    expect(cover.ok && cover.page.draw.canvas.width).toBe(size.w);
    await undoStructure(x);
    await undoStructure(x);
    expect(s.getState().book.binding).toEqual({ kind: 'hardcover' });
    expect(s.getState().book.pages.map(p => p.id)).toEqual(b.pages.map(p => p.id));
    await x.saver.flush();
    const again = await store.readPage(b.book.id, b.pages[0].id);
    expect(again.ok && again.page.draw.canvas.width).toBe(b.pages[0].draw.canvas.width);
  });
});
