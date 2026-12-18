// @vitest-environment happy-dom
// The studio's session (book-app « Gros livres », « Enregistrement et versions », « Structure du livre »; T-151,
// T-155): a 120-page book opens on its skeleton, its pages read on demand and around the open one, far ones let go;
// an edit written a second later — its pictures once, its undo steps with it, the skeleton after it —, a failure said
// and tried again; pages inserted, copied, removed, moved and the structure undone with their content; a background
// given to the spread; the thumbnails made again for a new content.
import { drawingHash } from '@slopesque/book';
import { bigBook, drawnBook, squareBook } from '@slopesque/book/fixtures';
import { setBackground, type Snapshot } from '@slopesque/draw';
import { describe, expect, it, vi } from 'vitest';
import { make, picture, withPicture } from '../../storage/test-support';
import { goTo, KEEP_SPREADS, loadPage } from './pages';
import { createSaver, pageEdited } from './saver';
import { createStudio, studioCtx } from './state';
import { redoStructure, undoStructure } from './history';
import { applyBackground, duplicate, insert, move, remove } from './structure';
import { createThumbs, thumbSpec } from './thumbs';

async function open(b = squareBook()) {
  const { made } = await make('memory');
  await made.store.create(b);
  const o = await made.store.open(b.book.id);
  if (!o.ok) throw new Error('not opened');
  const store = made.store;
  const s = createStudio({ store, book: o.book, writable: o.writable, thumbs: o.thumbs });
  const written: string[] = [];
  const c = studioCtx(s, store);
  const x = { ...c, saver: createSaver(c, { delay: 0, onWritten: p => written.push(p.id) }) };
  return { x, s, store, made, b, written };
}

const until = (check: () => void) => vi.waitFor(check, { timeout: 2000 });

describe('a big book', () => {
  it('opens on its skeleton; the open page, its spread, then its neighbours read; far pages let go', async () => {
    const { x, s } = await open(bigBook());
    expect(s.getState().book.pages).toHaveLength(122);
    expect(s.getState().slots.size).toBe(0);
    const pages = s.getState().book.pages;
    goTo(x, pages[40].id);
    await until(() => expect(s.getState().slots.has(pages[41].id)).toBe(true)); // its spread: 40 | 41
    await until(() => expect(s.getState().slots.has(pages[44].id)).toBe(true)); // two spreads on
    expect(s.getState().slots.has(pages[60].id)).toBe(false);
    goTo(x, pages[100].id);
    await until(() => expect(s.getState().slots.has(pages[101].id)).toBe(true));
    const far = [...s.getState().slots.keys()].map(id => pages.findIndex(p => p.id === id));
    expect(far.every(i => Math.abs(i - 100) <= 2 * (KEEP_SPREADS + 1) || i === 40)).toBe(true);
  });
});

describe('the writing', () => {
  it('an edit is written with its picture once, its undo steps, the skeleton after it', async () => {
    const { x, s, store, b, made, written } = await open();
    const id = b.pages[1].id;
    const slot = (await loadPage(x, id))!;
    const asset = 'f'.repeat(64);
    const drawn = withPicture(slot.page, asset).draw;
    const past: Snapshot[] = [{ doc: slot.page.draw, level: [] }];
    made.tree.writes.length = 0;
    pageEdited(s, id, drawn, new Map([[asset, picture('pipo')]]), past);
    x.saver.touch();
    expect(s.getState().save.kind).toBe('saving');
    await until(() => expect(s.getState().save.kind).toBe('saved'));
    expect(written).toEqual([id]);
    const back = await store.readPage(b.book.id, id);
    expect(back.ok && back.page.draw.layers).toHaveLength(1);
    expect(back.ok && back.page.history?.steps).toHaveLength(1);
    expect(back.ok && back.page.contentHash).not.toBe(b.pages[1].contentHash);
    const files = made.tree.writes.map(w => w.split('/').slice(2).join('/'));
    expect(files.at(-1)).toBe('book.json');
    expect(files.filter(f => f.startsWith('assets/'))).toHaveLength(1);
    expect(s.getState().slots.get(id)?.dirty).toBe(false);
    expect(s.getState().book.lastEditedPageId).toBe(s.getState().current);
  });

  it('a failure is said, the page stays waiting; tried again, written', async () => {
    const { x, s, b, store } = await open();
    const full = vi.spyOn(store, 'writePage').mockRejectedValue(new DOMException('full', 'QuotaExceededError'));
    const id = b.pages[1].id;
    const slot = (await loadPage(x, id))!;
    pageEdited(s, id, setBackground(slot.page.draw, '#ff0000ff'), slot.blobs, []);
    expect(await x.saver.flush()).toBe(false);
    expect(s.getState().save).toEqual({ kind: 'failed', message: 'Plus de place sur cet appareil.' });
    expect(s.getState().slots.get(id)?.dirty).toBe(true);
    full.mockRestore();
    expect(await x.saver.flush()).toBe(true);
    expect(s.getState().save.kind).toBe('saved');
    const back = await store.readPage(b.book.id, id);
    expect(back.ok && back.page.draw.canvas.background).toBe('#ff0000ff');
  });
});

