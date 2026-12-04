// Our IndexedDB wrapper (lib/idb.ts) against fake-indexeddb: opening with an upgrade (and a later migration), a
// request as a promise, a transaction written whole or not at all, the databases listed and deleted.
import 'fake-indexeddb/auto';
import { afterEach, expect, test } from 'vitest';
import { deleteDb, idbAvailable, listDatabases, openDb, request, transact, type Upgrade } from './idb';

const opened: IDBDatabase[] = [];
const v1: Upgrade = db => {
  db.createObjectStore('things', { keyPath: 'id' });
};
async function open(name: string, version = 1, upgrade: Upgrade = v1) {
  const db = await openDb(name, version, upgrade);
  opened.push(db);
  return db;
}
afterEach(async () => {
  for (const db of opened.splice(0)) db.close();
  for (const name of (await listDatabases()) ?? []) await deleteDb(name);
});

test('available, and a database built by its upgrade, then migrated from the version found', async () => {
  expect(idbAvailable()).toBe(true);
  const seen: number[] = [];
  const db = await open('a', 1, (d, from) => {
    seen.push(from);
    d.createObjectStore('things', { keyPath: 'id' });
  });
  expect([...db.objectStoreNames]).toEqual(['things']);
  db.close();
  const db2 = await open('a', 2, (d, from, tx) => {
    seen.push(from);
    tx.objectStore('things').createIndex('name', 'name');
  });
  expect(seen).toEqual([0, 1]);
  expect([...(await transact(db2, 'things', 'readonly', tx => tx.objectStore('things').indexNames))]).toEqual(['name']);
});

test('a transaction gives its work value once written; requests are promises', async () => {
  const db = await open('b');
  const n = await transact(db, 'things', 'readwrite', async tx => {
    const s = tx.objectStore('things');
    await request(s.put({ id: 1, name: 'un', blob: new Blob(['abc']) }));
    await request(s.put({ id: 2, name: 'deux' }));
    return request(s.count());
  });
  expect(n).toBe(2);
  const one = await transact(db, 'things', 'readonly', tx =>
    request(tx.objectStore('things').get(1) as IDBRequest<{ blob: Blob }>),
  );
  expect(await one.blob.text()).toBe('abc');
});

test('a work that fails aborts its transaction: nothing written, its error given', async () => {
  const db = await open('c');
  const failing = transact(db, 'things', 'readwrite', async tx => {
    await request(tx.objectStore('things').put({ id: 1 }));
    throw new Error('no room');
  });
  await expect(failing).rejects.toThrow('no room');
  expect(await transact(db, 'things', 'readonly', tx => request(tx.objectStore('things').count()))).toBe(0);
});

test('a request refused rejects its transaction with the request error', async () => {
  const db = await open('d');
  const dup = transact(db, 'things', 'readwrite', async tx => {
    const s = tx.objectStore('things');
    await request(s.add({ id: 1 }));
    await request(s.add({ id: 1 })); // the same key: ConstraintError
  });
  await expect(dup).rejects.toMatchObject({ name: 'ConstraintError' });
});

test('databases listed, then deleted', async () => {
  (await open('slp-draw:x')).close();
  (await open('other')).close();
  expect((await listDatabases())?.sort()).toEqual(['other', 'slp-draw:x']);
  await deleteDb('other');
  expect(await listDatabases()).toEqual(['slp-draw:x']);
});

test('a newer version asked elsewhere closes our connection instead of waiting', async () => {
  await open('e');
  const newer = await open('e', 2, () => undefined);
  expect(newer.version).toBe(2);
});
