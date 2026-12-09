import { afterEach, expect, test, vi } from 'vitest';
import { fetchBlob } from './fetch-blob';

afterEach(() => vi.unstubAllGlobals());

test('an address is read with cors and no credentials', async () => {
  const blob = new Blob(['x']);
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, blob: async () => blob });
  vi.stubGlobal('fetch', fetchMock);
  expect(await fetchBlob('http://s.test/a.png')).toBe(blob);
  expect(fetchMock).toHaveBeenCalledWith('http://s.test/a.png', { mode: 'cors', credentials: 'omit' });
});

test('a blob: URL is read with no options', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob() });
  vi.stubGlobal('fetch', fetchMock);
  await fetchBlob('blob:http://s.test/1');
  expect(fetchMock).toHaveBeenCalledWith('blob:http://s.test/1', {});
});

test('a refusal or a network failure gives null', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: false });
  vi.stubGlobal('fetch', fetchMock);
  expect(await fetchBlob('http://s.test/a.png')).toBeNull();
  fetchMock.mockRejectedValue(new Error('offline'));
  expect(await fetchBlob('http://s.test/a.png')).toBeNull();
});
