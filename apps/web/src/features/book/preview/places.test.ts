// Where a page is in the 3D book and back (F-101, F-103), the keys that open and close the preview (TS-LEC-19), and
// the engine's book made of the render pipeline's pictures (T-109, F-102): a texture's thing, its target and size, a
// page shown first by its thumbnail then by its picture, the pictures counted while they come.
import { drawnBook } from '@slopesque/book/fixtures';
import * as reader from '@slopesque/book-reader';
import { describe, expect, it, vi } from 'vitest';
import { BookRenders, ENDPAPER, SPINE, type Rasterizer } from '../render';
import { MemoryBooks } from '../storage';
import { togglesPreview } from './keys';
import { pageAt, positionOf } from './places';
import { engineBook, keysOf, thingOf } from './source';

const made = drawnBook('square', 8);
const { book } = made;
const preset = reader.resolvePreset(book.renderOverrides);
const dims = reader.bookDims(book.format.trimMm, 4, book.cover, preset.book);
const id = (slot: number) => book.pages[slot]!.id;

describe('where a page is', () => {
  it('opens on the page’s spread: the covers closed, an interior page on its own spread', () => {
    expect(positionOf(reader, book, dims, id(0))).toBe(0);
    expect(positionOf(reader, book, dims, id(1))).toBe(1);
    expect(positionOf(reader, book, dims, id(2))).toBe(2);
    expect(positionOf(reader, book, dims, id(3))).toBe(2);
    expect(positionOf(reader, book, dims, id(8))).toBe(5);
    expect(positionOf(reader, book, dims, id(9))).toBe(dims.leaves);
    expect(positionOf(reader, book, dims, null)).toBe(1);
    expect(positionOf(reader, book, dims, 'gone')).toBe(1);
  });

  it('gives back the page under the mouse, else the right one, else the left one; the cover when closed', () => {
    expect(pageAt(reader, book, dims, 0, null)).toBe(id(0));
    expect(pageAt(reader, book, dims, dims.leaves, 'left')).toBe(id(9));
    expect(pageAt(reader, book, dims, 1, null)).toBe(id(1));
    expect(pageAt(reader, book, dims, 1, 'left')).toBe(id(1));
    expect(pageAt(reader, book, dims, 3, null)).toBe(id(5));
    expect(pageAt(reader, book, dims, 3, 'left')).toBe(id(4));
    expect(pageAt(reader, book, dims, dims.leaves - 1, null)).toBe(id(8));
  });
});

describe('the keys of « Voir le livre »', () => {
  const key = (key: string, mods: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey', boolean>> = {}) => ({
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...mods,
  });
  it('Ctrl+Entrée and ⌘+Entrée anywhere; Tab only on the page, without a modifier', () => {
    expect(togglesPreview(key('Enter', { ctrlKey: true }), false)).toBe(true);
    expect(togglesPreview(key('Enter', { metaKey: true }), false)).toBe(true);
    expect(togglesPreview(key('Enter', { ctrlKey: true, altKey: true }), true)).toBe(false);
    expect(togglesPreview(key('Enter'), true)).toBe(false);
    expect(togglesPreview(key('Tab'), true)).toBe(true);
    expect(togglesPreview(key('Tab'), false)).toBe(false);
    expect(togglesPreview(key('Tab', { shiftKey: true }), true)).toBe(false);
    expect(togglesPreview(key('Tab', { ctrlKey: true }), true)).toBe(false);
  });
});

function fakeRaster(): Rasterizer {
  return {
    still: async (doc, _blobs, spec) => {
      await new Promise(r => setTimeout(r, 30));
      return new Blob([`${spec.target}:${doc.layers.length}`], { type: spec.type });
    },
    release: () => {},
  };
}

let n = 0;
async function renders() {
  const store = MemoryBooks.open(`test-source-${++n}`);
  await store.create(made);
  const o = await store.open(book.id);
  if (!o.ok) throw new Error('not opened');
  return new BookRenders(store, book.id, o.book, fakeRaster());
}

describe('the engine’s book', () => {
  it('names each texture’s thing, and the textures of a thing', () => {
    expect(thingOf(book, 'p0')).toBe(id(0));
    expect(thingOf(book, 'p9')).toBe(id(9));
    expect(thingOf(book, 'p12')).toBeNull();
    expect(thingOf(book, 'spine')).toBe(SPINE);
    expect(thingOf({ ...book, binding: { kind: 'perfectbound', finish: 'print' } }, 'spine')).toBe(SPINE);
    expect(thingOf({ ...book, binding: { kind: 'softcover', finish: 'print' } }, 'spine')).toBeNull();
    expect(thingOf(book, 'endpaper-back')).toBe(ENDPAPER);
    expect(keysOf(book, id(4))).toEqual(['p4']);
    expect(keysOf(book, ENDPAPER)).toEqual(['endpaper-front', 'endpaper-back']);
    expect(keysOf(book, SPINE)).toEqual(['spine']);
    expect(keysOf(book, 'gone')).toEqual([]);
  });

  it('is the book’s size and presentation, its pictures the pipeline’s at the screen’s target', async () => {
    const r = await renders();
    const busy: number[] = [];
    const e = engineBook(reader, r, { thumbs: new Map(), priority: () => 0, ready: () => {}, busy: d => busy.push(d) });
    expect(e).toMatchObject({ title: book.title, author: book.author, lang: 'fr', sheets: 4, text: [] });
    expect(e.trimMm).toEqual(book.format.trimMm);
    expect(e.source.size('p3', 'full')).toEqual({ w: 2048, h: 2048 });
    expect(Math.max(...Object.values(e.source.size('p3', 'low') ?? { w: 0 }))).toBe(512);
    const full = await e.source.load('p3', 'full');
    expect(full).toBeInstanceOf(Blob);
    expect(await (full as Blob).text()).toBe(`screen:${made.pages[3]!.draw.layers.length}`);
    expect(busy).toEqual([1, -1]);
    expect(await e.source.load('p42', 'full')).toBeNull();
  });

  it('shows a page first by its thumbnail, then asks the engine to take its small picture', async () => {
    const r = await renders();
    const thumb = new Blob(['thumb']);
    const ready = vi.fn();
    const e = engineBook(reader, r, { thumbs: new Map([[id(2), thumb]]), priority: () => 0, ready });
    expect(await e.source.load('p2', 'low')).toBe(thumb);
    await vi.waitFor(() => expect(ready).toHaveBeenCalledWith('p2'));
    const small = await e.source.load('p2', 'low');
    expect(await (small as Blob).text()).toBe(`screen-low:${made.pages[2]!.draw.layers.length}`);
    // a cover has no thumbnail of its own: its small picture straight away
    expect(await ((await e.source.load('p0', 'low')) as Blob).text()).toMatch(/^screen-low:/);
  });
});
