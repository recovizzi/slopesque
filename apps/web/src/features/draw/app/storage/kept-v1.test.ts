// A project saved by the first version of Dessin (openspec add-draw-motion, « Document v2 et anciens projets »): its
// record as the device store wrote it — a v1 document (an animation with cells, stamps, an imported source, a span)
// and its 10 kept steps in v1 (fixtures/v1-project.json, made by the v1 model) — opens migrated, its steps undo one by
// one at the project's level, and the next save writes it in v3 (its steps in v2 again, new keys), read back the same. Its
// database is the one of that time (version 2: the document inside the project's record), migrated to version 3 as it
// opens: the document moved to `docs`, the record listed without it, its blobs and steps untouched.
import 'fake-indexeddb/auto';
import { createHistory, FULL_PROFILE, undo } from '@slopesque/draw';
import { afterEach, expect, test } from 'vitest';
import { deleteDb, listDatabases, openDb, request, transact } from '../../../../lib/idb';
import { B, D, dbName, DB_VERSION, H, P, upgrade } from './db';
import project from './fixtures/v1-project.json';
import { openProjects, type ProjectStore } from './index';

const SCOPE = 'http://s|v1';
const stores: ProjectStore[] = [];
afterEach(async () => {
  for (const s of stores.splice(0)) s.close();
  for (const name of (await listDatabases()) ?? []) await deleteDb(name);
});

/** A JSON value without the fields v2 and v3 add (`motion: null`, `pin: null`), a text's `box` as v1's `boxWidth`. */
function v1Shape(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(v1Shape);
  if (typeof x !== 'object' || x === null) return x;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(x))
    if (k === 'box' && v === null) out.boxWidth = null;
    else if (!((k === 'motion' || k === 'pin') && v === null)) out[k] = v1Shape(v);
  return out;
}
const asV1 = (doc: unknown) => ({ ...(v1Shape(doc) as object), v: 1 });

/** The v1 project written as the device store of the first version wrote it. */
async function storedV1() {
  const db = await openDb(dbName(SCOPE), 2, upgrade);
  const now = Date.now();
  const meta = { name: 'Ancien', createdAt: now, openedAt: now, savedAt: now, bytes: 1, layers: 3, animated: true };
  await transact(db, [P, B, H], 'readwrite', async tx => {
    const history = project.steps.map(s => s.key);
    await request(tx.objectStore(P).put({ id: 'p1', ...meta, doc: project.doc, thumb: new Blob(['old']), history }));
    for (const s of project.steps) await request(tx.objectStore(H).put({ ...s, project: 'p1' }));
    for (const id of Object.keys(project.doc.assets))
      await request(tx.objectStore(B).put({ project: 'p1', id, blob: new Blob([id]) }));
  });
  db.close();
  const s = await openProjects(SCOPE);
  stores.push(s);
  return s;
}

async function opened(s: ProjectStore) {
  const o = await s.open('p1');
  if (!o.ok) throw new Error(o.issues.join('\n'));
  return o;
}

/** The records of the database, as stored. */
async function records() {
  const db = await openDb(dbName(SCOPE), DB_VERSION, upgrade);
  const all = await transact(db, [P, D, H], 'readonly', async tx => ({
    record: (await request(tx.objectStore(P).get('p1'))) as Record<string, unknown>,
    doc: ((await request(tx.objectStore(D).get('p1'))) as { doc: { v: number } }).doc,
    steps: (await request(tx.objectStore(H).getAll())) as { key: string; v: number; level?: unknown }[],
  }));
  db.close();
  return all;
}

test('a v1 project opens migrated; its 10 kept steps undo one by one, at the project', async () => {
  const o = await opened(await storedV1());
  expect(o.doc.v).toBe(3);
  expect(asV1(o.doc)).toEqual(project.doc);
  expect(o.past).toHaveLength(10);
  expect(o.past.map(p => p.level)).toEqual(o.past.map(() => []));
  o.past.forEach((p, i) => expect(asV1(p.doc)).toEqual(project.past[i]));
  let h = createHistory(o.doc, FULL_PROFILE.limits, o.past);
  for (let i = 9; i >= 0; i--) {
    const move = undo(h);
    h = move.history;
    expect(asV1(h.present.doc)).toEqual(project.past[i]);
    expect(move.level).toEqual([]);
  }
  expect((await records()).doc.v).toBe(1); // opening writes nothing
});

test('version 2 migrated: the document out of the listed record; the animation’s old preview shown, made again', async () => {
  const s = await storedV1();
  const r = await records();
  expect(r.record).not.toHaveProperty('doc');
  expect(r.doc.v).toBe(1);
  expect(r.steps).toHaveLength(10);
  const [listed] = await s.list();
  expect(listed).toMatchObject({ id: 'p1', name: 'Ancien', layers: 3, animated: true, fresh: false });
  expect(listed.thumb?.size).toBe(3); // kept until its first frame is rendered
  expect((await opened(s)).blobs.size).toBe(Object.keys(project.doc.assets).length);
});

test('the next save writes it in v3, its steps again in v2; read back the same', async () => {
  const s = await storedV1();
  const o = await opened(s);
  await s.save('p1', { doc: o.doc, blobs: new Map(), past: o.past });
  const r = await records();
  expect(r.doc.v).toBe(3);
  expect(r.steps).toHaveLength(10);
  expect(r.steps.every(st => st.v === 2 && Array.isArray(st.level))).toBe(true);
  const old = new Set(project.steps.map(st => st.key));
  expect(r.steps.some(st => old.has(st.key))).toBe(false);
  const again = await opened(s);
  expect(again.doc).toEqual(o.doc);
  expect(again.past.map(p => p.doc)).toEqual(o.past.map(p => p.doc));
});
