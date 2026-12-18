// The books' storage, the same tests for its three trees (the OPFS, IndexedDB, the memory): a book's folder, its
// pages written one by one, its skeleton last, its assets once, its summary in the index, the lock of a book open
// elsewhere.
import { BOOK_FILE, EMPTY_HASH, pagePath, type Page } from '@slopesque/book';
import { describe, expect, it } from 'vitest';
import { StorageError } from './store';
import { KINDS, make, newBook, picture, T0, withPicture } from './test-support';

describe.each(KINDS)('the books in %s', kind => {
  it('keeps a new book as a folder: its pages, then its skeleton', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const meta = await made.store.create(b);
    expect(meta).toMatchObject({ id: b.book.id, title: 'Pipo le petit nuage', pageCount: 6 });
    expect(meta.publish.state).toBe('draft');
    const root = `projects/${b.book.id}`;
    expect(made.tree.writes).toEqual([...b.pages.map(p => `${root}/pages/${p.id}.json`), `${root}/${BOOK_FILE}`]);
    expect(await made.store.list()).toEqual([meta]);
    await expect(made.store.create(b)).rejects.toThrow(StorageError);
  });

  it('lists the last edited first, without a limit on their number', async () => {
    const { made } = await make(kind);
    const books = Array.from({ length: 15 }, (_, i) => newBook(`Livre ${i + 1}`));
    for (const b of books) await made.store.create(b);
    const list = await made.store.list();
    expect(list).toHaveLength(15);
    expect(list[0]?.title).toBe('Livre 15');
    expect(list.at(-1)?.title).toBe('Livre 1');
  });

  it('opens a book with its skeleton and reads each page back', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    const opened = await made.store.open(b.book.id);
    expect(opened).toMatchObject({ ok: true, book: b.book, writable: true, repaired: [] });
    const page = b.pages[1] as Page;
    expect(await made.store.readPage(b.book.id, page.id)).toEqual({ ok: true, page });
    expect(await made.store.open('01JNOTHERE00000000000000000')).toMatchObject({ ok: false });
  });

  it('writes a page as one file and nothing else', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    made.tree.writes.length = 0;
    const page = { ...(b.pages[2] as Page), name: 'La pluie' };
    await made.store.writePage(b.book.id, page);
    expect(made.tree.writes).toEqual([`projects/${b.book.id}/${pagePath(page.id)}`]);
    expect(await made.store.readPage(b.book.id, page.id)).toEqual({ ok: true, page });
  });

  it('writes the skeleton and updates its summary', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    made.clock.now = T0 + 60_000;
    const meta = await made.store.writeBook(b.book.id, {
      ...b.book,
      title: 'Pipo et la pluie',
      updatedAt: new Date(made.clock.now).toISOString(),
    });
    expect(meta.title).toBe('Pipo et la pluie');
    expect((await made.store.list())[0]).toEqual(meta);
  });

  it('refuses to write a book it has not open', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await expect(made.store.writePage(b.book.id, b.pages[0] as Page)).rejects.toMatchObject({ failure: 'gone' });
  });

  it('keeps an asset once, by its fingerprint, and gives it back typed', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const first = await made.store.putAsset(b.book.id, picture('nuage'));
    const writes = made.tree.writes.length;
    expect(await made.store.putAsset(b.book.id, picture('nuage'))).toBe(first);
    expect(made.tree.writes).toHaveLength(writes);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    const back = await made.store.asset(b.book.id, first);
    expect(back?.type).toBe('image/webp');
    expect(await back?.text()).toBe('nuage');
    expect(await made.store.asset(b.book.id, 'f'.repeat(64))).toBeNull();
  });

  it('keeps one thumbnail per page, the last', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const page = b.pages[0] as Page;
    await made.store.putThumb(b.book.id, page.id, 'aaaa1111', picture('one'));
    await made.store.putThumb(b.book.id, page.id, 'bbbb2222', picture('two'));
    const files = await made.tree.list(`projects/${b.book.id}/thumbs`);
    expect(files.files).toEqual([`${page.id}-bbbb2222.webp`]);
    await made.store.writeBook(b.book.id, {
      ...b.book,
      pages: b.book.pages.map(r => (r.id === page.id ? { ...r, thumbHash: 'bbbb2222' } : r)),
    });
    const thumbs = await made.store.thumbs(b.book.id);
    expect(await thumbs.get(page.id)?.text()).toBe('two');
    expect((await made.store.list())[0]?.thumb).not.toBeNull();
    expect(b.book.pages[1]?.thumbHash).toBe(EMPTY_HASH);
  });

  it.runIf(kind === 'opfs')('keeps the old file whole when a write fails', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const page = b.pages[1] as Page;
    if (made.opfs) made.opfs.failWrites = true;
    await expect(made.store.writePage(b.book.id, { ...page, name: 'Perdue' })).rejects.toThrow();
    if (made.opfs) made.opfs.failWrites = false;
    expect(await made.store.readPage(b.book.id, page.id)).toEqual({ ok: true, page });
  });

  it.runIf(kind === 'opfs')('leaves no file behind when the write of a new one fails', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const page = { ...(b.pages[1] as Page), id: 'p-new' };
    if (made.opfs) made.opfs.failWrites = true;
    await expect(made.store.writePage(b.book.id, page)).rejects.toThrow();
    await expect(made.store.putAsset(b.book.id, picture('new'))).rejects.toThrow();
    if (made.opfs) made.opfs.failWrites = false;
    expect((await made.store.readPage(b.book.id, page.id)).ok).toBe(false);
    expect(await made.tree.read(`projects/${b.book.id}/${pagePath(page.id)}`)).toBeNull();
    expect((await made.tree.list(`projects/${b.book.id}/assets`)).files).toEqual([]);
  });

  it('renames a book: its slug follows the title until it was chosen', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    const meta = await made.store.rename(b.book.id, 'Pipo au soleil');
    expect(meta.title).toBe('Pipo au soleil');
    await made.store.open(b.book.id);
    const opened = await made.store.open(b.book.id);
    expect(opened.ok && opened.book.slug).toBe('pipo-au-soleil');
  });

  it('dates a backup without changing the book, open here or not', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const before = await made.store.create(b);
    made.clock.now = T0 + 5000;
    const meta = await made.store.backedUp(b.book.id);
    expect(meta.backupAt).toBe(new Date(T0 + 5000).toISOString());
    expect(meta.updatedAt).toBe(before.updatedAt);
    await made.store.open(b.book.id);
    made.clock.now = T0 + 9000;
    expect((await made.store.backedUp(b.book.id)).backupAt).toBe(new Date(T0 + 9000).toISOString());
  });

  it('sets its online copy without changing the book', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const before = await made.store.create(b);
    const publish = {
      bookId: '0b6f3c1e-2d4a-4f5b-9c8d-7e6f5a4b3c2d',
      name: 'pipo-le-nuage',
      lastAt: new Date(T0 + 1000).toISOString(),
      lastBuildHash: 'a'.repeat(64),
      expiresAt: new Date(T0 + 30 * 86_400_000).toISOString(),
    };
    made.clock.now = T0 + 5000;
    const meta = await made.store.setPublish(b.book.id, publish);
    expect(meta.publish).toMatchObject({ state: 'published', bookId: publish.bookId, name: 'pipo-le-nuage' });
    expect(meta.updatedAt).toBe(before.updatedAt);
    expect((await made.store.setPublish(b.book.id, null)).publish.state).toBe('draft');
  });

  it('duplicates a book under a new id, with its pages and assets, never published', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const asset = await made.store.putAsset(b.book.id, picture('nuage'));
    const page = withPicture(b.pages[1] as Page, asset);
    await made.store.writePage(b.book.id, page);
    const copy = await made.store.duplicate(b.book.id, { title: 'Pipo (copie)' });
    expect(copy.id).not.toBe(b.book.id);
    expect(copy).toMatchObject({ title: 'Pipo (copie)', backupAt: null, pageCount: 6 });
    expect(copy.publish).toMatchObject({ state: 'draft', bookId: null });
    expect(await made.store.readPage(copy.id, page.id)).toEqual({ ok: true, page });
    expect(await (await made.store.asset(copy.id, asset))?.text()).toBe('nuage');
    expect(await made.store.list()).toHaveLength(2);
  });

  it('deletes a book for good: its folder and its summary', async () => {
    const { made } = await make(kind);
    const [a, b] = [newBook('Un'), newBook('Deux')];
    await made.store.create(a);
    await made.store.create(b);
    await made.store.remove(a.book.id);
    expect((await made.store.list()).map(m => m.id)).toEqual([b.book.id]);
    expect((await made.tree.list('projects')).dirs).toEqual([b.book.id]);
    expect(await made.store.open(a.book.id)).toMatchObject({ ok: false });
  });

  it('weighs each book and all of them', async () => {
    const { made } = await make(kind);
    const [a, b] = [newBook('Un'), newBook('Deux')];
    const ma = await made.store.create(a);
    const mb = await made.store.create(b);
    expect(ma.bytes).toBeGreaterThan(0);
    expect(await made.store.bytes()).toBe(ma.bytes + mb.bytes);
    await made.store.open(a.book.id);
    const before = await made.store.bytes(a.book.id);
    await made.store.putAsset(a.book.id, picture('x'.repeat(1000)));
    expect(await made.store.bytes(a.book.id)).toBe(before + 1000);
  });
});

describe.each(KINDS.filter(k => k !== 'memory'))('the books of %s across panels', kind => {
  it('gives the second panel a read only book, then the book once the first closed it', async () => {
    const { made, locks } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    const { made: other } = await make(kind, { scope: made.scope, opfs: made.opfs, locks });
    expect(await made.store.open(b.book.id)).toMatchObject({ writable: true });
    expect(await other.store.open(b.book.id)).toMatchObject({ ok: true, writable: false });
    await expect(other.store.writePage(b.book.id, b.pages[0] as Page)).rejects.toMatchObject({ failure: 'locked' });
    await expect(other.store.rename(b.book.id, 'Non')).rejects.toMatchObject({ failure: 'locked' });
    other.store.close(b.book.id);
    await expect(other.store.remove(b.book.id)).rejects.toMatchObject({ failure: 'locked' });
    made.store.close(b.book.id);
    expect(await other.store.open(b.book.id)).toMatchObject({ writable: true });
  });

  it('keeps each scope to itself', async () => {
    const { made } = await make(kind);
    await made.store.create(newBook());
    const { made: other } = await make(kind);
    expect(await other.store.list()).toEqual([]);
  });
});
