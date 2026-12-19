// The shared mechanism of the apps' storage errors.
import { expect, test } from 'vitest';
import { asStoreError, isQuotaError } from './storage-error';

class Own extends Error {
  constructor(readonly kind: string) {
    super(kind);
  }
}
const isOwn = (e: unknown): e is Own => e instanceof Own;
const make = (kind: 'quota' | 'broken') => new Own(kind);

test('a full disk is told by the error name, an Error or a DOMException', () => {
  expect(isQuotaError(new DOMException('full', 'QuotaExceededError'))).toBe(true);
  expect(isQuotaError(Object.assign(new Error('x'), { name: 'QuotaExceededError' }))).toBe(true);
  expect(isQuotaError(new Error('x'))).toBe(false);
  expect(isQuotaError('QuotaExceededError')).toBe(false);
});

test('any failure becomes the app’s error: quota or broken, an own error kept', () => {
  expect(asStoreError(new DOMException('full', 'QuotaExceededError'), isOwn, make).kind).toBe('quota');
  expect(asStoreError(new Error('boom'), isOwn, make).kind).toBe('broken');
  expect(asStoreError(undefined, isOwn, make).kind).toBe('broken');
  const mine = new Own('gone');
  expect(asStoreError(mine, isOwn, make)).toBe(mine);
});
