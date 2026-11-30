import { describe, expect, it } from 'vitest';
import { nextIncompatible, protocolMinimum, versionBelow } from './handshake.js';

describe('versions at the handshake', () => {
  it('compares versions number by number', () => {
    expect(versionBelow('0.10.2', '0.11.0')).toBe(true);
    expect(versionBelow('0.2.0', '0.2.0')).toBe(false);
  });
  it('finds the first incompatible version: the next minor before 1.0, else the next major', () => {
    expect(nextIncompatible('0.1.0')).toBe('0.2.0');
    expect(nextIncompatible('0.1.7')).toBe('0.2.0');
    expect(nextIncompatible('1.4.2')).toBe('2.0.0');
  });
  it('never names, at a protocol refusal, a minimum the refused extension already has', () => {
    // the published 0.1.0 against a protocol 2 server whose minimum is still 0.1.0 (before the release)
    expect(protocolMinimum('0.1.0', '0.1.0')).toBe('0.2.0');
    expect(protocolMinimum('0.3.1', '0.2.0')).toBe('0.4.0');
    expect(protocolMinimum('0.1.0', '0.2.0')).toBe('0.2.0');
    for (const [yours, min] of [
      ['0.1.0', '0.1.0'],
      ['1.2.3', '0.9.0'],
      ['0.1.0', '0.3.0'],
    ] as const)
      expect(versionBelow(yours, protocolMinimum(yours, min))).toBe(true);
  });
});
