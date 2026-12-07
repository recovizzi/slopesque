import { afterEach, expect, test, vi } from 'vitest';
import { checkServer, serverBase } from './server';

afterEach(() => vi.unstubAllGlobals());

test('the address loses its spaces and trailing slashes, and nothing else', () => {
  expect(serverBase('  http://localhost:23100// ')).toBe('http://localhost:23100');
  expect(serverBase('https://a.b/c/')).toBe('https://a.b/c');
});

test('the health check asks /api/health: ok when it answers, down otherwise', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal('fetch', fetchMock);
  expect(await checkServer('http://s.test/')).toBe('ok');
  expect(fetchMock.mock.calls[0]![0]).toBe('http://s.test/api/health');
  fetchMock.mockResolvedValue({ ok: false });
  expect(await checkServer('http://s.test')).toBe('down');
  fetchMock.mockRejectedValue(new Error('offline'));
  expect(await checkServer('http://s.test')).toBe('down');
});
