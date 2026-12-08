// The undo steps kept with a project (openspec add-draw-app, « Annuler et rétablir », « Projets sur l'appareil »),
// against fake-indexeddb and in memory: reopened (even by a new store: the panel closed), the 10 last steps undo one by
// one; a picture only the history needs is kept, once, then deleted with it; the steps drop past the 40 MB, never the
// save; a database of version 1 opens with its projects; a history that can't be read is left out.
import 'fake-indexeddb/auto';
import {
  addInkStroke,
  addLayer,
  createHistory,
  emptyDocument,
  FULL_PROFILE,
  makeImage,
  projectSnapshot,
  removeLayers,
  makeComp,
  undo,
  type DrawDocument,
  type Snapshot,
} from '@slopesque/draw';
import { afterEach, expect, test, vi } from 'vitest';
import { deleteDb, listDatabases, openDb, request, transact } from '../../../../lib/idb';
import { B, dbName, DB_VERSION, H, P, upgrade } from './db';
import { MemoryProjects } from './memory';
import { MAX_PROJECT_BYTES, openProjects, type ProjectStore } from './index';

const blank = () => emptyDocument({ format: 'square', background: '#ffffffff', animated: false });
const hash = (c: string) => c.repeat(64);
const KEPT = FULL_PROFILE.limits.keptHistory;
/** Steps at the project's level; their documents. */
const at = (docs: DrawDocument[]) => docs.map(projectSnapshot);
const docsOf = (past: readonly Snapshot[]) => past.map(p => p.doc);

