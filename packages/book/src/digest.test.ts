import { describe, expect, it } from 'vitest';
import { canonicalJson, sha256Hex } from './digest.js';

describe('canonicalJson', () => {
  it('sorts the keys at every depth and drops undefined, as JSON does', () => {
    expect(canonicalJson({ b: 1, a: { d: [2, { f: 1, e: 0 }], c: null }, u: undefined })).toBe(
      '{"a":{"c":null,"d":[2,{"e":0,"f":1}]},"b":1}',
    );
    expect(canonicalJson([undefined, 'é'])).toBe('[null,"é"]');
  });
});

describe('sha256Hex', () => {
  it('is SHA-256 in hexadecimal', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
