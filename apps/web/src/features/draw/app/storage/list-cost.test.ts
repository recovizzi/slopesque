// What listing the projects costs (design.md § 11): the home reads the `projects` store only — ten small records, each
// its meta and its preview —, never a document. Measured against fake-indexeddb (a structured clone per record read,
// as a browser does) with ten projects of about 2 MB of document each: the records as version 2 kept them (the
// document inside, read whole by the list) against version 3's. The numbers are printed for the bench note.
import 'fake-indexeddb/auto';
import { emptyDocument, FULL_PROFILE } from '@slopesque/draw';
import { afterEach, expect, test } from 'vitest';
import { deleteDb, listDatabases, openDb, request, transact } from '../../../../lib/idb';
import { D, dbName, P, upgrade } from './db';
import { MAX_PROJECTS } from './rules';
import { openProjects, type ProjectStore } from './index';

const SCOPE = 'http://s|bench';
const stores: ProjectStore[] = [];
afterEach(async () => {
  for (const s of stores.splice(0)) s.close();
  for (const name of (await listDatabases()) ?? []) await deleteDb(name);
});

/** A document of about `mb` MB of JSON: brush strokes of many points (its validity does not matter to the list). */
function heavy(mb: number) {
  const doc = emptyDocument({ format: 'square', background: null, animated: false }, FULL_PROFILE);
  const pts = Array.from({ length: 20_000 }, (_, i) => Math.round(Math.sin(i) * 1000) / 7);
  const strokes = Array.from({ length: Math.ceil((mb * 1_000_000) / JSON.stringify(pts).length) }, (_, i) => ({
    id: `s${i}`,
    pts: pts.map(x => x + i), // each its own (a structured clone writes a shared array once)
  }));
  return { ...doc, layers: [{ id: 'ink', kind: 'ink', strokes }] };
}

const preview = () => new Blob([new Uint8Array(12_000)], { type: 'image/webp' });

/** The mean time of `n` runs of `f`, in ms. */
async function timed(f: () => Promise<unknown>, n = 5) {
  await f();
  const t0 = performance.now();
  for (let i = 0; i < n; i++) await f();
  return (performance.now() - t0) / n;
}

test('listing ten projects of 2 MB each reads their records only, far cheaper than with their documents', async () => {
  const doc = heavy(2);
  const now = Date.now();
  const meta = (i: number) => ({
    id: `p${i}`,
    name: `P${i}`,
    createdAt: now,
    openedAt: now + i,
    savedAt: now,
    bytes: 2_000_000,
    layers: 1,
    animated: false,
  });
  // version 2: the document in the project's record, as the list read it
  const v2 = await openDb(`${dbName(SCOPE)}-v2`, 2, upgrade);
  await transact(v2, [P], 'readwrite', async tx => {
    for (let i = 0; i < MAX_PROJECTS; i++)
      await request(tx.objectStore(P).put({ ...meta(i), doc, thumb: preview(), history: [] }));
  });
  const before = await timed(() => transact(v2, [P], 'readonly', tx => request(tx.objectStore(P).getAll())));
  v2.close();
  // version 3: the same projects, their documents in `docs`
  const db = await openDb(dbName(SCOPE), 3, upgrade);
  await transact(db, [P, D], 'readwrite', async tx => {
    for (let i = 0; i < MAX_PROJECTS; i++) {
      await request(tx.objectStore(P).put({ ...meta(i), thumb: preview(), thumbAt: now, history: [] }));
      await request(tx.objectStore(D).put({ id: `p${i}`, doc }));
    }
  });
  db.close();
  const s = await openProjects(SCOPE);
  stores.push(s);
  const listed = await s.list();
  expect(listed).toHaveLength(MAX_PROJECTS);
  expect(listed.every(p => p.fresh && p.thumb?.size === 12_000 && !('doc' in p))).toBe(true);
  const after = await timed(() => s.list());
  console.info(
    `list of ${MAX_PROJECTS} projects of ${(JSON.stringify(doc).length / 1e6).toFixed(1)} MB each: ` +
      `${before.toFixed(1)} ms with their documents (v2), ${after.toFixed(2)} ms without (v3), ` +
      `×${(before / after).toFixed(0)}`,
  );
  expect(after * 10).toBeLessThan(before);
}, 60_000);