describe('the structure', () => {
  it('a page removed comes back with its content by Annuler, goes again by Rétablir', async () => {
    const { x, s, b, store } = await open();
    const id = b.pages[2].id;
    const slot = (await loadPage(x, id))!;
    pageEdited(s, id, setBackground(slot.page.draw, '#00ff00ff'), slot.blobs, []);
    expect(await remove(x, id)).toBe(true);
    const roles = () =>
      s
        .getState()
        .book.pages.map(p => p.role[0])
        .join('');
    expect(roles()).toBe('ciiifc'); // a blank page keeps the interior even
    await x.saver.flush();
    expect((await store.readPage(b.book.id, id)).ok).toBe(false);
    expect(await undoStructure(x)).toBe(true);
    expect(roles()).toBe('ciiiic');
    expect(s.getState().slots.get(id)?.page.draw.canvas.background).toBe('#00ff00ff');
    await x.saver.flush();
    const back = await store.readPage(b.book.id, id);
    expect(back.ok && back.page.draw.canvas.background).toBe('#00ff00ff');
    expect(await redoStructure(x)).toBe(true);
    expect(roles()).toBe('ciiifc');
    expect(s.getState().redo).toHaveLength(0);
  });

  it('a « Page texte » inserted opens on its text; a copy right after its page; a page moved, names following', async () => {
    const { x, s, b } = await open();
    expect(await insert(x, 2, 'text')).toBe(true);
    const st = s.getState();
    const added = st.book.pages[2];
    expect(st.current).toBe(added.id);
    expect(st.writeOnOpen).toBe(added.id);
    expect(st.slots.get(added.id)?.page.mainText).not.toBeNull();
    expect(await duplicate(x, b.pages[1].id)).toBe(true);
    expect(s.getState().book.pages[2].name).toBe('Page 2');
    expect(move(x, 1, 3)).toBe(true);
    expect(s.getState().book.pages[3].id).toBe(b.pages[1].id);
    expect(s.getState().book.pages[3].name).toBe('Page 3');
    expect(s.getState().undo).toHaveLength(3);
  });

  it('a background given to the other page of its spread', async () => {
    const { x, s, b } = await open();
    const [, , two, three] = b.pages;
    const slot = (await loadPage(x, two.id))!;
    pageEdited(s, two.id, setBackground(slot.page.draw, '#123456ff'), slot.blobs, []);
    expect(await applyBackground(x, two.id, 'spread')).toBe(1);
    expect(s.getState().slots.get(three.id)?.page.draw.canvas.background).toBe('#123456ff');
    expect(s.getState().slots.get(three.id)?.dirty).toBe(true);
  });
});

