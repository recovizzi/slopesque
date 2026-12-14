import { expect, test } from 'vitest';
import { matchesSearch, searchKey } from './search';

test('no case, no accents', () => {
  expect(matchesSearch('Élodie et le Nuage', 'elodie')).toBe(true);
  expect(matchesSearch('Elodie', 'ÉLODIE')).toBe(true);
  expect(searchKey('  Été   chaud ')).toBe('ete chaud');
});

test('every word, in any order; an empty query matches all', () => {
  expect(matchesSearch('Le grand nuage rose', 'rose grand')).toBe(true);
  expect(matchesSearch('Le grand nuage rose', 'rose bleu')).toBe(false);
  expect(matchesSearch('x', '   ')).toBe(true);
});
