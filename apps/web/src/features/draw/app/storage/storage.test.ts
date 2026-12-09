// Dessin's projects on the device (openspec add-draw-app, « Projets sur l'appareil », « Enregistrement »), against
// fake-indexeddb: one database per scope, a save in one transaction (new blobs in, unreferenced ones out), 10 projects,
// 30 days from the last OPENING (not the last save), 40 MB, a full device said, the memory fallback, and the
// housekeeping across every scope.
import 'fake-indexeddb/auto';
import { addLayer, emptyDocument, FULL_PROFILE, makeImage, projectSnapshot, type DrawDocument } from '@slopesque/draw';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { deleteDb, listDatabases } from '../../../../lib/idb';
import { dbName } from './db';
import { housekeep } from './housekeep';
import { MemoryProjects } from './memory';
import { DAY_MS, MAX_PROJECT_BYTES, STORAGE_ERRORS, openProjects, type ProjectStore } from './index';

const T0 = Date.UTC(2026, 11, 4, 12);
const blank = () => emptyDocument({ format: 'square', background: '#ffffffff', animated: false }, FULL_PROFILE);
const blank_ = () => ({ doc: blank(), blobs: new Map<string, Blob>() });
/** A save without undo steps. */
const work = (w: { doc: DrawDocument; blobs: Map<string, Blob> }, past: DrawDocument[] = []) => ({
  ...w,
  past: past.map(projectSnapshot),
});
const hash = (c: string) => c.repeat(64);
/** A document with one picture per id given (each one a blob of `size` bytes). */
function withPictures(ids: string[], size = 10) {
  let doc: DrawDocument = blank();
  const blobs = new Map<string, Blob>();
  for (const id of ids) {
    doc = { ...doc, assets: { ...doc.assets, [id]: { mime: 'image/webp', w: 10, h: 10, bytes: size } } };
    const r = addLayer(doc, makeImage(doc, { asset: id, w: 10, h: 10 }, { x: 5, y: 5 }), FULL_PROFILE);
    if (!r.ok) throw new Error('layer refused');
    doc = r.doc;
    blobs.set(id, new Blob([new Uint8Array(size)]));
  }
  return { doc, blobs };
}

const stores: ProjectStore[] = [];
async function device(scope = 'http://s|me') {
  const s = await openProjects(scope, Date.now());
  stores.push(s);
  return s;
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T0);
});
afterEach(async () => {
  vi.useRealTimers();
  for (const s of stores.splice(0)) s.close();
  for (const name of (await listDatabases()) ?? []) await deleteDb(name);
});

test('a database per scope; created, listed (most recently opened first), opened with its blobs', async () => {
  const s = await device();
  expect(s.kind).toBe('device');
  expect(await listDatabases()).toEqual([dbName('http://s|me')]);
  const a = await s.create({ name: 'A', ...withPictures([hash('a')]) });
  vi.setSystemTime(T0 + 1000);
  await s.create({ name: 'B', ...blank_() });
  expect((await s.list()).map(p => p.name)).toEqual(['B', 'A']);
  vi.setSystemTime(T0 + 2000);
  const o = await s.open(a.id);
  if (!o.ok) throw new Error('refused');
  expect(o.meta.openedAt).toBe(T0 + 2000);
  expect(await o.blobs.get(hash('a'))?.arrayBuffer()).toHaveProperty('byteLength', 10);
  expect(o.doc.layers).toHaveLength(1);
  expect((await s.list()).map(p => p.name)).toEqual(['A', 'B']);
  expect((await device('http://s|other')).kind).toBe('device');
  expect((await listDatabases())?.length).toBe(2);
});

test('a save keeps the new blobs and deletes the ones no longer referenced, in one transaction', async () => {
  const s = await device();
  const p = await s.create({ name: 'P', ...withPictures([hash('a'), hash('b')]) });
  const next = withPictures([hash('b'), hash('c')], 20);
  const meta = await s.save(p.id, work(next));
  expect(meta).toMatchObject({ layers: 2, animated: false, savedAt: T0 });
  const o = await s.open(p.id);
  if (!o.ok) throw new Error('refused');
  expect([...o.blobs.keys()].sort()).toEqual([hash('b'), hash('c')]);
  expect(o.blobs.get(hash('b'))?.size).toBe(10); // already stored: not written again
});

for (const kind of ['device', 'memory'] as const)
  test(`${kind}: the preview replaced by the next one, fresh until a save, deleted with its project`, async () => {
    const s = kind === 'device' ? await device() : new MemoryProjects(`p|${Math.random()}`);
    const p = await s.create({ name: 'P', ...blank_() });
    expect((await s.list())[0]).toMatchObject({ thumb: null, fresh: false });
    await s.preview(p.id, new Blob(['thumb']));
    expect((await s.list())[0]).toMatchObject({ fresh: true });
    expect((await s.list())[0].thumb?.size).toBe(5);
    vi.setSystemTime(T0 + 1000);
    await s.save(p.id, work(blank_()));
    expect((await s.list())[0]).toMatchObject({ fresh: false }); // kept, shown, made again when left
    expect((await s.list())[0].thumb?.size).toBe(5);
    await s.preview(p.id, new Blob(['second']));
    expect((await s.list())[0]).toMatchObject({ fresh: true });
    expect((await s.list())[0].thumb?.size).toBe(6); // the old one replaced
    const copy = await s.duplicate(p.id, 'P (2)');
    expect((await s.list()).find(x => x.id === copy.id)).toMatchObject({ fresh: true });
    await s.remove(p.id);
    expect((await s.list()).map(x => x.id)).toEqual([copy.id]);
    await expect(s.preview(p.id, new Blob(['x']))).rejects.toMatchObject({ failure: 'gone' });
  });

