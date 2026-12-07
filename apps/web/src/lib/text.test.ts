import { expect, test } from 'vitest';
import { foldAccents, slug } from './text';

test('accents folded away, the case kept', () => {
  expect(foldAccents('Élodie à Noël')).toBe('Elodie a Noel');
  expect(foldAccents('plain')).toBe('plain');
});

test('a slug: lower case, no accents, words joined by dashes, the edges trimmed', () => {
  expect(slug('Les amis du jeudi')).toBe('les-amis-du-jeudi');
  expect(slug('  Été ! ')).toBe('ete');
  expect(slug('???')).toBe('');
});

test('a slug cut to its length before its edges are trimmed', () => {
  expect(slug('abc def ghi', 4)).toBe('abc');
  expect(slug('é'.repeat(40), 32)).toHaveLength(32);
});
