// Which store a scope gets (the OPFS, else IndexedDB, else the memory) and the locks of `navigator.locks`.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { fakeOpfs } from '../../../testing/opfs';
import { MemoryBooks, openBooks } from './index';
import { webLocks, type LockManagerLike } from './lock';
import type { OpfsDir } from './opfs-tree';
import { newBook } from './test-support';

describe('openBooks', () => {
  it('keeps the books in the OPFS where there is one', async () => {
    expect((await openBooks('s|1', { opfs: fakeOpfs().root, idb: true })).kind).toBe('opfs');
  });

  it('falls to IndexedDB without an OPFS, or when it refuses', async () => {
    expect((await openBooks('s|2', { opfs: null, idb: true })).kind).toBe('idb');
    const refusing: OpfsDir = {
      ...fakeOpfs().root,
      getDirectoryHandle: () => Promise.reject(new DOMException('no', 'SecurityError')),
    };
    expect((await openBooks('s|3', { opfs: refusing, idb: true })).kind).toBe('idb');
  });

  it('keeps them in memory without IndexedDB', async () => {
    expect((await openBooks('s|4', { opfs: fakeOpfs().root, idb: false })).kind).toBe('memory');
  });
});

/** A lock manager of one origin: a name held until its callback ends. */
function manager(): LockManagerLike {
  const held = new Set<string>();
  return {
    async request(name, _o, callback) {
      if (held.has(name)) return callback(null);
      held.add(name);
      try {
        await callback({ name });
      } finally {
        held.delete(name);
      }
    },
  };
}

describe('webLocks', () => {
  it('gives a lock to one holder at a time, again once released', async () => {
    const locks = webLocks(manager());
    const release = await locks.take('a');
    expect(release).toBeTypeOf('function');
    expect(await locks.take('a')).toBeNull();
    expect(await locks.take('b')).not.toBeNull();
    await release?.();
    expect(await locks.take('a')).not.toBeNull();
  });

  it('lets every book be written without the API', async () => {
    const locks = webLocks(null);
    expect(await locks.take('a')).not.toBeNull();
    expect(await locks.take('a')).not.toBeNull();
  });

  it('gives a book closed here back writable when it opens again at once', async () => {
    const store = MemoryBooks.open('s|5', { locks: webLocks(manager()) });
    const b = newBook();
    await store.create(b);
    expect(await store.open(b.book.id)).toMatchObject({ writable: true });
    store.close(b.book.id);
    expect(await store.open(b.book.id)).toMatchObject({ writable: true });
    expect(await store.open(b.book.id)).toMatchObject({ writable: true });
  });
});
