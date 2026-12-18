import { expect, test } from 'vitest';
import { formatBytes, formatBytesPair, toBase64 } from './bytes';

test('Ko from 1, Mo with a decimal under 10 and none past, 1 024-based', () => {
  expect([0, 10, 300 * 1024, 1000 * 1024].map(formatBytes)).toEqual(['1 Ko', '1 Ko', '300 Ko', '1000 Ko']);
  expect([1024 * 1024, 1.44 * 1024 * 1024, 2.5 * 1024 * 1024, 18.3 * 1024 * 1024].map(formatBytes)).toEqual([
    '1 Mo',
    '1,4 Mo',
    '2,5 Mo',
    '18 Mo',
  ]);
});

test('a pair of sizes shares the Mo unit, each with the decimal rule', () => {
  const mb = 1024 * 1024;
  expect(formatBytesPair(12 * mb, 18 * mb)).toBe('12 / 18 Mo');
  expect(formatBytesPair(1.44 * mb, 18.3 * mb)).toBe('1,4 / 18 Mo');
  expect(formatBytesPair(0, 2.5 * mb)).toBe('0 / 2,5 Mo');
});

test('base64 of bytes, past one chunk too', () => {
  expect(toBase64(new TextEncoder().encode('abc'))).toBe('YWJj');
  expect(toBase64(new Uint8Array(200_000)).length).toBe(Math.ceil(200_000 / 3) * 4); // no stack overflow
  const big = new Uint8Array(0x8000 * 2 + 5).fill(7);
  expect(atob(toBase64(big))).toBe(String.fromCharCode(7).repeat(big.length));
});