describe('the thumbnails', () => {
  it('a page written with a new content: its thumbnail made, kept, shown', async () => {
    const { x, s, b, store } = await open();
    const still = vi.fn(() => Promise.resolve(new Blob(['t'], { type: 'image/webp' })));
    const thumbs = createThumbs(x, { still }, { delay: 0 });
    const id = b.pages[3].id;
    const slot = (await loadPage(x, id))!;
    pageEdited(s, id, setBackground(slot.page.draw, '#abcdefff'), slot.blobs, []);
    const saver = createSaver(x, { delay: 0, onWritten: thumbs.written });
    await saver.flush();
    await until(() => expect(s.getState().thumbs.has(id)).toBe(true));
    const ref = s.getState().book.pages.find(p => p.id === id)!;
    expect(ref.thumbHash).toBe(s.getState().slots.get(id)?.page.contentHash);
    expect((await store.thumbs(b.book.id)).has(id)).toBe(true);
    // the render target `thumb`: 256 px of the finished page, WebP
    expect(still.mock.calls[0]).toMatchObject([
      expect.anything(),
      expect.anything(),
      { maxSide: 256, type: 'image/webp', box: thumbSpec(s.getState().book, 3).box, frame: null },
    ]);
    thumbs.dispose();
  });

  it('at the opening, a page whose thumbnail is behind its content is caught up, read without being kept', async () => {
    const first = await open();
    const id = first.b.pages[3].id;
    const slot = (await loadPage(first.x, id))!;
    pageEdited(first.s, id, setBackground(slot.page.draw, '#abcdefff'), slot.blobs, []);
    await first.x.saver.flush(); // written, the panel closed before its thumbnail was made
    const o = await first.store.open(first.b.book.id);
    if (!o.ok) throw new Error('not opened');
    const s = createStudio({ store: first.store, book: o.book, writable: true, thumbs: o.thumbs });
    const c = studioCtx(s, first.store);
    const x = { ...c, saver: createSaver(c, { delay: 0 }) };
    const still = vi.fn(() => Promise.resolve(new Blob(['t'], { type: 'image/webp' })));
    const thumbs = createThumbs(x, { still }, { delay: 0 });
    await thumbs.catchUp();
    expect(still).toHaveBeenCalledTimes(o.book.pages.length); // the pages never written too, once
    expect(o.book.pages.every(p => s.getState().thumbs.has(p.id))).toBe(true);
    expect(s.getState().slots.size).toBe(0);
    await x.saver.flush();
    const again = await first.store.open(first.b.book.id);
    expect(again.ok && again.thumbs.has(id)).toBe(true);
    still.mockClear();
    const next = createThumbs(x, { still }, { delay: 0 });
    await next.catchUp();
    expect(still).not.toHaveBeenCalled();
  });

  it('the pages of a book made elsewhere, never written (the sample), get their thumbnail by their drawing', async () => {
    const { x, s, b } = await open(drawnBook());
    const still = vi.fn(() => Promise.resolve(new Blob(['t'], { type: 'image/webp' })));
    await createThumbs(x, { still }, { delay: 0 }).catchUp();
    expect(still).toHaveBeenCalledTimes(b.pages.length);
    const [, first] = s.getState().book.pages;
    expect(first.thumbHash).toBe(await drawingHash(b.pages[1].draw));
  });

  it('thumbnails caught up are written without a word, the book not dated by them (« modifié depuis » kept)', async () => {
    const { x, s, store, b } = await open(drawnBook());
    const [before] = await store.list();
    const said: string[] = [];
    const off = s.subscribe(st => void said.push(st.save.kind));
    await createThumbs(
      x,
      { still: () => Promise.resolve(new Blob(['t'], { type: 'image/webp' })) },
      { delay: 0 },
    ).catchUp();
    await x.saver.flush();
    off();
    expect(said.filter(k => k !== 'saved')).toEqual([]);
    expect(s.getState().thumbsDirty).toBe(false);
    const [after] = await store.list();
    expect(after?.updatedAt).toBe(before?.updatedAt);
    const again = await store.open(b.book.id);
    expect(again.ok && b.pages.every(p => again.thumbs.has(p.id))).toBe(true);
    expect(again.ok && again.book.lastEditedPageId).toBe(b.book.lastEditedPageId);
  });

  it('closed, it stops catching up', async () => {
    const { x, b, s } = await open();
    const id = b.pages[1].id;
    const slot = (await loadPage(x, id))!;
    pageEdited(s, id, setBackground(slot.page.draw, '#abcdefff'), slot.blobs, []);
    await x.saver.flush();
    const still = vi.fn(() => Promise.resolve(new Blob(['t'], { type: 'image/webp' })));
    const thumbs = createThumbs(x, { still }, { delay: 0 });
    thumbs.dispose();
    await thumbs.catchUp();
    expect(still).not.toHaveBeenCalled();
  });
});
