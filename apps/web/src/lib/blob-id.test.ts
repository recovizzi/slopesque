// A blob's id: the SHA-256 of its bytes, in hex — the same bytes, the same id.
import { expect, test } from 'vitest';
import { blobId, sha256Hex } from './blob-id';

test('the SHA-256 of the bytes, in hex', async () => {
  expect(await blobId(new Blob(['abc']))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  expect(await blobId(new Blob(['a', 'bc'], { type: 'image/png' }))).toBe(await blobId(new Blob(['abc'])));
});

test('sha256Hex gives the same hex for a blob, bytes and text', async () => {
  const abc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  expect(await sha256Hex(new Blob(['abc']))).toBe(abc);
  expect(await sha256Hex(new TextEncoder().encode('abc'))).toBe(abc);
  expect(await sha256Hex('abc')).toBe(abc);
  expect(await sha256Hex('é')).toBe(await sha256Hex(new Blob(['é'])));
});
