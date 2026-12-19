// The font of Dessin an imported text asks for: ours by name first, else by generic family, else Inter.
import { describe, expect, test } from 'vitest';
import { FONTS } from './families';
import { matchFont } from './match';

describe('matchFont', () => {
  test('one of ours by its name, in any case, quoted or not, wherever it is in the list', () => {
    expect(matchFont('Lora')).toBe('lora');
    expect(matchFont(`'Patrick Hand', cursive`)).toBe('patrick');
    expect(matchFont('Helvetica, "Permanent Marker", sans-serif')).toBe('marker');
    expect(matchFont('jetbrains mono')).toBe('mono');
    for (const f of FONTS) expect(matchFont(f.family)).toBe(f.key);
  });

  test('else by the generic family it ends with, or a well-known one', () => {
    expect(matchFont('Foo, sans-serif')).toBe('inter');
    expect(matchFont('Foo, serif')).toBe('lora');
    expect(matchFont('Foo, monospace')).toBe('mono');
    expect(matchFont('Foo, cursive')).toBe('caveat');
    expect(matchFont('Arial')).toBe('inter');
    expect(matchFont('"Times New Roman", Times')).toBe('lora');
    expect(matchFont('Courier New')).toBe('mono');
  });

  test('unknown or missing: Inter', () => {
    expect(matchFont('Zapfino')).toBe('inter');
    expect(matchFont('')).toBe('inter');
    expect(matchFont(undefined)).toBe('inter');
  });
});
