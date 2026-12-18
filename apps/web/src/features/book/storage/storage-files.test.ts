// The books' storage, the same tests for its three trees: the versions (a page unchanged never copied again), the
// sweep of unused files, the `.mph` round trip and its refusals, the repair of a book's pages, the index made again.
import { BOOK_FILE, MPH_INFO, pagePath, type Page } from '@slopesque/book';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { KINDS, make, newBook, picture, T0, withPicture } from './test-support';

const entries = async (blob: Blob) => unzipSync(new Uint8Array(await blob.arrayBuffer()));

describe.each(KINDS)('the books in %s', kind => {
  it('keeps versions without copying a page again, and restores one', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const id = b.book.id;
    await made.store.create(b);
    await made.store.open(id);
    const v1 = await made.store.saveVersion(id, { name: 'Premier jet', origin: 'manual' });
    const page = { ...(b.pages[1] as Page), name: 'La pluie' };
    await made.store.writePage(id, page);
    made.tree.writes.length = 0;
    made.clock.now = T0 + 1000;
    const v2 = await made.store.saveVersion(id, { name: 'Avec la pluie', origin: 'export' });
    const copied = made.tree.writes.filter(w => w.includes(`/versions/${v2.id}/pages/`));
    expect(copied).toEqual([`projects/${id}/versions/${v2.id}/${pagePath(page.id)}`]);
    expect((await made.store.versions(id)).map(v => v.name)).toEqual(['Avec la pluie', 'Premier jet']);
    expect(await made.store.versionCover(id, v1.id)).toBeNull();

    made.clock.now = T0 + 2000;
    const restored = await made.store.restore(id, v1.id);
    expect(restored.id).toBe(id);
    expect(await made.store.readPage(id, page.id)).toEqual({ ok: true, page: b.pages[1] });
    const names = (await made.store.versions(id)).map(v => v.name);
    expect(names).toEqual(['Avant « Premier jet »', 'Avec la pluie', 'Premier jet']);
    await made.store.removeVersion(id, v2.id);
    expect(await made.store.versions(id)).toHaveLength(2);
  });

  it('removes the file of a page the skeleton no longer names, never one it names', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const id = b.book.id;
    await made.store.create(b);
    await made.store.open(id);
    const [, gone, kept] = b.book.pages;
    await made.store.removePage(id, kept.id);
    expect((await made.store.readPage(id, kept.id)).ok).toBe(true);
    await made.store.writeBook(id, { ...b.book, pages: b.book.pages.filter(p => p.id !== gone.id) });
    await made.store.removePage(id, gone.id);
    expect(await made.tree.read(`projects/${id}/${pagePath(gone.id)}`)).toBeNull();
    expect((await made.store.readPage(id, kept.id)).ok).toBe(true);
  });

  it('keeps the cover’s thumbnail with a version, as it was then', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const id = b.book.id;
    await made.store.create(b);
    await made.store.open(id);
    const cover = b.book.pages[0];
    const hash = 'c'.repeat(64);
    await made.store.putThumb(id, cover.id, hash, new Blob(['couverture'], { type: 'image/webp' }));
    const pages = b.book.pages.map((p, i) => (i === 0 ? { ...p, thumbHash: hash } : p));
    await made.store.writeBook(id, { ...b.book, pages });
    const v = await made.store.saveVersion(id, { name: 'Avec sa couverture', origin: 'manual' });
    await made.store.putThumb(id, cover.id, 'd'.repeat(64), new Blob(['autre'], { type: 'image/webp' }));
    expect(await (await made.store.versionCover(id, v.id))?.text()).toBe('couverture');
    expect(await made.store.versionCover(id, 'gone')).toBeNull();
  });

  it('sweeps the assets and thumbnails nothing uses, never one put since the book opened', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const id = b.book.id;
    await made.store.create(b);
    await made.store.open(id);
    const kept = await made.store.putAsset(id, picture('gardée'));
    const dropped = await made.store.putAsset(id, picture('oubliée'));
    await made.store.writePage(id, withPicture(b.pages[1] as Page, kept));
    expect(await made.store.sweep(id)).toBe(0);
    made.store.close(id);
    await made.store.open(id);
    await made.store.putThumb(id, (b.pages[0] as Page).id, 'old0', picture('vieille'));
    expect(await made.store.sweep(id)).toBe(picture('oubliée').size + picture('vieille').size);
    expect(await made.store.asset(id, kept)).not.toBeNull();
    expect(await made.store.asset(id, dropped)).toBeNull();
  });

  it('keeps an asset a version still uses', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const id = b.book.id;
    await made.store.create(b);
    await made.store.open(id);
    const asset = await made.store.putAsset(id, picture('ancienne'));
    await made.store.writePage(id, withPicture(b.pages[1] as Page, asset));
    await made.store.saveVersion(id, { name: 'Avec', origin: 'manual' });
    await made.store.writePage(id, b.pages[1] as Page);
    made.store.close(id);
    await made.store.open(id);
    await made.store.sweep(id);
    expect(await made.store.asset(id, asset)).not.toBeNull();
  });

  it('gives a .mph back identical, under a new id, without its versions', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const id = b.book.id;
    await made.store.create(b);
    await made.store.open(id);
    const asset = await made.store.putAsset(id, picture('nuage'));
    await made.store.putAsset(id, picture('inutile'));
    const page = withPicture(b.pages[1] as Page, asset);
    await made.store.writePage(id, page);
    await made.store.saveVersion(id, { name: 'V', origin: 'manual' });
    const { blob: mph, name } = await made.store.exportMph(id);
    expect(name).toBe('pipo-le-petit-nuage.mph');
    expect(mph.type).toBe('application/x-mph+zip');
    const names = Object.keys(await entries(mph));
    expect(names).toContain(MPH_INFO);
    expect(names.filter(n => n.startsWith('assets/'))).toHaveLength(1);
    expect(names.some(n => n.startsWith('versions/'))).toBe(false);

    const meta = await made.store.importMph(mph);
    expect(meta.id).not.toBe(id);
    expect(meta.title).toBe(b.book.title);
    const opened = await made.store.open(meta.id);
    expect(opened.ok && opened.book.pages.map(p => p.id)).toEqual(b.book.pages.map(p => p.id));
    for (const p of b.pages)
      expect(await made.store.readPage(meta.id, p.id)).toEqual({ ok: true, page: p.id === page.id ? page : p });
    expect(await (await made.store.asset(meta.id, asset))?.text()).toBe('nuage');
    expect(await made.store.versions(meta.id)).toEqual([]);
  });

  it.each([
    ['a file that is no zip', () => new Blob(['pas un zip']), 'pas un projet'],
    ['a page missing', (z: Record<string, Uint8Array>, pageId: string) => drop(z, pagePath(pageId)), 'une page'],
    ['an asset missing', (z: Record<string, Uint8Array>) => drop(z, 'assets/'), 'une image'],
    ['an asset changed', (z: Record<string, Uint8Array>) => change(z, 'assets/'), 'une image'],
    ['a newer project', (z: Record<string, Uint8Array>) => newer(z), 'plus récente'],
    ['a skeleton that does not read', (z: Record<string, Uint8Array>) => broken(z), 'abîmé'],
  ])('refuses %s and creates nothing', async (_, spoil, said) => {
    const { made } = await make(kind);
    const b = newBook();
    const id = b.book.id;
    await made.store.create(b);
    await made.store.open(id);
    await made.store.writePage(id, withPicture(b.pages[1] as Page, await made.store.putAsset(id, picture('n'))));
    const zip = await entries((await made.store.exportMph(id)).blob);
    const file = spoil(zip, (b.pages[1] as Page).id);
    await expect(made.store.importMph(file)).rejects.toMatchObject({
      failure: 'mph',
      message: expect.stringContaining(said),
    });
    expect(await made.store.list()).toHaveLength(1);
    expect((await made.tree.list('projects')).dirs).toEqual([id]);
  });

  it('makes a missing page again blank and puts a lost page aside as it opens', async () => {
    const { made } = await make(kind);
    const b = newBook();
    const id = b.book.id;
    await made.store.create(b);
    const missing = b.pages[2] as Page;
    await made.tree.remove(`projects/${id}/${pagePath(missing.id)}`);
    await made.tree.write(`projects/${id}/pages/01JABCDEFG0000000000000000.json`, new Blob(['{}']));
    const opened = await made.store.open(id);
    expect(opened.ok && opened.repaired).toEqual([`La page « ${missing.name} » manquait : elle est vide.`]);
    const back = await made.store.readPage(id, missing.id);
    expect(back.ok && back.page.draw.layers).toEqual([]);
    expect((await made.tree.list(`projects/${id}/pages/.orphans`)).files).toEqual(['01JABCDEFG0000000000000000.json']);
  });

  it('makes its index again from the books, and sets it right against their folders', async () => {
    const { made, locks } = await make(kind);
    const [a, b] = [newBook('Un'), newBook('Deux')];
    await made.store.create(a);
    await made.store.create(b);
    expect((await made.store.rebuild()).map(m => m.title)).toEqual(['Deux', 'Un']);
    await made.tree.removeDir(`projects/${a.book.id}`);
    expect((await made.store.reconcile()).map(m => m.title)).toEqual(['Deux']);
    if (kind === 'memory') return;
    // a book written by another panel, missing from this index: found by the folders' listing
    const { made: other } = await make(kind, { scope: made.scope, opfs: made.opfs, locks });
    expect((await other.store.list()).map(m => m.title)).toEqual(['Deux']);
  });

  it('leaves no folder when a duplicate fails midway', async () => {
    const { made } = await make(kind);
    const b = newBook();
    await made.store.create(b);
    await made.tree.remove(`projects/${b.book.id}/${pagePath((b.pages[1] as Page).id)}`);
    const before = await made.store.files.ids();
    await expect(made.store.duplicate(b.book.id, { title: 'Copie' })).rejects.toThrow();
    expect(await made.store.files.ids()).toEqual(before);
  });

  it.runIf(kind === 'opfs')('leaves no folder when a creation fails midway', async () => {
    const { made } = await make(kind);
    if (made.opfs) made.opfs.failWrites = true;
    await expect(made.store.create(newBook())).rejects.toThrow();
    if (made.opfs) made.opfs.failWrites = false;
    expect(await made.store.files.ids()).toEqual([]);
  });

  it('lists from the index without reading a file', async () => {
    if (kind !== 'opfs') return;
    const { made } = await make(kind);
    await made.store.list();
    for (const t of ['Un', 'Deux', 'Trois']) await made.store.create(newBook(t));
    const fs = made.opfs;
    if (!fs) return;
    fs.reads = 0;
    expect(await made.store.list()).toHaveLength(3);
    expect(fs.reads).toBe(0);
  });
});

function zipOf(z: Record<string, Uint8Array>) {
  return new Blob([new Uint8Array(zipSync(z))]);
}
function drop(z: Record<string, Uint8Array>, start: string) {
  for (const k of Object.keys(z)) if (k.startsWith(start)) delete z[k];
  return zipOf(z);
}
function change(z: Record<string, Uint8Array>, start: string) {
  for (const k of Object.keys(z)) if (k.startsWith(start)) z[k] = strToU8('autre chose');
  return zipOf(z);
}
function newer(z: Record<string, Uint8Array>) {
  z[MPH_INFO] = strToU8(JSON.stringify({ mphVersion: 99, extensionVersion: '9.0.0' }));
  return zipOf(z);
}
function broken(z: Record<string, Uint8Array>) {
  z[BOOK_FILE] = strToU8('{"schemaVersion":1');
  return zipOf(z);
}