test('the 30 days count from the last opening, not the last save', async () => {
  const s = await device();
  const p = await s.create({ name: 'P', ...blank_() });
  vi.setSystemTime(T0 + 29 * DAY_MS);
  await s.save(p.id, work(blank_()));
  expect(await s.sweep(T0 + 30 * DAY_MS - 1)).toBe(0);
  expect(await s.sweep(T0 + 30 * DAY_MS)).toBe(1);
  expect(await s.list()).toEqual([]);
  await expect(s.open(p.id)).rejects.toMatchObject({ failure: 'gone' });
});

test('10 projects at most: the 11th and a duplicate past 10 refused, never one deleted silently', async () => {
  const s = await device();
  const made = [];
  for (let i = 0; i < 10; i++) made.push(await s.create({ name: `P${i}`, ...blank_() }));
  await expect(s.create({ name: 'P10', ...blank_() })).rejects.toMatchObject({ failure: 'full' });
  await expect(s.duplicate(made[0].id, 'copie')).rejects.toMatchObject({ failure: 'full' });
  expect(await s.list()).toHaveLength(10);
  await s.remove(made[3].id);
  const copy = await s.duplicate(made[0].id, 'P0 (copie)');
  expect(copy.name).toBe('P0 (copie)');
  expect(await s.list()).toHaveLength(10);
});

test('a duplicate has its own blobs; deleting a project deletes its blobs only', async () => {
  const s = await device();
  const p = await s.create({ name: 'P', ...withPictures([hash('a')]) });
  const copy = await s.duplicate(p.id, 'P (copie)');
  await s.remove(p.id);
  const o = await s.open(copy.id);
  expect(o.ok && o.blobs.size).toBe(1);
  await s.rename(copy.id, 'Renommé');
  expect((await s.list())[0].name).toBe('Renommé');
});

test('40 MB per project: a save or a creation past it refused with its message', async () => {
  const s = await device();
  const p = await s.create({ name: 'P', ...blank_() });
  const big = withPictures([hash('a')], MAX_PROJECT_BYTES);
  await expect(s.save(p.id, work(big))).rejects.toThrow(STORAGE_ERRORS['too-big']);
  await expect(s.create({ name: 'Q', ...big })).rejects.toMatchObject({ failure: 'too-big' });
});

test('a full device (QuotaExceededError) is said as such; nothing half written', async () => {
  const s = await device();
  const p = await s.create({ name: 'P', ...blank_() });
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  const next = withPictures([hash('a')]);
  await expect(s.save(p.id, work(next))).rejects.toThrow(STORAGE_ERRORS.quota);
  put.mockRestore();
  const o = await s.open(p.id);
  expect(o.ok && o.doc.layers.length).toBe(0);
  expect(o.ok && o.blobs.size).toBe(0);
});

test('a document the model refuses does not open: said, and kept', async () => {
  const s = await device();
  const p = await s.create({ name: 'P', ...blank_() });
  const doc = blank();
  await s.save(p.id, work({ doc: { ...doc, canvas: { ...doc.canvas, width: 0 } }, blobs: new Map() })); // a canvas of no width
  const o = await s.open(p.id);
  expect(o.ok).toBe(false);
  expect(await s.list()).toHaveLength(1);
});

test('without IndexedDB: the projects in memory, the same rules', async () => {
  const s = new MemoryProjects('http://s|me');
  expect(s.kind).toBe('memory');
  const p = await s.create({ name: 'P', ...withPictures([hash('a')]) });
  for (let i = 0; i < 9; i++) await s.create({ name: `Q${i}`, ...blank_() });
  await expect(s.create({ name: 'R', ...blank_() })).rejects.toMatchObject({ failure: 'full' });
  const o = await s.open(p.id);
  expect(o.ok && o.blobs.size).toBe(1);
  expect(await new MemoryProjects('http://s|me').list()).toHaveLength(10); // the panel's life, per scope
  expect(await s.sweep(T0 + 30 * DAY_MS)).toBe(10);
});

test('IndexedDB refusing to open: openProjects works in memory', async () => {
  const open = vi.spyOn(indexedDB, 'open').mockImplementation(() => {
    throw new DOMException('refused', 'InvalidStateError');
  });
  const s = await device('http://s|private');
  open.mockRestore();
  expect(s.kind).toBe('memory');
});

test('the housekeeping sweeps every slp-draw database, other databases untouched', async () => {
  const a = await device('http://s|a'),
    b = await device('http://t|b');
  const old = await a.create({ name: 'old', ...withPictures([hash('a')]) });
  await b.create({ name: 'old too', ...blank_() });
  vi.setSystemTime(T0 + 20 * DAY_MS);
  const fresh = await a.create({ name: 'fresh', ...blank_() });
  expect(await housekeep(T0 + 31 * DAY_MS)).toBe(2);
  expect((await a.list()).map(p => p.id)).toEqual([fresh.id]);
  expect(await b.list()).toEqual([]);
  await expect(a.open(old.id)).rejects.toMatchObject({ failure: 'gone' });
});
