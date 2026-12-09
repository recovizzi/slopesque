import { afterEach, expect, test, vi } from 'vitest';
import { checkCode } from './check';

afterEach(() => vi.unstubAllGlobals());

test('the code check posts to the server address without its trailing slashes', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ json: async () => ({ ok: true }) });
  vi.stubGlobal('fetch', fetchMock);
  await checkCode('http://s.test//', 'ABC', true);
  expect(fetchMock.mock.calls[0]![0]).toBe('http://s.test/api/account/check');
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ code: 'ABC', resume: true });
});

test('an unreachable server is an error naming it', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  expect(await checkCode('http://s.test', 'ABC')).toEqual({ ok: false, error: 'Serveur injoignable : http://s.test' });
});
