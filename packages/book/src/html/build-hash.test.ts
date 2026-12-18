import { describe, expect, it } from 'vitest';
import { manifest } from '../test-support.js';
import { bookBuildHash, canonicalJson, sha256Hex } from './build-hash.js';

describe('canonicalJson', () => {
  it('sorts the keys at every depth and drops undefined, as JSON does', () => {
    expect(canonicalJson({ b: 1, a: { d: [2, { f: 1, e: 0 }], c: null }, u: undefined })).toBe(
      '{"a":{"c":null,"d":[2,{"e":0,"f":1}]},"b":1}',
    );
    expect(canonicalJson([undefined, 'é'])).toBe('[null,"é"]');
  });
});

describe('bookBuildHash (T-174)', () => {
  it('is SHA-256 in hexadecimal', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('is the same for two exports of the same book at other times, by other extensions', async () => {
    const a = manifest(),
      b = { ...manifest(), build: { hash: 'other', extensionVersion: '0.4.1', date: '2027-01-02T03:04:05Z' } };
    const reordered = Object.fromEntries(Object.entries(a).reverse()) as typeof a;
    const h = await bookBuildHash(a, 'reader-1');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(await bookBuildHash(b, 'reader-1')).toBe(h);
    expect(await bookBuildHash(reordered, 'reader-1')).toBe(h);
  });

  it('changes with a page or with the reader', async () => {
    const a = manifest(),
      changed = manifest();
    changed.textures.pages[0]!.full = 'textures/p00-other.webp';
    const h = await bookBuildHash(a, 'reader-1');
    expect(await bookBuildHash(changed, 'reader-1')).not.toBe(h);
    expect(await bookBuildHash(a, 'reader-2')).not.toBe(h);
  });
});
