// @vitest-environment happy-dom
// The `.mph` backups: by hand (a file downloaded, the backup dated), automatic (the permission asked once, the file
// written over `Ma Petite Histoire/<slug>.mph`, refused: said and nothing written).
import { createBook } from '@slopesque/book';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  askAutoBackup,
  AUTO_MISSING,
  AUTO_REFUSED,
  autoBackup,
  saveAll,
  saveProject,
  type DownloadsApi,
} from './backup';
import { MemoryBooks } from './storage';

function fakeApi(o: { granted?: boolean; grants?: boolean } = {}) {
  let granted = o.granted ?? false;
  const download = vi.fn(() => Promise.resolve(1));
  const request = vi.fn(() => {
    granted = o.grants ?? false;
    return Promise.resolve(granted);
  });
  const api: DownloadsApi = {
    permissions: { contains: () => Promise.resolve(granted), request },
    get downloads() {
      return granted ? { download } : undefined;
    },
  };
  return { api, download, request };
}

async function storeWithBook() {
  const store = MemoryBooks.open('s|backup', { now: () => Date.parse('2026-12-14T10:00:00Z') });
  const b = createBook({ title: 'Pipo le petit nuage', author: 'Léa', shape: 'square' });
  await store.create(b);
  return { store, id: b.book.id };
}

afterEach(() => vi.restoreAllMocks());

describe('the backups', () => {
  it('by hand: the project downloaded as <slug>.mph, its backup dated', async () => {
    const { store, id } = await storeWithBook();
    const a = document.createElement('a');
    const click = vi.spyOn(a, 'click').mockImplementation(() => {});
    const meta = await saveProject(store, id, a);
    expect(click).toHaveBeenCalledOnce();
    expect(a.download).toBe('pipo-le-petit-nuage.mph');
    expect(meta.backupAt).toBe('2026-12-14T10:00:00.000Z');
  });

  it('asks the permission once, and says a refusal or a page outside the extension', async () => {
    const granting = fakeApi({ grants: true });
    expect(await askAutoBackup(granting.api)).toBeNull();
    expect(await askAutoBackup(granting.api)).toBeNull();
    expect(granting.request).toHaveBeenCalledOnce();
    expect(await askAutoBackup(fakeApi().api)).toBe(AUTO_REFUSED);
    expect(await askAutoBackup(null)).toBe(AUTO_MISSING);
  });

  it('automatic: written over Ma Petite Histoire/<slug>.mph, the backup dated', async () => {
    const { store, id } = await storeWithBook();
    const { api, download } = fakeApi({ granted: true });
    expect(await autoBackup(store, id, api)).toBe(true);
    expect(download).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: 'Ma Petite Histoire/pipo-le-petit-nuage.mph',
        conflictAction: 'overwrite',
        saveAs: false,
      }),
    );
    expect((await store.list())[0]?.backupAt).toBe('2026-12-14T10:00:00.000Z');
  });

  it('automatic without the permission: nothing written, nothing dated', async () => {
    const { store, id } = await storeWithBook();
    const { api, download } = fakeApi();
    expect(await autoBackup(store, id, api)).toBe(false);
    expect(download).not.toHaveBeenCalled();
    expect((await store.list())[0]?.backupAt).toBeNull();
  });

  it('all at once: over the automatic backups with the permission, else downloaded, each dated', async () => {
    const { store, id } = await storeWithBook();
    const other = createBook({ title: 'Le loup', author: 'Léa', shape: 'portrait' });
    await store.create(other);
    const ids = [id, other.book.id];
    const a = document.createElement('a');
    const click = vi.spyOn(a, 'click').mockImplementation(() => {});
    const { api, download } = fakeApi({ granted: true });
    expect(await saveAll(store, ids, a, api)).toBe(2);
    expect(download).toHaveBeenCalledTimes(2);
    expect(click).not.toHaveBeenCalled();
    expect(await saveAll(store, ids, a, fakeApi().api)).toBe(2);
    expect(click).toHaveBeenCalledTimes(2);
    expect((await store.list()).every(m => m.backupAt === '2026-12-14T10:00:00.000Z')).toBe(true);
  });
});