/** The documents after each of `n` brush strokes, the first one blank. */
function strokes(n: number): DrawDocument[] {
  const docs = [blank()];
  let layer: string | null = null;
  for (let i = 0; i < n; i++) {
    const pts = [i * 10, 20, i * 10 + 30, 40, i * 10 + 60, 20];
    const o = { pts, size: 6, colour: '#112233ff', smoothing: 0.5, thinning: 0.5 };
    const r = addInkStroke(docs[i], o, { layer, fresh: false }, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    layer ??= r.layer;
    docs.push(r.doc);
  }
  return docs;
}

/** `doc` with a picture (asset `c`, `bytes` as the model knows it). */
function withPicture(doc: DrawDocument, c: string, bytes: number) {
  const d = { ...doc, assets: { ...doc.assets, [hash(c)]: { mime: 'image/webp', w: 10, h: 10, bytes } } };
  const r = addLayer(d, makeImage(d, { asset: hash(c), w: 10, h: 10 }, { x: 5, y: 5 }), FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  return r.doc;
}

const SCOPE = 'http://s|me';
const stores: ProjectStore[] = [];
async function device() {
  const s = await openProjects(SCOPE);
  stores.push(s);
  return s;
}
afterEach(async () => {
  for (const s of stores.splice(0)) s.close();
  for (const name of (await listDatabases()) ?? []) await deleteDb(name);
});

async function reopened(s: ProjectStore, id: string) {
  const o = await s.open(id);
  if (!o.ok) throw new Error('refused');
  return o;
}

for (const kind of ['device', 'memory'] as const)
  test(`${kind}: 12 strokes, reopened, the last 10 undone one by one; the first two stay`, async () => {
    const make = kind === 'device' ? device : () => Promise.resolve(new MemoryProjects(`${SCOPE}|${Math.random()}`));
    const s = await make();
    const docs = strokes(12);
    const p = await s.create({ name: 'P', doc: docs[0], blobs: new Map() });
    await s.save(p.id, { doc: docs[12], blobs: new Map(), past: at(docs.slice(2, 12)) });
    if (kind === 'device') s.close(); // the panel closed: a new store reads it back
    const o = await reopened(kind === 'device' ? await make() : s, p.id);
    expect(o.past).toHaveLength(KEPT);
    let h = createHistory(o.doc, FULL_PROFILE.limits, o.past);
    for (let i = 11; i >= 2; i--) {
      h = undo(h).history;
      expect(h.present.doc).toEqual(docs[i]);
    }
    expect(undo(h).history).toBe(h); // Rétablir starts empty, the two first strokes stay
    expect(h.future).toHaveLength(KEPT);
  });

test('a picture only the history needs is kept once, given back with the project, then deleted with the steps', async () => {
  const s = await device();
  const photo = withPicture(blank(), 'c', 2_000_000);
  const blobs = new Map([[hash('c'), new Blob([new Uint8Array(100)])]]);
  const p = await s.create({ name: 'P', doc: photo, blobs });
  const moved = Array.from({ length: 5 }, (_, i) => ({ ...photo, view: { ...photo.view, step: 8 * (i + 1) } }));
  const gone = removeLayers({ ...moved[4], assets: {} }, [photo.layers[0].id]);
  const meta = await s.save(p.id, { doc: gone, blobs: new Map(), past: at([photo, ...moved]) });
  expect(meta.bytes).toBeGreaterThan(2_000_000); // counted once, not six times
  expect(meta.bytes).toBeLessThan(2_100_000);
  const o = await reopened(s, p.id);
  expect([...o.blobs.keys()]).toEqual([hash('c')]);
  expect(o.past[0].doc.layers).toHaveLength(1);
  await s.save(p.id, { doc: gone, blobs: new Map(), past: [] });
  expect((await reopened(s, p.id)).blobs.size).toBe(0);
});

for (const kind of ['device', 'memory'] as const)
  test(`${kind}: a picture deleted leaves the saved document; its blob stays while a kept step or a composition references it`, async () => {
    const s = kind === 'device' ? await device() : new MemoryProjects(`${SCOPE}|${Math.random()}`);
    const two = withPicture(withPicture(blank(), 'a', 100), 'b', 100);
    const blobs = new Map([hash('a'), hash('b')].map(id => [id, new Blob([new Uint8Array(100)])]));
    const p = await s.create({ name: 'P', doc: two, blobs });
    const [a, b] = two.layers;
    const inner = makeComp(two, { layers: [a], timeline: { frames: [{ id: 'f1', ms: 100 }] }, playback: 'loop' });
    const held = { ...two, layers: [b, inner] }; // the picture « a » inside a composition
    const gone = removeLayers(held, [b.id]); // the record of « b » still listed by the operation
    expect(Object.keys(gone.assets)).toHaveLength(2);
    await s.save(p.id, { doc: gone, blobs: new Map(), past: at([two]) });
    let o = await reopened(s, p.id);
    expect(Object.keys(o.doc.assets)).toEqual([hash('a')]); // the saved document without the record
    expect([...o.blobs.keys()].sort()).toEqual([hash('a'), hash('b')]); // « b »: the kept step still shows it
    expect(docsOf(o.past)).toEqual([two]);
    await s.save(p.id, { doc: o.doc, blobs: new Map(), past: [] }); // no step references « b » any more
    o = await reopened(s, p.id);
    expect([...o.blobs.keys()]).toEqual([hash('a')]); // « a », in the composition, never touched
  });

test('a project kept with unreferenced assets opens without them, its kept steps read back whole', async () => {
  const s = await device();
  const photo = withPicture(blank(), 'c', 100);
  const blobs = new Map([[hash('c'), new Blob([new Uint8Array(100)])]]);
  const p = await s.create({ name: 'P', doc: photo, blobs });
  const listed = removeLayers(photo, [photo.layers[0].id]);
  await transact(await openDb(dbName(SCOPE), DB_VERSION, upgrade), [P], 'readwrite', async tx => {
    const store = tx.objectStore(P);
    const r = (await request(store.get(p.id))) as Record<string, unknown>;
    await request(store.put({ ...r, doc: listed })); // as a save before the prune wrote it
  });
  const o = await reopened(s, p.id);
  expect(o.doc.assets).toEqual({});
  expect(o.blobs.has(hash('c'))).toBe(true);
});

test('past the 40 MB the oldest steps drop; the save goes through', async () => {
  const s = await device();
  const big = withPicture(blank(), 'a', MAX_PROJECT_BYTES - 1_000_000); // its blob already counted by the model
  const p = await s.create({ name: 'P', doc: big, blobs: new Map() });
  const other = withPicture(big, 'b', 2_000_000);
  const later = { ...big, view: { ...big.view, step: 8 } };
  const blobs = new Map([[hash('b'), new Blob(['b'])]]);
  const meta = await s.save(p.id, { doc: later, blobs, past: at([other, big]) });
  expect(meta.bytes).toBeLessThanOrEqual(MAX_PROJECT_BYTES);
  const o = await reopened(s, p.id);
  expect(docsOf(o.past)).toEqual([big]); // the step with the second picture dropped, the newer one kept
  expect(o.blobs.has(hash('b'))).toBe(false);
});

test('a save writes only the new step; an undo none; a duplicate has the steps too', async () => {
  const s = await device();
  const docs = strokes(4);
  const p = await s.create({ name: 'P', doc: docs[0], blobs: new Map() });
  const put = vi.spyOn(IDBObjectStore.prototype, 'put');
  const written = () => put.mock.contexts.filter(c => c instanceof IDBObjectStore && c.name === H).length;
  await s.save(p.id, { doc: docs[3], blobs: new Map(), past: at(docs.slice(0, 3)) });
  expect(written()).toBe(3);
  await s.save(p.id, { doc: docs[4], blobs: new Map(), past: at(docs.slice(0, 4)) });
  expect(written()).toBe(4);
  await s.save(p.id, { doc: docs[3], blobs: new Map(), past: at(docs.slice(0, 3)) }); // undone
  expect(written()).toBe(4);
  put.mockRestore();
  expect(docsOf((await reopened(s, p.id)).past)).toEqual(docs.slice(0, 3));
  const copy = await s.duplicate(p.id, 'P (copie)');
  expect(docsOf((await reopened(s, copy.id)).past)).toEqual(docs.slice(0, 3));
  await s.remove(copy.id);
  const db = await openDb(dbName(SCOPE), DB_VERSION, upgrade);
  expect(await transact(db, H, 'readonly', tx => request(tx.objectStore(H).count()))).toBe(3);
  db.close();
});

test('steps that cannot be read are left out, the project opens', async () => {
  const s = await device();
  const docs = strokes(3);
  const p = await s.create({ name: 'P', doc: docs[0], blobs: new Map() });
  await s.save(p.id, { doc: docs[3], blobs: new Map(), past: at(docs.slice(0, 3)) });
  const db = await openDb(dbName(SCOPE), DB_VERSION, upgrade);
  await transact(db, H, 'readwrite', async tx => {
    const h = tx.objectStore(H);
    for (const row of (await request(h.getAll())) as object[]) await request(h.put({ ...row, delta: { k: 'z' } }));
  });
  db.close();
  const o = await reopened(s, p.id);
  expect(o.doc).toEqual(docs[3]);
  expect(o.past).toEqual([]);
});

test('a database of version 1 (no history) is migrated: its projects open, then keep their steps', async () => {
  const docs = strokes(2);
  const old = await openDb(dbName(SCOPE), 1, db => {
    db.createObjectStore(P, { keyPath: 'id' }).createIndex('openedAt', 'openedAt');
    db.createObjectStore(B, { keyPath: ['project', 'id'] }).createIndex('project', 'project');
  });
  const now = Date.now();
  const meta = { name: 'Ancien', createdAt: now, openedAt: now, savedAt: now, bytes: 1, layers: 0, animated: false };
  await transact(old, P, 'readwrite', tx => request(tx.objectStore(P).add({ id: 'p1', ...meta, doc: docs[0] })));
  old.close();
  const s = await device();
  expect((await s.list()).map(p => p.name)).toEqual(['Ancien']);
  expect((await reopened(s, 'p1')).past).toEqual([]);
  await s.save('p1', { doc: docs[2], blobs: new Map(), past: at(docs.slice(0, 2)) });
  expect(docsOf((await reopened(s, 'p1')).past)).toEqual(docs.slice(0, 2));
});
