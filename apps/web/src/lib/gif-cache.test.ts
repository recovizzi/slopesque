import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const URL_A = 'https://gifs.test/a.gif';

/** A Cache API in memory, and a fetch that answers `image/gif` unless told otherwise. */
function setup(fetchInit: { ok?: boolean; type?: string; fail?: boolean } = {}) {
  const kept = new Map<string, Response>();
  const cache = {
    match: async (u: string) => kept.get(u)?.clone(),
    put: async (u: string, r: Response) => void kept.set(u, r),
    keys: async () => [...kept.keys()],
    delete: async (k: string) => kept.delete(k),
  };
  vi.stubGlobal('caches', { open: async () => cache });
  const fetchMock = vi.fn(async () => {
    if (fetchInit.fail) throw new Error('offline');
    return new Response('GIF', {
      status: fetchInit.ok === false ? 500 : 200,
      headers: { 'content-type': fetchInit.type ?? 'image/gif' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:kept' }));
  return { kept, fetchMock };
}

describe('localGif', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  test('loaded once from the provider, kept, then given as an object URL', async () => {
    const { kept, fetchMock } = setup();
    const { localGif } = await import('./gif-cache');
    expect(await localGif(URL_A)).toBe('blob:kept');
    expect(kept.has(URL_A)).toBe(true);
    expect(await localGif(URL_A)).toBe('blob:kept');
    expect(fetchMock).toHaveBeenCalledTimes(1); // the same promise for the session
  });
  test('already in the device cache: no fetch', async () => {
    const { kept, fetchMock } = setup();
    kept.set(URL_A, new Response('GIF'));
    const { localGif } = await import('./gif-cache');
    expect(await localGif(URL_A)).toBe('blob:kept');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  test('a refused answer or a file that is not an image: the link itself, nothing kept', async () => {
    for (const init of [{ ok: false }, { type: 'text/html' }]) {
      vi.resetModules();
      const { kept } = setup(init);
      const { localGif } = await import('./gif-cache');
      expect(await localGif(URL_A)).toBe(URL_A);
      expect(kept.size).toBe(0);
    }
  });
  test('a failed fetch, or no Cache API: the link itself', async () => {
    setup({ fail: true });
    const { localGif } = await import('./gif-cache');
    expect(await localGif(URL_A)).toBe(URL_A);
    vi.resetModules();
    vi.unstubAllGlobals();
    const again = await import('./gif-cache');
    expect(await again.localGif(URL_A)).toBe(URL_A);
  });
});
