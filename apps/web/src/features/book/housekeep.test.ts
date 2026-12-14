// The red dot of Ma Petite Histoire's bubble, from the index alone: a backup due, an online copy about to end.
import 'fake-indexeddb/auto';
import { DAY_MS } from '@slopesque/book';
import { describe, expect, it, vi } from 'vitest';
import { listDatabases } from '../../lib/idb';
import { careOf, housekeep } from './housekeep';
import { INDEX_DB_PREFIX } from './storage/index-db';
import { make, newBook, T0 } from './storage/test-support';

describe('housekeep', () => {
  it('lights the dot for a book changed and not backed up for 30 days, not before', async () => {
    const { made } = await make('idb');
    await made.store.create(newBook());
    const dot = vi.fn();
    await housekeep({ scope: made.scope, dot }, T0 + 29 * DAY_MS);
    await housekeep({ scope: made.scope, dot }, T0 + 31 * DAY_MS);
    expect(dot.mock.calls).toEqual([[false], [true]]);
  });

  it('lights it for an online copy ending within 3 days', async () => {
    const { made } = await make('idb');
    const b = newBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const end = new Date(T0 + 10 * DAY_MS).toISOString();
    await made.store.writeBook(b.book.id, {
      ...b.book,
      backup: { lastAt: new Date(T0 + 1).toISOString() },
      publish: {
        bookId: '0f8fad5b-d9cb-469f-a165-70867728950e',
        name: 'pipo',
        lastAt: new Date(T0).toISOString(),
        lastBuildHash: 'ab'.repeat(32),
        expiresAt: end,
      },
    });
    const dot = vi.fn();
    await housekeep({ scope: made.scope, dot }, T0 + 6 * DAY_MS);
    await housekeep({ scope: made.scope, dot }, T0 + 7 * DAY_MS + 1);
    await housekeep({ scope: made.scope, dot }, T0 + 11 * DAY_MS);
    expect(dot.mock.calls).toEqual([[false], [true], [false]]);
  });

  it('creates no index for a scope that has none', async () => {
    const dot = vi.fn();
    await housekeep({ scope: 'http://s|nobody', dot });
    expect(dot).toHaveBeenCalledWith(false);
    expect(await listDatabases()).not.toContain(`${INDEX_DB_PREFIX}http://s|nobody`);
  });

  it('reads only what looks like a summary', () => {
    expect(careOf(null)).toBeNull();
    expect(careOf({ backupAt: null, createdAt: 'x', updatedAt: 'y' })).toBeNull();
    expect(careOf({ backupAt: 1, createdAt: 'x', updatedAt: 'y', publish: { at: null, expiresAt: null } })).toBeNull();
    expect(careOf({ backupAt: null, createdAt: 'x', updatedAt: 'y', publish: { at: null, expiresAt: null } })).toEqual({
      backupAt: null,
      createdAt: 'x',
      updatedAt: 'y',
      publish: { at: null, expiresAt: null },
    });
  });
});
