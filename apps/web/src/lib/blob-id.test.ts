// A blob's id: the SHA-256 of its bytes, in hex — the same bytes, the same id.
import { expect, test } from 'vitest';
import { blobId } from './blob-id';

test('the SHA-256 of the bytes, in hex', async () => {
  expect(await blobId(new Blob(['abc']))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  expect(await blobId(new Blob(['a', 'bc'], { type: 'image/png' }))).toBe(await blobId(new Blob(['abc'])));
});
