import { expect, test } from 'vitest';
import { loadQr, qrModules, qrPath, qrReady, qrRuns } from './qr';

test('loaded on demand: no code before, the library once loaded', async () => {
  expect(qrReady()).toBe(false);
  expect(qrModules('x')).toBeNull();
  await Promise.all([loadQr(), loadQr()]);
  expect(qrReady()).toBe(true);
  expect(qrModules('x')).not.toBeNull();
});

test('a text gives a square grid with the finder patterns at three corners', () => {
  const m = qrModules('https://exemple.org/livre')!;
  expect(m.length).toBeGreaterThanOrEqual(21);
  expect(m.every(r => r.length === m.length)).toBe(true);
  const n = m.length;
  // the 7 × 7 finder pattern: a dark ring, a dark 3 × 3 centre
  for (const [r, c] of [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ] as const) {
    expect(m[r].slice(c, c + 7).every(Boolean)).toBe(true);
    expect(m[r + 3][c + 3]).toBe(true);
    expect(m[r + 1][c + 1]).toBe(false);
  }
});

test('a longer text, a bigger grid; accents are read as UTF-8', () => {
  expect(qrModules('é' + 'x'.repeat(200))!.length).toBeGreaterThan(qrModules('x')!.length);
});

test('empty or too long: no code', () => {
  expect(qrModules('')).toBeNull();
  expect(qrModules('x'.repeat(4000), 'H')).toBeNull();
});

test('the path draws each dark run once', () => {
  expect(
    qrPath([
      [true, true, false, true],
      [false, false, false, false],
      [false, true, true, true],
    ]),
  ).toBe('M0 0h2v1h-2zM3 0h1v1h-1zM1 2h3v1h-3z');
});

test('the runs: each dark run of a row, left to right', () => {
  expect(qrRuns([[true, true, false, true], [false], [false, true, true]])).toEqual([
    { x: 0, y: 0, w: 2 },
    { x: 3, y: 0, w: 1 },
    { x: 1, y: 2, w: 2 },
  ]);
});
