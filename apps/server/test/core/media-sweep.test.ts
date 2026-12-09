// The files of the pictures the sweep deleted (media/sweep.ts, removeFiles): every version of a picture asked of its
// bucket, by batches of 1000 keys; the size logged is only what the storage really deleted, and the files it did not
// (the errors of its answer, a failed call, no storage) are counted in one warning.
import type { DeleteObjectsCommand, DeleteObjectsCommandOutput } from '@aws-sdk/client-s3';
import { describe, expect, it, vi } from 'vitest';
import { removeFiles, type Gone } from '../../src/media/sweep.js';

const MB = 1024 * 1024;
const pic = (key: string, over: Partial<Gone> = {}): Gone => ({
  bucket: 'chat',
  object_key: `${key}.webp`,
  full_key: null,
  still_key: null,
  bytes: MB,
  full_bytes: null,
  still_bytes: null,
  ...over,
});

/** A storage whose DeleteObjects answers `answer` (or throws it), the calls kept. */
function storage(answer: (keys: string[]) => Partial<DeleteObjectsCommandOutput> | Error) {
  const calls: { bucket: string; keys: string[] }[] = [];
  const send = vi.fn(async (c: DeleteObjectsCommand) => {
    const keys = (c.input.Delete?.Objects ?? []).map(o => o.Key!);
    calls.push({ bucket: c.input.Bucket!, keys });
    const a = answer(keys);
    if (a instanceof Error) throw a;
    return a;
  });
  return { s3: { send } as never, calls };
}
const logger = () => ({ warn: vi.fn() });

describe('removeFiles', () => {
  it('asks each bucket for every version of its pictures, and frees their whole size', async () => {
    const s = storage(() => ({})),
      log = logger();
    const gone = [
      pic('a', { full_key: 'a.full.webp', full_bytes: 2 * MB }),
      pic('b', { bucket: 'durable', still_key: 'b.still.webp', still_bytes: MB }),
    ];
    expect(await removeFiles(s, log, gone)).toBe(5 * MB);
    expect(s.calls).toEqual([
      { bucket: 'chat', keys: ['a.webp', 'a.full.webp'] },
      { bucket: 'durable', keys: ['b.webp', 'b.still.webp'] },
    ]);
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('asks by batches of 1000 keys', async () => {
    const s = storage(() => ({}));
    const gone = Array.from({ length: 1500 }, (_, i) => pic(`p${i}`));
    expect(await removeFiles(s, logger(), gone)).toBe(1500 * MB);
    expect(s.calls.map(c => c.keys.length)).toEqual([1000, 500]);
  });

  it('counts the keys its answer says were not deleted, and frees only the others', async () => {
    const s = storage(() => ({ Errors: [{ Key: 'a.full.webp', Code: 'AccessDenied' }] })),
      log = logger();
    const gone = [pic('a', { full_key: 'a.full.webp', full_bytes: 2 * MB }), pic('b')];
    expect(await removeFiles(s, log, gone)).toBe(2 * MB);
    expect(log.warn).toHaveBeenCalledExactlyOnceWith('1 fichier(s) non supprimé(s) (chat : AccessDenied)');
  });

  it('counts every key of a failed call, and frees nothing of them', async () => {
    const s = storage(keys => (keys.includes('a.webp') ? new Error('connect ECONNREFUSED') : {})),
      log = logger();
    const gone = [pic('a', { full_key: 'a.full.webp', full_bytes: 2 * MB }), pic('b', { bucket: 'durable' })];
    expect(await removeFiles(s, log, gone)).toBe(MB);
    expect(log.warn).toHaveBeenCalledExactlyOnceWith('2 fichier(s) non supprimé(s) (chat : connect ECONNREFUSED)');
  });

  it('without storage: nothing freed, every file counted', async () => {
    const log = logger();
    expect(await removeFiles({ s3: null }, log, [pic('a'), pic('b')])).toBe(0);
    expect(log.warn).toHaveBeenCalledExactlyOnceWith('2 fichier(s) non supprimé(s) (chat : stockage non configuré)');
  });

  it('nothing to delete: no call, no warning', async () => {
    const s = storage(() => ({})),
      log = logger();
    expect(await removeFiles(s, log, [])).toBe(0);
    expect(s.calls).toEqual([]);
    expect(log.warn).not.toHaveBeenCalled();
  });
});
