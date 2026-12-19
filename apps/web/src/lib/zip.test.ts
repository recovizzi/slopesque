// The streaming zip writer: what it writes reads back, stored or deflated, in order.
import { unzipSync, Zip } from 'fflate';
import { expect, test, vi } from 'vitest';
import { zipWriter } from './zip';

const text = (b: Uint8Array) => new TextDecoder().decode(b);
const gather = (chunks: Uint8Array[]) => new Uint8Array(chunks.flatMap(c => [...c]));

test('the files come back unzipped, in the order added', () => {
  const chunks: Uint8Array[] = [];
  const z = zipWriter(c => chunks.push(c), { level: 9, mtime: new Date('2024-05-06T07:08:10Z') });
  z.add('mimetype', new TextEncoder().encode('application/x'), true);
  z.add('a/b.txt', new TextEncoder().encode('hello '.repeat(50)), false);
  z.end();
  const files = unzipSync(gather(chunks));
  expect(Object.keys(files)).toEqual(['mimetype', 'a/b.txt']);
  expect(text(files['mimetype']!)).toBe('application/x');
  expect(text(files['a/b.txt']!)).toBe('hello '.repeat(50));
});

test('a stored file keeps its bytes, a deflated one shrinks', () => {
  const chunks: Uint8Array[] = [];
  const z = zipWriter(c => chunks.push(c), { level: 6 });
  const big = new TextEncoder().encode('x'.repeat(5000));
  z.add('s', big, true);
  const stored = chunks.reduce((n, c) => n + c.length, 0);
  z.add('d', big, false);
  z.end();
  expect(stored).toBeGreaterThan(5000);
  expect(chunks.reduce((n, c) => n + c.length, 0) - stored).toBeLessThan(500);
});

test('a failure of the zip is thrown', () => {
  const boom = new Error('boom');
  const spy = vi.spyOn(Zip.prototype, 'add').mockImplementation(() => {
    throw boom;
  });
  const z = zipWriter(() => undefined, { level: 9 });
  expect(() => z.add('x', new Uint8Array(1), true)).toThrow('boom');
  spy.mockRestore();
});
